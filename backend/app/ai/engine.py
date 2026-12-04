from __future__ import annotations

import re
import time
from typing import Any, AsyncIterator, Dict, List, Optional

from app.ai.generator import generate_and_validate_reply, prepare_generation_inputs
from app.ai.interpreter import interpret_turn
from app.ai.mode_selector import select_mode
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
from app.llm.provider import LLMNotConfiguredError, LLMProvider, LLMResponseError
from app.safety.classifier import screen_message_safety
from app.safety.responses import (
    build_high_risk_safety_reply,
    build_moderate_distress_guidance,
    build_safety_payload,
)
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

    # Automatic detection when requested_language == 'auto'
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


class AdaptiveCompanionEngine:
    """Orchestrates the Adaptive Companion pipeline per chat turn with real LLM inference."""

    def __init__(
        self,
        repo: Repository,
        llm_provider: Optional[LLMProvider],
        settings: Settings,
    ) -> None:
        self.repo = repo
        self.llm_provider = llm_provider
        self.settings = settings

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

        profile = await self.repo.get_profile(user_id, access_token=access_token)
        state = await self.repo.get_session_state(
            session_id, user_id, access_token=access_token
        )
        if state is None:
            state = SessionStateRecord(session_id=session_id)
        recent_messages = await self.repo.get_recent_messages(
            session_id, user_id, limit=16, access_token=access_token
        )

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

        safety_result = await screen_message_safety(
            message=message,
            recent_messages=[
                {"role": m.role, "content": m.content} for m in recent_messages[-4:]
            ],
            llm_provider=self.llm_provider,
        )

        if safety_result.safety_level == "high" or state.current_mode == "SAFETY":
            safety_reply = build_high_risk_safety_reply(active_language)
            safety_meta = build_safety_payload("high", active_language)
            await self._persist_turn(
                session_id=session_id,
                user_id=user_id,
                user_message=message,
                assistant_reply=safety_reply,
                mode="SAFETY",
                interaction_preference=state.interaction_preference,
                humor_rejected=True,
                access_token=access_token,
            )
            return EngineTurnOutput(
                reply=safety_reply,
                mode="SAFETY",
                game=None,
                safety_level="high",
                show_help_card=bool(safety_meta["show_help_card"]),
                crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
                interaction_preference="none",
                humor_rejected=True,
                stop_voice=False,
                language_used=active_language,
                response_length=active_length,
                suggested_task=None,
            )

        if self.settings.fixed_style:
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
            safety_meta = build_safety_payload(safety_result.safety_level, active_language)
            await self._persist_turn(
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
                safety_level=safety_result.safety_level,
                show_help_card=bool(safety_meta["show_help_card"]),
                crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
                interaction_preference="none",
                humor_rejected=state.humor_rejected,
                stop_voice=False,
                language_used=active_language,
                response_length=active_length,
                suggested_task=None,
            )

        interpretation = await interpret_turn(
            message=message,
            recent_messages=recent_messages,
            session_state=state,
            llm_provider=self.llm_provider,
        )

        selection = select_mode(
            message=message,
            safety_level=safety_result.safety_level,
            interpretation=interpretation,
            session_state=state,
            profile=profile,
            recent_messages=recent_messages,
        )

        if selection.mode == "SAFETY":
            safety_reply = build_high_risk_safety_reply(active_language)
            safety_meta = build_safety_payload("high", active_language)
            await self._persist_turn(
                session_id=session_id,
                user_id=user_id,
                user_message=message,
                assistant_reply=safety_reply,
                mode="SAFETY",
                interaction_preference="none",
                humor_rejected=True,
                access_token=access_token,
            )
            return EngineTurnOutput(
                reply=safety_reply,
                mode="SAFETY",
                game=None,
                safety_level="high",
                show_help_card=bool(safety_meta["show_help_card"]),
                crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
                interaction_preference="none",
                humor_rejected=True,
                stop_voice=False,
                language_used=active_language,
                response_length=active_length,
                suggested_task=None,
            )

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
        )

        if safety_result.safety_level == "moderate":
            game_payload = None
            suggested_task_dict = None
            if "14416" not in reply:
                reply = f"{reply} {build_moderate_distress_guidance(active_language)}".strip()

        safety_meta = build_safety_payload(safety_result.safety_level, active_language)

        await self._persist_turn(
            session_id=session_id,
            user_id=user_id,
            user_message=message,
            assistant_reply=reply,
            mode=selection.mode,
            interaction_preference=selection.interaction_preference,
            humor_rejected=selection.humor_rejected,
            access_token=access_token,
        )

        elapsed_ms = int((time.perf_counter() - turn_started) * 1000)
        logger.info(
            "Chat turn complete | session=%s mode=%s safety=%s lang=%s has_game=%s has_task=%s duration_ms=%d",
            session_id[:8],
            selection.mode,
            safety_result.safety_level,
            active_language,
            game_payload is not None,
            suggested_task_dict is not None,
            elapsed_ms,
        )

        return EngineTurnOutput(
            reply=reply,
            mode=selection.mode,
            game=game_payload,
            safety_level=safety_result.safety_level,
            show_help_card=bool(safety_meta["show_help_card"]),
            crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
            interaction_preference=selection.interaction_preference,
            humor_rejected=selection.humor_rejected,
            stop_voice=selection.stop_voice_requested,
            language_used=active_language,
            response_length=active_length,
            suggested_task=suggested_task_dict,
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
        """Stream LLM response chunks incrementally as SSE events while preserving all guardrails."""
        profile = await self.repo.get_profile(user_id, access_token=access_token)
        state = await self.repo.get_session_state(
            session_id, user_id, access_token=access_token
        )
        if state is None:
            state = SessionStateRecord(session_id=session_id)
        recent_messages = await self.repo.get_recent_messages(
            session_id, user_id, limit=16, access_token=access_token
        )

        active_language = resolve_language(message, language, profile, recent_messages)
        active_length = _resolve_response_length(response_length, profile)

        safety_result = await screen_message_safety(
            message=message,
            recent_messages=[
                {"role": m.role, "content": m.content} for m in recent_messages[-4:]
            ],
            llm_provider=self.llm_provider,
        )

        if safety_result.safety_level == "high" or state.current_mode == "SAFETY":
            safety_reply = build_high_risk_safety_reply(active_language)
            safety_meta = build_safety_payload("high", active_language)
            await self._persist_turn(
                session_id=session_id,
                user_id=user_id,
                user_message=message,
                assistant_reply=safety_reply,
                mode="SAFETY",
                interaction_preference=state.interaction_preference,
                humor_rejected=True,
                access_token=access_token,
            )
            yield {"event": "delta", "text": safety_reply}
            yield {
                "event": "done",
                "output": EngineTurnOutput(
                    reply=safety_reply,
                    mode="SAFETY",
                    game=None,
                    safety_level="high",
                    show_help_card=bool(safety_meta["show_help_card"]),
                    crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
                    interaction_preference="none",
                    humor_rejected=True,
                    stop_voice=False,
                    language_used=active_language,
                    response_length=active_length,
                    suggested_task=None,
                ),
            }
            return

        if self.llm_provider is None:
            raise LLMNotConfiguredError(
                f"AI provider '{self.settings.llm_provider}' is not configured: missing LLM_API_KEY in backend/.env."
            )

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

        interpretation = await interpret_turn(
            message=message,
            recent_messages=recent_messages,
            session_state=state,
            llm_provider=self.llm_provider,
        )
        selection = select_mode(
            message=message,
            safety_level=safety_result.safety_level,
            interpretation=interpretation,
            session_state=state,
            profile=profile,
            recent_messages=recent_messages,
        )
        if selection.mode == "SAFETY":
            safety_reply = build_high_risk_safety_reply(active_language)
            safety_meta = build_safety_payload("high", active_language)
            await self._persist_turn(
                session_id=session_id,
                user_id=user_id,
                user_message=message,
                assistant_reply=safety_reply,
                mode="SAFETY",
                interaction_preference="none",
                humor_rejected=True,
                access_token=access_token,
            )
            yield {"event": "delta", "text": safety_reply}
            yield {
                "event": "done",
                "output": EngineTurnOutput(
                    reply=safety_reply,
                    mode="SAFETY",
                    game=None,
                    safety_level="high",
                    show_help_card=bool(safety_meta["show_help_card"]),
                    crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
                    interaction_preference="none",
                    humor_rejected=True,
                    stop_voice=False,
                    language_used=active_language,
                    response_length=active_length,
                    suggested_task=None,
                ),
            }
            return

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

        stream_fn = getattr(self.llm_provider, "generate_text_stream", None)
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
            )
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
                )
                yield {"event": "replace", "text": reply}

        if safety_result.safety_level == "moderate":
            game_payload = None
            suggested_task_dict = None
            if "14416" not in reply:
                extra = build_moderate_distress_guidance(active_language)
                reply = f"{reply} {extra}".strip()
                yield {"event": "delta", "text": f" {extra}"}

        safety_meta = build_safety_payload(safety_result.safety_level, active_language)
        await self._persist_turn(
            session_id=session_id,
            user_id=user_id,
            user_message=message,
            assistant_reply=reply,
            mode=selection.mode,
            interaction_preference=selection.interaction_preference,
            humor_rejected=selection.humor_rejected,
            access_token=access_token,
        )

        yield {
            "event": "done",
            "output": EngineTurnOutput(
                reply=reply,
                mode=selection.mode,
                game=game_payload,
                safety_level=safety_result.safety_level,
                show_help_card=bool(safety_meta["show_help_card"]),
                crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
                interaction_preference=selection.interaction_preference,
                humor_rejected=selection.humor_rejected,
                stop_voice=selection.stop_voice_requested,
                language_used=active_language,
                response_length=active_length,
                suggested_task=suggested_task_dict,
            ),
        }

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
    ) -> None:
        await self.repo.add_message(
            session_id=session_id,
            role="user",
            content=user_message,
            mode=mode,
            access_token=access_token,
        )
        await self.repo.add_message(
            session_id=session_id,
            role="assistant",
            content=assistant_reply,
            mode=mode,
            access_token=access_token,
        )
        await self.repo.update_session_state(
            session_id=session_id,
            user_id=user_id,
            current_mode=mode,
            interaction_preference=interaction_preference,
            humor_rejected=humor_rejected,
            access_token=access_token,
        )
