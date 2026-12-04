from __future__ import annotations

import re
from typing import List, Optional

from app.ai.generator import generate_and_validate_reply
from app.ai.interpreter import interpret_turn
from app.ai.mode_selector import select_mode
from app.ai.models import EngineTurnOutput, ModeSelectionResult
from app.config.settings import Settings
from app.db.repositories import (
    MessageRecord,
    ProfileRecord,
    Repository,
    SessionStateRecord,
)
from app.llm.provider import LLMProvider
from app.safety.classifier import screen_message_safety
from app.safety.responses import (
    build_high_risk_safety_reply,
    build_moderate_distress_guidance,
    build_safety_payload,
)

TELUGU_SCRIPT_RE = re.compile(r"[\u0C00-\u0C7F]")


def resolve_language(message: str, requested_language: str, profile: ProfileRecord) -> str:
    """Reply in the user's language: Telugu script in message forces 'te', else request/profile."""
    if TELUGU_SCRIPT_RE.search(message or ""):
        return "te"
    if requested_language in ("en", "te"):
        return requested_language
    return "te" if profile.preferred_language == "te" else "en"


class AdaptiveCompanionEngine:
    """Orchestrates the 8-step Adaptive Companion pipeline per chat turn."""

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
        language: str = "en",
        access_token: Optional[str] = None,
    ) -> EngineTurnOutput:
        # Step 2: Load recent context (~10 messages) + session_state + profile
        profile = await self.repo.get_profile(user_id, access_token=access_token)
        state = await self.repo.get_session_state(
            session_id, user_id, access_token=access_token
        )
        if state is None:
            state = SessionStateRecord(session_id=session_id)
        recent_messages = await self.repo.get_recent_messages(
            session_id, user_id, limit=10, access_token=access_token
        )

        active_language = resolve_language(message, language, profile)

        # Step 3: SAFETY SCREEN FIRST, before interpretation or generation
        safety_result = await screen_message_safety(
            message=message,
            recent_messages=[
                {"role": m.role, "content": m.content} for m in recent_messages[-4:]
            ],
            llm_provider=self.llm_provider,
        )

        # Immediate safety concern OR session already in terminal SAFETY mode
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
            )

        # Prototype A evaluation mode (FIXED_STYLE=true): bypass interpreter/mode_selector/games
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
                repo=self.repo,
                llm_provider=self.llm_provider,
                access_token=access_token,
                fixed_style=True,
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
            )

        # Step 4: LLM Interpretation (strict JSON, tentative emotion never persisted)
        interpretation = await interpret_turn(
            message=message,
            recent_messages=recent_messages,
            session_state=state,
            llm_provider=self.llm_provider,
        )

        # Step 5: Deterministic Mode Selection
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
            )

        # Step 6 & 7: Mode-specific response or approved game + post-generation validation
        reply, game_payload = await generate_and_validate_reply(
            message=message,
            recent_messages=recent_messages,
            selection=selection,
            language=active_language,
            repo=self.repo,
            llm_provider=self.llm_provider,
            access_token=access_token,
            fixed_style=False,
        )

        if safety_result.safety_level == "moderate":
            # Ensure gentle human/professional connection encouragement and no playful card
            game_payload = None
            if "14416" not in reply:
                reply = f"{reply} {build_moderate_distress_guidance(active_language)}".strip()

        safety_meta = build_safety_payload(safety_result.safety_level, active_language)

        # Step 8: Persist messages + session_states (NO inferred emotion labels stored)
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

        return EngineTurnOutput(
            reply=reply,
            mode=selection.mode,
            game=game_payload,
            safety_level=safety_result.safety_level,
            show_help_card=bool(safety_meta["show_help_card"]),
            crisis_resources=safety_meta["crisis_resources"],  # type: ignore[arg-type]
            interaction_preference=selection.interaction_preference,
            humor_rejected=selection.humor_rejected,
        )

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
