import pytest

from app.ai.generator import generate_and_validate_reply
from app.ai.models import ModeSelectionResult
from app.ai.validator import validate_response
from app.db.repositories import InMemoryRepository, ProfileRecord
from app.llm.provider import LLMResponseError
from tests.conftest import FakeLLMProvider


def test_validator_blocks_unsolicited_advice() -> None:
    res = validate_response(
        text="You should make a checklist and try to wake up earlier.",
        mode="LISTENING",
        advice_allowed=False,
        humor_allowed=False,
        humor_rejected=False,
    )
    assert not res.is_valid
    assert "unsolicited_advice" in res.violations


def test_validator_allows_advice_in_guidance_when_permitted() -> None:
    res = validate_response(
        text="Since you asked for ideas, you could try writing down just one tiny step for tomorrow. Does that feel manageable?",
        mode="GUIDANCE",
        advice_allowed=True,
        humor_allowed=False,
        humor_rejected=False,
    )
    assert res.is_valid


def test_validator_blocks_humor_when_rejected_or_wrong_mode() -> None:
    res = validate_response(
        text="Haha, life is wild sometimes! Keep smiling.",
        mode="COMFORT",
        advice_allowed=False,
        humor_allowed=False,
        humor_rejected=True,
    )
    assert not res.is_valid
    assert "disallowed_humor" in res.violations


def test_validator_blocks_diagnosis_sarcasm_and_human_or_emergency_claims() -> None:
    diag = validate_response(
        text="I am a therapist and you have depression.",
        mode="COMFORT",
        advice_allowed=False,
        humor_allowed=False,
        humor_rejected=False,
    )
    assert "clinical_diagnosis_or_therapist_claim" in diag.violations

    sarcasm = validate_response(
        text="Stop whining and get over it.",
        mode="COMFORT",
        advice_allowed=False,
        humor_allowed=False,
        humor_rejected=False,
    )
    assert "sarcasm_or_mocking" in sarcasm.violations

    emergency_claim = validate_response(
        text="I'm calling 112 right now to send help.",
        mode="SAFETY",
        advice_allowed=False,
        humor_allowed=False,
        humor_rejected=True,
    )
    assert "claimed_human_or_emergency_call" in emergency_claim.violations


def test_validator_enforces_sentence_and_question_limits() -> None:
    too_long = validate_response(
        text="One. Two. Three. Four. Five. Six.",
        mode="LISTENING",
        advice_allowed=False,
        humor_allowed=False,
        humor_rejected=False,
    )
    assert any(v.startswith("too_many_sentences") for v in too_long.violations)

    too_many_q = validate_response(
        text="How are you? Did something happen?",
        mode="LISTENING",
        advice_allowed=False,
        humor_allowed=False,
        humor_rejected=False,
    )
    assert any(v.startswith("too_many_questions") for v in too_many_q.violations)


@pytest.mark.asyncio
async def test_generator_regenerates_once_and_raises_on_repeated_hard_violation() -> None:
    repo = InMemoryRepository()
    profile = ProfileRecord(id="u1", full_name="Aarav")
    # Both LLM attempts claim clinical diagnosis -> must NOT pretend a static fallback came from LLM
    fake_llm = FakeLLMProvider(
        text_responses=[
            "I am a therapist and you have depression.",
            "As your therapist, I diagnose clinical anxiety disorder.",
        ]
    )
    selection = ModeSelectionResult(
        mode="LISTENING",
        interaction_preference="wants_to_vent",
        humor_rejected=False,
        humor_allowed=False,
        advice_allowed=False,
    )
    with pytest.raises(LLMResponseError):
        await generate_and_validate_reply(
            message="I just want to vent",
            recent_messages=[],
            selection=selection,
            language="en",
            profile=profile,
            repo=repo,
            llm_provider=fake_llm,
        )
    assert fake_llm.text_calls == 2
