from __future__ import annotations

from typing import Dict, List, Optional

from app.ai.models import (
    InteractionPref,
    InterpretationResult,
    ModeType,
    VALID_MODES,
    VALID_PREFERENCES,
)
from app.ai.mode_selector import (
    detect_explicit_command,
    has_comfort_cues,
    is_context_carryover,
)
from app.ai.prompts import INTERPRETER_SYSTEM_PROMPT
from app.db.repositories import MessageRecord, SessionStateRecord
from app.llm.provider import LLMError, LLMProvider


def fallback_interpret(
    message: str,
    session_state: SessionStateRecord,
    recent_messages: Optional[List[MessageRecord]] = None,
) -> InterpretationResult:
    """Deterministic fallback interpreter used when LLM is unavailable or returns invalid JSON."""
    cmd = detect_explicit_command(message)
    if cmd == "quiet":
        return InterpretationResult(
            intent="need_space",
            expressed_emotion="guarded",
            interaction_preference="wants_space",
            suggested_mode="QUIET",
            humor_allowed=False,
            advice_allowed=False,
        )
    if cmd == "listening":
        return InterpretationResult(
            intent="vent",
            expressed_emotion="frustrated",
            interaction_preference="wants_to_vent",
            suggested_mode="LISTENING",
            humor_allowed=False,
            advice_allowed=False,
        )
    if cmd == "guidance":
        return InterpretationResult(
            intent="seek_advice",
            expressed_emotion="uncertain",
            interaction_preference="wants_advice",
            suggested_mode="GUIDANCE",
            humor_allowed=False,
            advice_allowed=True,
        )
    if cmd == "playful":
        return InterpretationResult(
            intent="ask_for_humor",
            expressed_emotion="open",
            interaction_preference="welcomes_humor",
            suggested_mode="PLAYFUL",
            humor_allowed=True,
            advice_allowed=False,
        )
    if cmd == "stop_humor":
        return InterpretationResult(
            intent="reject_humor",
            expressed_emotion="annoyed",
            interaction_preference="wants_to_vent",
            suggested_mode="LISTENING",
            humor_allowed=False,
            advice_allowed=False,
        )

    if has_comfort_cues(message):
        return InterpretationResult(
            intent="share_hard_day",
            expressed_emotion="heavy",
            interaction_preference="none",
            suggested_mode="COMFORT",
            humor_allowed=False,
            advice_allowed=False,
        )

    if is_context_carryover(message):
        prior_mode: ModeType = (
            session_state.current_mode
            if session_state.current_mode in ("COMFORT", "LISTENING")
            else "COMFORT"
        )
        return InterpretationResult(
            intent="follow_up_context",
            expressed_emotion="stressed",
            interaction_preference="none",
            suggested_mode=prior_mode,
            humor_allowed=False,
            advice_allowed=False,
        )

    # Check if conversation already has emotional momentum
    for msg in reversed(recent_messages or []):
        if msg.mode in ("COMFORT", "LISTENING"):
            return InterpretationResult(
                intent="continue_sharing",
                expressed_emotion="reflective",
                interaction_preference="none",
                suggested_mode="LISTENING",
                humor_allowed=False,
                advice_allowed=False,
            )

    return InterpretationResult(
        intent="general_check_in",
        expressed_emotion="neutral",
        interaction_preference="none",
        suggested_mode="LISTENING",
        humor_allowed=False,
        advice_allowed=False,
    )


async def interpret_turn(
    message: str,
    recent_messages: List[MessageRecord],
    session_state: SessionStateRecord,
    llm_provider: Optional[LLMProvider],
) -> InterpretationResult:
    """Interpret user intent and interaction preference via strict JSON LLM call."""
    if llm_provider is None:
        return fallback_interpret(message, session_state, recent_messages)

    history_lines = [
        f"{m.role} ({m.mode}): {m.content}" for m in recent_messages[-10:]
    ]
    context_summary = "\n".join(history_lines) if history_lines else "(new session)"
    user_payload = (
        f"Current session_state: mode={session_state.current_mode}, "
        f"interaction_preference={session_state.interaction_preference}, "
        f"humor_rejected={session_state.humor_rejected}\n\n"
        f"Recent messages:\n{context_summary}\n\n"
        f"Latest user message:\n{message}"
    )

    try:
        raw = await llm_provider.generate_json(
            system_prompt=INTERPRETER_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": user_payload}],
            temperature=0.1,
            max_tokens=220,
        )
    except LLMError:
        return fallback_interpret(message, session_state, recent_messages)

    pref_raw = str(raw.get("interaction_preference", "none")).strip()
    pref: InteractionPref = (
        pref_raw if pref_raw in VALID_PREFERENCES else "none"  # type: ignore[assignment]
    )

    mode_raw = str(raw.get("suggested_mode", "LISTENING")).strip().upper()
    if mode_raw == "SAFETY":
        mode_raw = "COMFORT"
    suggested: ModeType = (
        mode_raw if mode_raw in VALID_MODES else "LISTENING"  # type: ignore[assignment]
    )

    return InterpretationResult(
        intent=str(raw.get("intent", "general_sharing"))[:80],
        expressed_emotion=str(raw.get("expressed_emotion", "neutral"))[:40],
        interaction_preference=pref,
        suggested_mode=suggested,
        humor_allowed=bool(raw.get("humor_allowed", False)),
        advice_allowed=bool(raw.get("advice_allowed", False)),
        requires_safety_review=bool(raw.get("requires_safety_review", False)),
    )
