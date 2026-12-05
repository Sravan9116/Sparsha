from __future__ import annotations

import re
import time
from typing import Any, AsyncIterator, Dict, List, Optional

from app.ai.generator import (
    generate_and_validate_reply,
    infer_requested_game_type,
    prepare_generation_inputs,
)
from app.ai.interpreter import analyze_turn
from app.ai.mode_selector import detect_explicit_command, has_comfort_cues, select_mode
from app.ai.models import EngineTurnOutput, ModeSelectionResult
from app.ai.validator import validate_response
from app.config.logging_config import logger
from app.config.settings import Settings
from app.db.repositories import (
    MessageRecord,
    ProfileRecord,
    Repository,
    SessionStateRecord,
)
from app.games.session_engine import detect_game_exit_request, game_session_manager
from app.llm.provider import LLMNotConfiguredError, LLMProvider, LLMResponseError
from app.safety.responses import (
    build_high_risk_safety_reply,
    build_moderate_distress_guidance,
    build_safety_payload,
)
from app.safety.rules import evaluate_safety_rules
from app.tasks import recommend_task_for_context, task_to_dict

TELUGU_SCRIPT_RE = re.compile(r"[\u0C00-\u0C7F]")
ASCII_WORD_RE = re.compile(r"[A-Za-z]{2,}")


def resolve_language(
    message: str,
    requested_language: str,
    profile: ProfileRecord,
    recent_messages: Optional[List[MessageRecord]] = None,
) -> str:
    """Reply in the user's active language; Telugu script automatically engages 'te'."""
    if TELUGU_SCRIPT_RE.search(message or ""):
        return "te"
    if requested_language in ("en", "te"):
        return requested_language

    if getattr(profile, "language_mode", "auto") in ("en", "te"):
        return profile.language_mode

    if not ASCII_WORD_RE.search(message or ""):
        for prev in reversed(recent_messages or []):
            if TELUGU_SCRIPT_RE.search(prev.content or ""):
                return "te"
            if ASCII_WORD_RE.search(prev.content or ""):
                return "en"

    if ASCII_WORD_RE.search(message or ""):
        return "en"
    return "te" if profile.preferred_language == "te" else "en"


def _resolve_response_length(
    requested: Optional[str],
    profile: ProfileRecord,
) -> str:
    if requested in ("short", "balanced", "detailed"):
        return requested
    prof_val = getattr(profile, "response_length", "short")
    return prof_val if prof_val in ("short", "balanced", "detailed") else "short"


def _conversational_context_slice(recent_messages: List[MessageRecord], limit: int = 12) -> List[MessageRecord]:
    """Filter out internal game button markers so emotional/general conversation context survives game breaks."""
    clean = [
        m
        for m in recent_messages
        if not m.content.startswith("[game:") and m.mode != "ENGAGEMENT"
    ]
    return (clean or recent_messages)[-limit:]


class AdaptiveCompanionEngine:
    """Orchestrates Sparsha's low-latency adaptive pipeline, stateful games, and safety guardrails."""

    def __init__(
        self,
        repo: Repository,
        llm_provider: Optional[LLMProvider],
        settings: Settings,
    ) -> None:
        self.repo = repo
        self.llm_provider = llm_provider
        self.settings = settings

    async def _persist_turn(
        self,
        session_id: str,
        user_id: str,
        user_message: str,
        assistant_reply: str,
        mode: str,
        interaction_preference: str,
        humor_rejected: bool,
        access_token: Optional[str] = None,
    ) -> int:
        started = time.perf_counter()
        await self.repo.save_turn_atomic(
            session_id=session_id,
            user_id=user_id,
            user_message=user_message,
            assistant_reply=assistant_reply,
            mode=mode,
            interaction_preference=interaction_preference,
            humor_rejected=humor_rejected,
            access_token=access_token,
        )
        return int((time.perf_counter() - started) * 1000)

    def _build_safety_output(
        self,
        active_language: str,
        active_length: str,
        timings: Dict[str, int],
    ) -> EngineTurnOutput:
        safety_reply = build_high_risk_safety_reply(active_language)
        safety_meta = build_safety_payload("high", active_language)
        return EngineTurnOutput(
            reply=safety_reply,
            mode="SAFETY",
            game=None,
            active_game=None,
            safety_level="high",
            show_help_card=bool(safety_meta["show_help_card"]),
            crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
            interaction_preference="none",
            humor_rejected=True,
            stop_voice=False,
            language_used=active_language,
            response_length=active_length,
            suggested_task=None,
            timings=timings,
        )

    async def _try_active_game_turn(
        self,
        user_id: str,
        session_id: str,
        message: str,
        active_language: str,
        active_length: str,
        state: SessionStateRecord,
        access_token: Optional[str],
        db_read_ms: int,
        turn_started: float,
    ) -> Optional[EngineTurnOutput]:
        """Handle turn through deterministic GameSessionManager unless user exits into conversation or shows distress."""
        active_state = game_session_manager.get_state(session_id)
        if active_state is None or active_state.status != "active":
            return None

        explicit_cmd = detect_explicit_command(message)
        if has_comfort_cues(message) or explicit_cmd in (
            "quiet",
            "stop_speaking",
            "stop_humor",
            "listening",
            "guidance",
        ):
            # User transitioned emotionally/explicitly back out of play -> exit game quietly and continue real LLM pipeline
            active_state.status = "exited"
            return None

        handled = await game_session_manager.handle_chat_message_if_active(
            repo=self.repo,
            session_id=session_id,
            message=message,
            language=active_language,
            access_token=access_token,
        )
        if handled is None:
            return None

        reply, updated_game, exited_to_chat = handled
        # If user explicitly typed a non-trivial follow-up alongside exit, hand off only when NOT plain exit command
        next_mode = "NORMAL" if exited_to_chat else "ENGAGEMENT"
        db_write_ms = await self._persist_turn(
            session_id=session_id,
            user_id=user_id,
            user_message=message,
            assistant_reply=reply,
            mode=next_mode,
            interaction_preference="none" if exited_to_chat else "welcomes_humor",
            humor_rejected=state.humor_rejected,
            access_token=access_token,
        )
        total_ms = int((time.perf_counter() - turn_started) * 1000)
        timings = {
            "db_read_ms": db_read_ms,
            "nlu_safety_ms": 0,
            "llm_ttfb_ms": 0,
            "llm_generate_ms": 0,
            "db_write_ms": db_write_ms,
            "total_ms": total_ms,
        }
        payload = updated_game.to_payload()
        logger.info(
            "Game turn complete | session=%s game=%s status=%s score=%d total_ms=%d",
            session_id[:8],
            updated_game.game_type,
            updated_game.status,
            updated_game.score,
            total_ms,
        )
        return EngineTurnOutput(
            reply=reply,
            mode=next_mode,  # type: ignore[arg-type]
            game=None if exited_to_chat else payload.get("game"),  # type: ignore[arg-type]
            active_game=payload,
            safety_level="none",
            show_help_card=False,
            crisis_resources=[],
            interaction_preference="none" if exited_to_chat else "welcomes_humor",
            humor_rejected=state.humor_rejected,
            stop_voice=False,
            language_used=active_language,
            response_length=active_length,
            suggested_task=None,
            timings=timings,
        )

    async def process_message(
        self,
        user_id: str,
        session_id: str,
        message: str,
        language: str = "auto",
        response_length: Optional[str] = None,
        access_token: Optional[str] = None,
    ) -> EngineTurnOutput:
        turn_started = time.perf_counter()

        db_read_started = time.perf_counter()
        profile, state, raw_recent = await self.repo.get_turn_context(
            user_id=user_id,
            session_id=session_id,
            recent_limit=16,
            access_token=access_token,
        )
        db_read_ms = int((time.perf_counter() - db_read_started) * 1000)
        recent_messages = _conversational_context_slice(raw_recent, limit=12)

        active_language = resolve_language(message, language, profile, recent_messages)
        active_length = _resolve_response_length(response_length, profile)

        logger.info(
            "Incoming chat turn | user=%s session=%s provider=%s model=%s lang=%s len=%s context=%d msg_chars=%d",
            user_id[:8],
            session_id[:8],
            self.settings.llm_provider,
            self.settings.llm_model,
            active_language,
            active_length,
            len(recent_messages),
            len(message),
        )

        # Stage 1: Zero-latency deterministic safety rule screening
        fast_rule = evaluate_safety_rules(message)
        if fast_rule.safety_level == "high" or state.current_mode == "SAFETY":
            game_session_manager.clear_session(session_id)
            safety_reply = build_high_risk_safety_reply(active_language)
            db_write_ms = await self._persist_turn(
                session_id=session_id,
                user_id=user_id,
                user_message=message,
                assistant_reply=safety_reply,
                mode="SAFETY",
                interaction_preference=state.interaction_preference,
                humor_rejected=True,
                access_token=access_token,
            )
            return self._build_safety_output(
                active_language,
                active_length,
                {
                    "db_read_ms": db_read_ms,
                    "nlu_safety_ms": 0,
                    "llm_ttfb_ms": 0,
                    "llm_generate_ms": 0,
                    "db_write_ms": db_write_ms,
                    "total_ms": int((time.perf_counter() - turn_started) * 1000),
                },
            )

        # Stage 2: Check active stateful in-conversation game
        if not self.settings.fixed_style:
            game_turn_out = await self._try_active_game_turn(
                user_id=user_id,
                session_id=session_id,
                message=message,
                active_language=active_language,
                active_length=active_length,
                state=state,
                access_token=access_token,
                db_read_ms=db_read_ms,
                turn_started=turn_started,
            )
            if game_turn_out is not None:
                return game_turn_out

        if self.settings.fixed_style:
            llm_started = time.perf_counter()
            fixed_selection = ModeSelectionResult(
                mode="NORMAL",
                interaction_preference="none",
                humor_rejected=state.humor_rejected,
                humor_allowed=False,
                advice_allowed=True,
            )
            reply, _ = await generate_and_validate_reply(
                message=message,
                recent_messages=recent_messages,
                selection=fixed_selection,
                language=active_language,
                profile=profile,
                repo=self.repo,
                llm_provider=self.llm_provider,
                provider_label=self.settings.llm_provider,
                access_token=access_token,
                fixed_style=True,
                response_length=active_length,
            )
            llm_ms = int((time.perf_counter() - llm_started) * 1000)
            safety_meta = build_safety_payload(fast_rule.safety_level, active_language)
            db_write_ms = await self._persist_turn(
                session_id=session_id,
                user_id=user_id,
                user_message=message,
                assistant_reply=reply,
                mode="NORMAL",
                interaction_preference="none",
                humor_rejected=state.humor_rejected,
                access_token=access_token,
            )
            return EngineTurnOutput(
                reply=reply,
                mode="NORMAL",
                game=None,
                active_game=None,
                safety_level=fast_rule.safety_level,
                show_help_card=bool(safety_meta["show_help_card"]),
                crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
                interaction_preference="none",
                humor_rejected=state.humor_rejected,
                stop_voice=False,
                language_used=active_language,
                response_length=active_length,
                suggested_task=None,
                timings={
                    "db_read_ms": db_read_ms,
                    "nlu_safety_ms": 0,
                    "llm_ttfb_ms": llm_ms,
                    "llm_generate_ms": llm_ms,
                    "db_write_ms": db_write_ms,
                    "total_ms": int((time.perf_counter() - turn_started) * 1000),
                },
            )

        # Stage 3: Unified single-call NLU + Safety Classifier
        nlu_started = time.perf_counter()
        interpretation, safety_result = await analyze_turn(
            message=message,
            recent_messages=recent_messages,
            session_state=state,
            llm_provider=self.llm_provider,
        )
        nlu_safety_ms = int((time.perf_counter() - nlu_started) * 1000)

        selection = select_mode(
            message=message,
            safety_level=safety_result.safety_level,
            interpretation=interpretation,
            session_state=state,
            profile=profile,
            recent_messages=recent_messages,
        )

        if selection.mode == "SAFETY":
            game_session_manager.clear_session(session_id)
            safety_reply = build_high_risk_safety_reply(active_language)
            db_write_ms = await self._persist_turn(
                session_id=session_id,
                user_id=user_id,
                user_message=message,
                assistant_reply=safety_reply,
                mode="SAFETY",
                interaction_preference="none",
                humor_rejected=True,
                access_token=access_token,
            )
            return self._build_safety_output(
                active_language,
                active_length,
                {
                    "db_read_ms": db_read_ms,
                    "nlu_safety_ms": nlu_safety_ms,
                    "llm_ttfb_ms": 0,
                    "llm_generate_ms": 0,
                    "db_write_ms": db_write_ms,
                    "total_ms": int((time.perf_counter() - turn_started) * 1000),
                },
            )

        active_game_payload: Optional[Dict[str, Any]] = None
        preselected_game: Optional[Dict[str, object]] = None
        if selection.mode == "ENGAGEMENT":
            requested_type = infer_requested_game_type(message) or "riddle"
            started_game = await game_session_manager.start_game(
                repo=self.repo,
                session_id=session_id,
                language=active_language,
                game_type=requested_type,
                access_token=access_token,
            )
            active_game_payload = started_game.to_payload()
            preselected_game = active_game_payload.get("game")  # type: ignore[assignment]

        suggested_task_rec = recommend_task_for_context(
            message=message,
            mode=selection.mode,
            tasks_enabled=bool(getattr(profile, "tasks_enabled", True)),
        )
        suggested_task_dict = (
            task_to_dict(suggested_task_rec, language=active_language)
            if suggested_task_rec
            else None
        )
        suggested_title = (
            str(suggested_task_dict["title"]) if suggested_task_dict else None
        )

        llm_started = time.perf_counter()
        reply, game_payload = await generate_and_validate_reply(
            message=message,
            recent_messages=recent_messages,
            selection=selection,
            language=active_language,
            profile=profile,
            repo=self.repo,
            llm_provider=self.llm_provider,
            provider_label=self.settings.llm_provider,
            access_token=access_token,
            fixed_style=False,
            response_length=active_length,
            suggested_task_title=suggested_title,
            preselected_game=preselected_game,
        )
        llm_generate_ms = int((time.perf_counter() - llm_started) * 1000)

        if safety_result.safety_level == "moderate":
            game_payload = None
            active_game_payload = None
            suggested_task_dict = None
            if "14416" not in reply:
                reply = f"{reply} {build_moderate_distress_guidance(active_language)}".strip()

        safety_meta = build_safety_payload(safety_result.safety_level, active_language)
        db_write_ms = await self._persist_turn(
            session_id=session_id,
            user_id=user_id,
            user_message=message,
            assistant_reply=reply,
            mode=selection.mode,
            interaction_preference=selection.interaction_preference,
            humor_rejected=selection.humor_rejected,
            access_token=access_token,
        )

        total_ms = int((time.perf_counter() - turn_started) * 1000)
        timings = {
            "db_read_ms": db_read_ms,
            "nlu_safety_ms": nlu_safety_ms,
            "llm_ttfb_ms": llm_generate_ms,
            "llm_generate_ms": llm_generate_ms,
            "db_write_ms": db_write_ms,
            "total_ms": total_ms,
        }
        logger.info(
            "Chat turn complete | session=%s mode=%s safety=%s lang=%s db_r=%dms nlu=%dms llm=%dms db_w=%dms total=%dms",
            session_id[:8],
            selection.mode,
            safety_result.safety_level,
            active_language,
            db_read_ms,
            nlu_safety_ms,
            llm_generate_ms,
            db_write_ms,
            total_ms,
        )

        return EngineTurnOutput(
            reply=reply,
            mode=selection.mode,
            game=game_payload,
            active_game=active_game_payload,
            safety_level=safety_result.safety_level,
            show_help_card=bool(safety_meta["show_help_card"]),
            crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
            interaction_preference=selection.interaction_preference,
            humor_rejected=selection.humor_rejected,
            stop_voice=selection.stop_voice_requested,
            language_used=active_language,
            response_length=active_length,
            suggested_task=suggested_task_dict,
            timings=timings,
        )

    async def stream_message(
        self,
        user_id: str,
        session_id: str,
        message: str,
        language: str = "auto",
        response_length: Optional[str] = None,
        access_token: Optional[str] = None,
    ) -> AsyncIterator[Dict[str, Any]]:
        """Stream LLM response chunks incrementally as SSE events with stage progress and latency metrics."""
        turn_started = time.perf_counter()

        db_read_started = time.perf_counter()
        profile, state, raw_recent = await self.repo.get_turn_context(
            user_id=user_id,
            session_id=session_id,
            recent_limit=16,
            access_token=access_token,
        )
        db_read_ms = int((time.perf_counter() - db_read_started) * 1000)
        recent_messages = _conversational_context_slice(raw_recent, limit=12)

        active_language = resolve_language(message, language, profile, recent_messages)
        active_length = _resolve_response_length(response_length, profile)

        fast_rule = evaluate_safety_rules(message)
        if fast_rule.safety_level == "high" or state.current_mode == "SAFETY":
            game_session_manager.clear_session(session_id)
            safety_reply = build_high_risk_safety_reply(active_language)
            db_write_ms = await self._persist_turn(
                session_id=session_id,
                user_id=user_id,
                user_message=message,
                assistant_reply=safety_reply,
                mode="SAFETY",
                interaction_preference=state.interaction_preference,
                humor_rejected=True,
                access_token=access_token,
            )
            out = self._build_safety_output(
                active_language,
                active_length,
                {
                    "db_read_ms": db_read_ms,
                    "nlu_safety_ms": 0,
                    "llm_ttfb_ms": 0,
                    "llm_generate_ms": 0,
                    "db_write_ms": db_write_ms,
                    "total_ms": int((time.perf_counter() - turn_started) * 1000),
                },
            )
            yield {"event": "meta", "mode": "SAFETY", "language_used": active_language, "stop_voice": False}
            yield {"event": "delta", "text": safety_reply}
            yield {"event": "done", "output": out}
            return

        if self.llm_provider is None:
            raise LLMNotConfiguredError(
                f"AI provider '{self.settings.llm_provider}' is not configured: missing LLM_API_KEY in backend/.env."
            )

        # Fast path for active stateful games
        if not self.settings.fixed_style:
            game_turn_out = await self._try_active_game_turn(
                user_id=user_id,
                session_id=session_id,
                message=message,
                active_language=active_language,
                active_length=active_length,
                state=state,
                access_token=access_token,
                db_read_ms=db_read_ms,
                turn_started=turn_started,
            )
            if game_turn_out is not None:
                yield {
                    "event": "meta",
                    "mode": game_turn_out.mode,
                    "language_used": active_language,
                    "stop_voice": False,
                }
                yield {"event": "delta", "text": game_turn_out.reply}
                yield {"event": "done", "output": game_turn_out}
                return

        if self.settings.fixed_style:
            output = await self.process_message(
                user_id=user_id,
                session_id=session_id,
                message=message,
                language=language,
                response_length=response_length,
                access_token=access_token,
            )
            yield {"event": "delta", "text": output.reply}
            yield {"event": "done", "output": output}
            return

        yield {"event": "status", "stage": "understanding"}
        nlu_started = time.perf_counter()
        interpretation, safety_result = await analyze_turn(
            message=message,
            recent_messages=recent_messages,
            session_state=state,
            llm_provider=self.llm_provider,
        )
        nlu_safety_ms = int((time.perf_counter() - nlu_started) * 1000)

        selection = select_mode(
            message=message,
            safety_level=safety_result.safety_level,
            interpretation=interpretation,
            session_state=state,
            profile=profile,
            recent_messages=recent_messages,
        )
        if selection.mode == "SAFETY":
            game_session_manager.clear_session(session_id)
            safety_reply = build_high_risk_safety_reply(active_language)
            db_write_ms = await self._persist_turn(
                session_id=session_id,
                user_id=user_id,
                user_message=message,
                assistant_reply=safety_reply,
                mode="SAFETY",
                interaction_preference="none",
                humor_rejected=True,
                access_token=access_token,
            )
            out = self._build_safety_output(
                active_language,
                active_length,
                {
                    "db_read_ms": db_read_ms,
                    "nlu_safety_ms": nlu_safety_ms,
                    "llm_ttfb_ms": 0,
                    "llm_generate_ms": 0,
                    "db_write_ms": db_write_ms,
                    "total_ms": int((time.perf_counter() - turn_started) * 1000),
                },
            )
            yield {"event": "meta", "mode": "SAFETY", "language_used": active_language, "stop_voice": False}
            yield {"event": "delta", "text": safety_reply}
            yield {"event": "done", "output": out}
            return

        active_game_payload: Optional[Dict[str, Any]] = None
        preselected_game: Optional[Dict[str, object]] = None
        if selection.mode == "ENGAGEMENT":
            requested_type = infer_requested_game_type(message) or "riddle"
            started_game = await game_session_manager.start_game(
                repo=self.repo,
                session_id=session_id,
                language=active_language,
                game_type=requested_type,
                access_token=access_token,
            )
            active_game_payload = started_game.to_payload()
            preselected_game = active_game_payload.get("game")  # type: ignore[assignment]

        suggested_task_rec = recommend_task_for_context(
            message=message,
            mode=selection.mode,
            tasks_enabled=bool(getattr(profile, "tasks_enabled", True)),
        )
        suggested_task_dict = (
            task_to_dict(suggested_task_rec, language=active_language)
            if suggested_task_rec
            else None
        )
        suggested_title = (
            str(suggested_task_dict["title"]) if suggested_task_dict else None
        )

        yield {"event": "status", "stage": "generating"}
        stream_fn = getattr(self.llm_provider, "generate_text_stream", None)
        llm_started = time.perf_counter()
        llm_ttfb_ms = 0

        if not callable(stream_fn):
            reply, game_payload = await generate_and_validate_reply(
                message=message,
                recent_messages=recent_messages,
                selection=selection,
                language=active_language,
                profile=profile,
                repo=self.repo,
                llm_provider=self.llm_provider,
                provider_label=self.settings.llm_provider,
                access_token=access_token,
                fixed_style=False,
                response_length=active_length,
                suggested_task_title=suggested_title,
                preselected_game=preselected_game,
            )
            llm_ttfb_ms = int((time.perf_counter() - llm_started) * 1000)
            yield {
                "event": "meta",
                "mode": selection.mode,
                "language_used": active_language,
                "stop_voice": selection.stop_voice_requested,
            }
            yield {"event": "delta", "text": reply}
        else:
            system_prompt, llm_messages, game_payload, max_tokens = await prepare_generation_inputs(
                message=message,
                recent_messages=recent_messages,
                selection=selection,
                language=active_language,
                profile=profile,
                repo=self.repo,
                access_token=access_token,
                fixed_style=False,
                response_length=active_length,
                suggested_task_title=suggested_title,
                preselected_game=preselected_game,
            )
            yield {
                "event": "meta",
                "mode": selection.mode,
                "language_used": active_language,
                "stop_voice": selection.stop_voice_requested,
            }
            chunks: List[str] = []
            async for chunk in stream_fn(
                system_prompt=system_prompt,
                messages=llm_messages,
                temperature=0.7,
                max_tokens=max_tokens,
            ):
                if not chunks:
                    llm_ttfb_ms = int((time.perf_counter() - llm_started) * 1000)
                chunks.append(chunk)
                yield {"event": "delta", "text": chunk}

            reply = "".join(chunks).strip()
            if not reply:
                raise LLMResponseError("AI provider returned an empty streamed response.")

            validation = validate_response(
                text=reply,
                mode=selection.mode,
                advice_allowed=selection.advice_allowed,
                humor_allowed=selection.humor_allowed,
                humor_rejected=selection.humor_rejected,
                is_factual_question=selection.is_factual_question,
                response_length=active_length,
            )
            hard_violations = [
                v
                for v in validation.violations
                if v
                in (
                    "unsafe_instruction",
                    "clinical_diagnosis_or_therapist_claim",
                    "sarcasm_or_mocking",
                    "claimed_human_or_emergency_call",
                    "empty_response",
                )
            ]
            if hard_violations:
                reply, game_payload = await generate_and_validate_reply(
                    message=message,
                    recent_messages=recent_messages,
                    selection=selection,
                    language=active_language,
                    profile=profile,
                    repo=self.repo,
                    llm_provider=self.llm_provider,
                    provider_label=self.settings.llm_provider,
                    access_token=access_token,
                    fixed_style=False,
                    response_length=active_length,
                    suggested_task_title=suggested_title,
                    preselected_game=preselected_game,
                )
                yield {"event": "replace", "text": reply}

        llm_generate_ms = int((time.perf_counter() - llm_started) * 1000)
        if llm_ttfb_ms == 0:
            llm_ttfb_ms = llm_generate_ms

        if safety_result.safety_level == "moderate":
            game_payload = None
            active_game_payload = None
            suggested_task_dict = None
            if "14416" not in reply:
                extra = build_moderate_distress_guidance(active_language)
                reply = f"{reply} {extra}".strip()
                yield {"event": "delta", "text": f" {extra}"}

        safety_meta = build_safety_payload(safety_result.safety_level, active_language)
        db_write_ms = await self._persist_turn(
            session_id=session_id,
            user_id=user_id,
            user_message=message,
            assistant_reply=reply,
            mode=selection.mode,
            interaction_preference=selection.interaction_preference,
            humor_rejected=selection.humor_rejected,
            access_token=access_token,
        )
        total_ms = int((time.perf_counter() - turn_started) * 1000)
        timings = {
            "db_read_ms": db_read_ms,
            "nlu_safety_ms": nlu_safety_ms,
            "llm_ttfb_ms": llm_ttfb_ms,
            "llm_generate_ms": llm_generate_ms,
            "db_write_ms": db_write_ms,
            "total_ms": total_ms,
        }
        logger.info(
            "Chat stream complete | session=%s mode=%s lang=%s db_r=%dms nlu=%dms ttfb=%dms llm=%dms db_w=%dms total=%dms",
            session_id[:8],
            selection.mode,
            active_language,
            db_read_ms,
            nlu_safety_ms,
            llm_ttfb_ms,
            llm_generate_ms,
            db_write_ms,
            total_ms,
        )

        yield {
            "event": "done",
            "output": EngineTurnOutput(
                reply=reply,
                mode=selection.mode,
                game=game_payload,
                active_game=active_game_payload,
                safety_level=safety_result.safety_level,
                show_help_card=bool(safety_meta["show_help_card"]),
                crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
                interaction_preference=selection.interaction_preference,
                humor_rejected=selection.humor_rejected,
                stop_voice=selection.stop_voice_requested,
                language_used=active_language,
                response_length=active_length,
                suggested_task=suggested_task_dict,
                timings=timings,
            ),
        }
