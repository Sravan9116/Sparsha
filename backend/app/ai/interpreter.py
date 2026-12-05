from __future__ import annotations

from typing import List, Optional, Tuple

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
from app.config.logging_config import logger
from app.db.repositories import MessageRecord, SessionStateRecord
from app.llm.provider import (
    LLMNotConfiguredError,
    LLMProvider,
    LLMResponseError,
)
from app.safety.rules import SafetyLevel, SafetyRuleResult, evaluate_safety_rules


def fallback_interpret(
    message: str,
    session_state: SessionStateRecord,
    recent_messages: Optional[List[MessageRecord]] = None,
) -> InterpretationResult:
    """Deterministic structural fallback ONLY when NLU JSON parsing fails."""
    cmd = detect_explicit_command(message)
    if cmd in ("quiet", "stop_speaking"):
        return InterpretationResult(
            intent="need_space",
            expressed_emotion="uncertain",
            interaction_preference="wants_space",
            suggested_mode="QUIET",
            humor_allowed=False,
            advice_allowed=False,
        )
    if cmd == "listening":
        return InterpretationResult(
            intent="vent",
            expressed_emotion="uncertain",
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
    if cmd == "engagement":
        return InterpretationResult(
            intent="ask_for_game",
            expressed_emotion="curious",
            interaction_preference="welcomes_humor",
            suggested_mode="ENGAGEMENT",
            humor_allowed=True,
            advice_allowed=False,
            wants_engagement=True,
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
            expressed_emotion="uncertain",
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
            expressed_emotion="uncertain",
            interaction_preference="none",
            suggested_mode=prior_mode,
            humor_allowed=False,
            advice_allowed=False,
        )

    return InterpretationResult(
        intent="general_chat",
        expressed_emotion="uncertain",
        interaction_preference="none",
        suggested_mode="NORMAL",
        humor_allowed=False,
        advice_allowed=False,
    )


async def analyze_turn(
    message: str,
    recent_messages: List[MessageRecord],
    session_state: SessionStateRecord,
    llm_provider: Optional[LLMProvider],
) -> Tuple[InterpretationResult, SafetyRuleResult]:
    """Single-pass safety screening + NLU turn analysis (halves pre-response LLM latency)."""
    rule_result = evaluate_safety_rules(message)
    if rule_result.safety_level == "high" or session_state.current_mode == "SAFETY":
        return (
            InterpretationResult(
                intent="safety_concern",
                expressed_emotion="uncertain",
                interaction_preference="none",
                suggested_mode="SAFETY",
                humor_allowed=False,
                advice_allowed=False,
                requires_safety_review=True,
                safety_level="high",
            ),
            rule_result,
        )

    if llm_provider is None:
        raise LLMNotConfiguredError(
            "No AI provider configured. Set LLM_API_KEY in backend/.env to enable Sparsha conversations."
        )

    history_lines = [
        f"{m.role} ({m.mode}): {m.content}" for m in recent_messages[-8:]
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
            temperature=0.05,
            max_tokens=180,
        )
    except LLMResponseError as exc:
        logger.warning("Unified NLU returned invalid JSON; falling back to structural cues: %s", exc)
        fb = fallback_interpret(message, session_state, recent_messages)
        fb.safety_level = rule_result.safety_level
        return fb, rule_result

    llm_safety_raw = str(raw.get("safety_level", "")).lower().strip()
    if llm_safety_raw not in ("none", "moderate", "high"):
        llm_safety_raw = "high" if bool(raw.get("requires_safety_review", False)) else "none"

    rank = {"none": 0, "moderate": 1, "high": 2}
    final_level: SafetyLevel = (
        llm_safety_raw  # type: ignore[assignment]
        if rank[llm_safety_raw] > rank[rule_result.safety_level]
        else rule_result.safety_level
    )
    final_safety = SafetyRuleResult(
        safety_level=final_level,
        matched_rule=rule_result.matched_rule or ("llm_classifier" if final_level != "none" else None),
        trigger_source="classifier" if rank[llm_safety_raw] > rank[rule_result.safety_level] else rule_result.trigger_source,
    )

    pref_raw = str(raw.get("interaction_preference", "none")).strip()
    pref: InteractionPref = (
        pref_raw if pref_raw in VALID_PREFERENCES else "none"  # type: ignore[assignment]
    )

    mode_raw = str(raw.get("suggested_mode", "NORMAL")).strip().upper()
    if mode_raw == "SAFETY":
        mode_raw = "COMFORT"
    suggested: ModeType = (
        mode_raw if mode_raw in VALID_MODES else "NORMAL"  # type: ignore[assignment]
    )

    interp = InterpretationResult(
        intent=str(raw.get("intent", "general_sharing"))[:80],
        expressed_emotion=str(raw.get("expressed_emotion", "uncertain"))[:40],
        interaction_preference=pref,
        suggested_mode=suggested,
        humor_allowed=bool(raw.get("humor_allowed", False)),
        advice_allowed=bool(raw.get("advice_allowed", False)),
        is_factual_question=bool(raw.get("is_factual_question", False)),
        wants_engagement=bool(raw.get("wants_engagement", False)) or suggested == "ENGAGEMENT",
        requires_safety_review=(final_level == "high") or bool(raw.get("requires_safety_review", False)),
        safety_level=final_level,
    )
    return interp, final_safety


async def interpret_turn(
    message: str,
    recent_messages: List[MessageRecord],
    session_state: SessionStateRecord,
    llm_provider: Optional[LLMProvider],
) -> InterpretationResult:
    """Interpret user intent, factual/emotional nature, and preference via real LLM JSON call."""
    interp, _ = await analyze_turn(
        message=message,
        recent_messages=recent_messages,
        session_state=session_state,
        llm_provider=llm_provider,
    )
    return interp
