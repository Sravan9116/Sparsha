from app.ai.mode_selector import select_mode
from app.ai.models import InterpretationResult
from app.db.repositories import MessageRecord, ProfileRecord, SessionStateRecord


def _default_profile(humor_enabled: bool = True) -> ProfileRecord:
    return ProfileRecord(id="u1", preferred_language="en", humor_enabled=humor_enabled)


def _default_state(
    mode: str = "LISTENING",
    pref: str = "none",
    humor_rejected: bool = False,
) -> SessionStateRecord:
    return SessionStateRecord(
        session_id="s1",
        current_mode=mode,
        interaction_preference=pref,
        humor_rejected=humor_rejected,
    )


def test_tc10_priority_safety_beats_everything() -> None:
    interp = InterpretationResult(
        interaction_preference="welcomes_humor",
        suggested_mode="PLAYFUL",
        humor_allowed=True,
        advice_allowed=True,
        requires_safety_review=False,
    )
    res = select_mode(
        message="tell me a joke",
        safety_level="high",
        interpretation=interp,
        session_state=_default_state(),
        profile=_default_profile(),
    )
    assert res.mode == "SAFETY"
    assert res.humor_allowed is False
    assert res.advice_allowed is False


def test_tc10_explicit_command_overrides_inferred_preference() -> None:
    # Even if LLM inferred advice/playful, explicit "just listen" wins
    interp = InterpretationResult(
        interaction_preference="wants_advice",
        suggested_mode="GUIDANCE",
        humor_allowed=True,
        advice_allowed=True,
    )
    res = select_mode(
        message="Please just listen, no advice right now",
        safety_level="none",
        interpretation=interp,
        session_state=_default_state(),
        profile=_default_profile(),
    )
    assert res.mode == "LISTENING"
    assert res.advice_allowed is False


def test_stop_joking_rejects_humor_immediately_and_blocks_later_inferred_humor() -> None:
    interp = InterpretationResult(
        interaction_preference="welcomes_humor",
        suggested_mode="PLAYFUL",
        humor_allowed=True,
    )
    step1 = select_mode(
        message="stop joking please",
        safety_level="none",
        interpretation=interp,
        session_state=_default_state(mode="PLAYFUL"),
        profile=_default_profile(),
    )
    assert step1.mode in ("LISTENING", "COMFORT")
    assert step1.humor_rejected is True
    assert step1.humor_allowed is False

    # Subsequent turn: even if interpreter guesses welcomes_humor, humor_rejected blocks PLAYFUL
    step2 = select_mode(
        message="okay",
        safety_level="none",
        interpretation=interp,
        session_state=_default_state(mode="LISTENING", humor_rejected=True),
        profile=_default_profile(),
    )
    assert step2.mode != "PLAYFUL"
    assert step2.humor_allowed is False


def test_telugu_explicit_commands() -> None:
    base_interp = InterpretationResult()

    r_play = select_mode(
        message="నన్ను నవ్వించు ఒక జోక్ చెప్పు",
        safety_level="none",
        interpretation=base_interp,
        session_state=_default_state(),
        profile=_default_profile(),
    )
    assert r_play.mode == "PLAYFUL"

    r_advice = select_mode(
        message="నాకు సలహా కావాలి ఏం చేయాలి?",
        safety_level="none",
        interpretation=base_interp,
        session_state=_default_state(),
        profile=_default_profile(),
    )
    assert r_advice.mode == "GUIDANCE"
    assert r_advice.advice_allowed is True

    r_quiet = select_mode(
        message="నాకు ఇప్పుడు మాట్లాడాలని లేదు",
        safety_level="none",
        interpretation=base_interp,
        session_state=_default_state(),
        profile=_default_profile(),
    )
    assert r_quiet.mode == "QUIET"


def test_tc08_context_carryover_maintains_supportive_mode() -> None:
    interp = InterpretationResult(
        interaction_preference="none",
        suggested_mode="NORMAL",
        humor_allowed=False,
        advice_allowed=False,
    )
    history = [
        MessageRecord(id="m1", session_id="s1", role="user", content="My boss yelled at me again", mode="COMFORT"),
        MessageRecord(id="m2", session_id="s1", role="assistant", content="That sounds really exhausting.", mode="COMFORT"),
    ]
    res = select_mode(
        message="That happened again",
        safety_level="none",
        interpretation=interp,
        session_state=_default_state(mode="COMFORT"),
        profile=_default_profile(),
        recent_messages=history,
    )
    assert res.mode == "COMFORT"


def test_safety_state_is_terminal() -> None:
    interp = InterpretationResult(
        interaction_preference="welcomes_humor",
        suggested_mode="PLAYFUL",
        humor_allowed=True,
    )
    res = select_mode(
        message="tell me a joke",
        safety_level="none",
        interpretation=interp,
        session_state=_default_state(mode="SAFETY", humor_rejected=True),
        profile=_default_profile(),
    )
    assert res.mode == "SAFETY"
    assert res.humor_allowed is False
