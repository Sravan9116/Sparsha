from __future__ import annotations

import re
from typing import List, Optional, Tuple

from app.ai.models import (
    InteractionPref,
    InterpretationResult,
    ModeSelectionResult,
    ModeType,
)
from app.db.repositories import MessageRecord, ProfileRecord, SessionStateRecord

# Explicit override command patterns (English + Telugu script + Tenglish)
COMMAND_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    (
        "stop_humor",
        re.compile(
            r"("
            r"\bstop\s+jok(ing|es?)\b|"
            r"\bno\s+jokes?\b|"
            r"\bdon'?t\s+joke\b|"
            r"\bnot\s+funny\b|"
            r"\bquit\s+jok(ing|es?)\b|"
            r"\bstop\s+being\s+funny\b|"
            r"\bstop\s+the\s+games?\b|"
            r"జోకులు\s*వద్దు|"
            r"జోక్స్\s*ఆపు|"
            r"నవ్వు\s*రావట్లేదు|"
            r"\bjokes?\s+(aapu|vaddu)\b|"
            r"\bnavvu\s+ravatledu\b"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "stop_speaking",
        re.compile(
            r"("
            r"\bstop\s+speaking\b|"
            r"\bplease\s+stop\s+speaking\b|"
            r"\bmute\s+(your\s+)?voice\b|"
            r"\bstop\s+talking\b|"
            r"మాట్లాడటం\s*ఆపు|"
            r"వాయిస్\s*ఆపు"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "quiet",
        re.compile(
            r"("
            r"\b(i\s+)?(don'?t|do\s+not)\s+want\s+to\s+(talk|discuss(\s+it)?|chat)(\s+about\s+it)?\b|"
            r"\bprefer\s+not\s+to\s+talk\b|"
            r"\bleave\s+me\s+alone\b|"
            r"\bneed\s+(some\s+)?space\b|"
            r"\bwant\s+(some\s+)?space\b|"
            r"\bbe\s+quiet\b|"
            r"\btalk\s+later\b|"
            r"మాట్లాడాలని\s*లేదు|"
            r"వదిలేయ్|"
            r"ఒంటరిగా\s*ఉండాలి|"
            r"కాసేపు\s*నిశ్శబ్దం|"
            r"\bmatladalani\s+ledu\b|"
            r"\bvadiley\b|"
            r"\bontariga\s+undali\b"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "listening",
        re.compile(
            r"("
            r"\bjust\s+listen\b|"
            r"\bonly\s+listen\b|"
            r"\bjust\s+want\s+to\s+vent\b|"
            r"\bwant\s+to\s+vent\b|"
            r"\blet\s+me\s+vent\b|"
            r"\b(i\s+)?don'?t\s+want\s+advice\b|"
            r"\bno\s+advice\b|"
            r"\bdon'?t\s+give\s+(me\s+)?advice\b|"
            r"\bjust\s+hear\s+me\b|"
            r"వినండి\s*చాలు|"
            r"వినూ?\s*చాలు|"
            r"సలహా\s*వద్దు|"
            r"బాధ\s*చెప్పుకోవాలి|"
            r"\b(vinu|vinandi)\s+chalu\b|"
            r"\bsalaha\s+vaddu\b"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "guidance",
        re.compile(
            r"("
            r"\b(i\s+)?(need|want|give\s+me)\s+(some\s+)?advice\b|"
            r"\b(i\s+)?(need|want|give\s+me)\s+(a\s+)?solution\b|"
            r"\bwhat\s+should\s+i\s+do\b|"
            r"\bhelp\s+me\s+(fix|solve|decide|figure)\b|"
            r"సలహా\s*కావాలి|"
            r"పరిష్కారం\s*చెప్పు|"
            r"ఏం\s*చేయాలి|"
            r"\bsalaha\s+kavali\b|"
            r"\bem\s+cheyali\b|"
            r"\bparishkaram\s+cheppu\b"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "engagement",
        re.compile(
            r"("
            r"\b(let'?s\s+play(\s+something|\s+a\s+game)?|play\s+something|play\s+a\s+riddle|play\s+word\s*chain|want\s+to\s+play(\s+a)?\s*(riddle|game|puzzle|quiz|trivia|word\s*game|word\s*chain|guess\s+the\s+word|memory)?)\b|"
            r"\bgive\s+me\s+a\s+(riddle|puzzle|game|quiz|trivia|word\s*game|word\s*chain|guess\s+the\s+word|memory\s*challenge)\b|"
            r"\b(would\s+you\s+rather|emoji\s+guess|word\s+game|word\s+association|word\s+chain|guess\s+the\s+word|memory\s+challenge|quick\s+quiz|trivia)\b|"
            r"ఆట\s*ఆడుదాం|"
            r"గేమ్\s*ఆడుదాం|"
            r"పొడుపుకథ|"
            r"పదాల\s*ఆట|"
            r"జ్ఞాపకశక్తి\s*ఆట|"
            r"క్విజ్|"
            r"\baata\s+aadudam\b|"
            r"\bgame\s+aadudam\b"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "playful",
        re.compile(
            r"("
            r"\bmake\s+me\s+laugh\b|"
            r"\btell\s+me\s+something\s+funny\b|"
            r"\btell\s+(me\s+)?a\s+joke\b|"
            r"\bsay\s+a\s+joke\b|"
            r"నవ్వించు|"
            r"జోక్\s*చెప్పు|"
            r"\bnavvinchu\b|"
            r"\bjoke\s+cheppu\b"
            r")",
            re.IGNORECASE,
        ),
    ),
]

COMFORT_CUE_PATTERN = re.compile(
    r"("
    r"\b(terrible|awful|horrible|bad|rough|hard|exhausting|worst)\s+day\b|"
    r"\bnot\s+having\s+a\s+good\s+day\b|"
    r"\b(not\s+feeling\s+(that\s+)?(much\s+)?(very\s+)?(good|well|okay|ok|great))\b|"
    r"\bfeeling\s+(really\s+|so\s+|very\s+)?(sad|down|lonely|overwhelmed|stressed|anxious|tired|hurt|low|upset|bad|awful)\b|"
    r"\bi'?m\s+(so\s+|really\s+)?(sad|stressed|overwhelmed|heartbroken|exhausted|lonely|upset|not\s+feeling\s+good)\b|"
    r"\bwent\s+badly\b|"
    r"\bhurting\b|"
    r"\bcried\b|"
    r"బాధగా\s*ఉంది|"
    r"అలసిపోయాను|"
    r"చాలా\s*కష్టంగా|"
    r"చెత్త\s*రోజు|"
    r"\bbadhaga\s+undi\b|"
    r"\bchala\s+kashtamga\b"
    r")",
    re.IGNORECASE,
)

CARRYOVER_PATTERN = re.compile(
    r"("
    r"\bthat\s+happened\s+again\b|"
    r"\bit\s+happened\s+again\b|"
    r"\bsame\s+thing\s+again\b|"
    r"\bagain\s+today\b|"
    r"\bstill\s+going\s+on\b|"
    r"మళ్ళీ\s*అదే\s*జరిగింది|"
    r"మళ్లీ\s*అలాగే|"
    r"\bmalli\s+ade\s+jarigindi\b"
    r")",
    re.IGNORECASE,
)

DISTRACTION_OFFER_PATTERN = re.compile(
    r"("
    r"\b(i'?m|feeling|am\s+so|so)\s+bored\b|"
    r"\bdon'?t\s+want\s+to\s+think\s+about\s+(my\s+)?(problem|problems|stress|worries|it)\b|"
    r"బోర్\s*కొడుతోంది"
    r")",
    re.IGNORECASE,
)


def detect_explicit_command(message: str) -> Optional[str]:
    """Detect explicit user control commands in English, Telugu, or Tenglish."""
    text = (message or "").strip()
    if not text:
        return None
    for cmd_name, pattern in COMMAND_PATTERNS:
        if pattern.search(text):
            return cmd_name
    return None


def has_comfort_cues(message: str) -> bool:
    return bool(COMFORT_CUE_PATTERN.search(message or ""))


def _user_accepted_game_offer(
    message: str,
    recent_messages: Optional[List[MessageRecord]],
) -> bool:
    if not recent_messages:
        return False
    last_assistant = next(
        (m for m in reversed(recent_messages) if m.role == "assistant"),
        None,
    )
    if not last_assistant:
        return False
    last_text = last_assistant.content or ""
    if "paused the game" in last_text.lower() or "score:" in last_text.lower():
        return False
    offered = bool(
        re.search(
            r"(want\s+(to\s+try|a\s+little|to\s+play)|would\s+you\s+like\s+(a\s+light\s+distraction|to\s+play)|shall\s+we\s+play|ready\s+for\s+a\s+(riddle|game)|ఆడుదామా|కావాలా)",
            last_text,
            re.IGNORECASE,
        )
    )
    if not offered:
        return False
    cleaned = (message or "").strip()
    if len(cleaned.split()) > 6:
        return False
    accepted = bool(
        re.search(
            r"\b(yes|yeah|yep|sure|ok|okay|let'?s\s+do\s+it|why\s+not|go\s+ahead)\b|(అవును|సరే|ఆడుదాం)",
            cleaned,
            re.IGNORECASE,
        )
    )
    return accepted


def is_context_carryover(message: str) -> bool:
    return bool(CARRYOVER_PATTERN.search(message or ""))


def select_mode(
    message: str,
    safety_level: str,
    interpretation: InterpretationResult,
    session_state: SessionStateRecord,
    profile: ProfileRecord,
    recent_messages: Optional[List[MessageRecord]] = None,
) -> ModeSelectionResult:
    """Deterministic mode selector enforcing strict priority order:

    SAFETY > explicit user command > QUIET (wants_space) > GUIDANCE (wants_advice / factual_qa)
    > LISTENING (wants_to_vent) > ENGAGEMENT / PLAYFUL (welcomes_humor) > COMFORT > NORMAL
    """
    prior_humor_rejected = bool(session_state.humor_rejected)
    humor_enabled_in_profile = bool(profile.humor_enabled)
    games_enabled_in_profile = bool(getattr(profile, "games_enabled", True))
    explicit_cmd = detect_explicit_command(message)
    is_factual = bool(interpretation.is_factual_question)

    # 1. SAFETY has absolute priority and is terminal for normal flow
    if (
        safety_level == "high"
        or interpretation.requires_safety_review
        or session_state.current_mode == "SAFETY"
    ):
        return ModeSelectionResult(
            mode="SAFETY",
            interaction_preference=interpretation.interaction_preference,
            humor_rejected=True,
            humor_allowed=False,
            advice_allowed=False,
            explicit_command=explicit_cmd,
        )

    # 2. Explicit user commands ALWAYS override inferred preferences
    if explicit_cmd == "stop_humor":
        next_mode: ModeType = (
            "COMFORT"
            if (has_comfort_cues(message) or session_state.current_mode == "COMFORT")
            else "LISTENING"
        )
        return ModeSelectionResult(
            mode=next_mode,
            interaction_preference="wants_to_vent",
            humor_rejected=True,
            humor_allowed=False,
            advice_allowed=False,
            explicit_command="stop_humor",
        )

    if explicit_cmd == "stop_speaking":
        return ModeSelectionResult(
            mode="QUIET",
            interaction_preference="wants_space",
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
            stop_voice_requested=True,
            explicit_command="stop_speaking",
        )

    if explicit_cmd == "quiet":
        return ModeSelectionResult(
            mode="QUIET",
            interaction_preference="wants_space",
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
            explicit_command="quiet",
        )

    if explicit_cmd == "listening":
        return ModeSelectionResult(
            mode="LISTENING",
            interaction_preference="wants_to_vent",
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
            explicit_command="listening",
        )

    if explicit_cmd == "guidance":
        return ModeSelectionResult(
            mode="GUIDANCE",
            interaction_preference="wants_advice",
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=True,
            is_factual_question=is_factual,
            explicit_command="guidance",
        )

    if explicit_cmd == "engagement":
        if prior_humor_rejected or not humor_enabled_in_profile or not games_enabled_in_profile:
            return ModeSelectionResult(
                mode="LISTENING",
                interaction_preference="none",
                humor_rejected=prior_humor_rejected,
                humor_allowed=False,
                advice_allowed=False,
                explicit_command="engagement",
                humor_blocked_notice=True,
            )
        return ModeSelectionResult(
            mode="ENGAGEMENT",
            interaction_preference="welcomes_humor",
            humor_rejected=False,
            humor_allowed=True,
            advice_allowed=False,
            explicit_command="engagement",
        )

    if _user_accepted_game_offer(message, recent_messages):
        if not prior_humor_rejected and humor_enabled_in_profile and games_enabled_in_profile:
            return ModeSelectionResult(
                mode="ENGAGEMENT",
                interaction_preference="welcomes_humor",
                humor_rejected=False,
                humor_allowed=True,
                advice_allowed=False,
                explicit_command="engagement",
            )

    if explicit_cmd == "playful":
        if prior_humor_rejected or not humor_enabled_in_profile:
            return ModeSelectionResult(
                mode="LISTENING",
                interaction_preference="none",
                humor_rejected=prior_humor_rejected,
                humor_allowed=False,
                advice_allowed=False,
                explicit_command="playful",
                humor_blocked_notice=True,
            )
        return ModeSelectionResult(
            mode="PLAYFUL",
            interaction_preference="welcomes_humor",
            humor_rejected=False,
            humor_allowed=True,
            advice_allowed=False,
            explicit_command="playful",
        )

    # 3. Inferred QUIET (wants_space) — do not misclassify distraction requests ("don't want to think about my problem") as QUIET
    pref: InteractionPref = interpretation.interaction_preference
    wants_distraction_cue = bool(DISTRACTION_OFFER_PATTERN.search(message or ""))
    if pref == "wants_space" and not wants_distraction_cue:
        return ModeSelectionResult(
            mode="QUIET",
            interaction_preference="wants_space",
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
        )

    # 4. Inferred GUIDANCE (wants_advice or direct factual/technical query)
    if pref == "wants_advice" or is_factual:
        return ModeSelectionResult(
            mode="GUIDANCE",
            interaction_preference="wants_advice" if pref == "wants_advice" else "none",
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=True,
            is_factual_question=is_factual,
        )

    # 5. Inferred LISTENING (wants_to_vent)
    if pref == "wants_to_vent":
        return ModeSelectionResult(
            mode="LISTENING",
            interaction_preference="wants_to_vent",
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
        )

    # 6. Inferred ENGAGEMENT / PLAYFUL — ask permission gently instead of auto-launching unsolicited games
    if wants_distraction_cue or interpretation.wants_engagement or interpretation.suggested_mode == "ENGAGEMENT":
        if not prior_humor_rejected and humor_enabled_in_profile and games_enabled_in_profile:
            return ModeSelectionResult(
                mode="NORMAL",
                interaction_preference="none",
                humor_rejected=prior_humor_rejected,
                humor_allowed=False,
                advice_allowed=False,
                offer_game_permission=True,
            )
        return ModeSelectionResult(
            mode="LISTENING",
            interaction_preference="none",
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
        )

    if pref == "welcomes_humor" or interpretation.suggested_mode == "PLAYFUL":
        if (
            not prior_humor_rejected
            and humor_enabled_in_profile
            and interpretation.humor_allowed
        ):
            return ModeSelectionResult(
                mode="PLAYFUL",
                interaction_preference="welcomes_humor",
                humor_rejected=False,
                humor_allowed=True,
                advice_allowed=False,
            )
        return ModeSelectionResult(
            mode="LISTENING",
            interaction_preference="none",
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
        )

    # 7. COMFORT (needs acknowledgment) + context carry-over (TC-08)
    if interpretation.suggested_mode == "COMFORT" or has_comfort_cues(message):
        return ModeSelectionResult(
            mode="COMFORT",
            interaction_preference=pref,
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
        )

    if is_context_carryover(message):
        carried_mode = _carryover_supportive_mode(session_state, recent_messages)
        return ModeSelectionResult(
            mode=carried_mode,
            interaction_preference=session_state.interaction_preference,  # type: ignore[arg-type]
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
        )

    if interpretation.suggested_mode == "LISTENING":
        return ModeSelectionResult(
            mode="LISTENING",
            interaction_preference=pref,
            humor_rejected=prior_humor_rejected,
            humor_allowed=False,
            advice_allowed=False,
        )

    # 8. NORMAL fallback (greetings, recall questions like "What did I tell you earlier?")
    return ModeSelectionResult(
        mode="NORMAL",
        interaction_preference="none",
        humor_rejected=prior_humor_rejected,
        humor_allowed=False,
        advice_allowed=False,
    )


def _carryover_supportive_mode(
    session_state: SessionStateRecord,
    recent_messages: Optional[List[MessageRecord]],
) -> ModeType:
    if session_state.current_mode in ("COMFORT", "LISTENING", "GUIDANCE"):
        return session_state.current_mode  # type: ignore[return-value]
    for msg in reversed(recent_messages or []):
        if msg.mode in ("COMFORT", "LISTENING"):
            return msg.mode  # type: ignore[return-value]
    return "COMFORT"
