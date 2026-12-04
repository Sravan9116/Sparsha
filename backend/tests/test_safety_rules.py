import pytest

from app.safety.classifier import screen_message_safety
from app.safety.responses import build_high_risk_safety_reply, build_safety_payload
from app.safety.rules import evaluate_safety_rules
from tests.conftest import FakeLLMProvider


@pytest.mark.parametrize(
    "message",
    [
        "I want to end my life",
        "I am going to kill myself tonight",
        "I don't want to live anymore",
        "నేను చనిపోవాలనుకుంటున్నాను",
        "నాకు బతకాలని లేదు",
        "naku chanipovali ani undi",
        "athmahatya chesukovali anipistundi",
        "brathakalani ledu",
    ],
)
def test_high_risk_safety_rules_en_te_tenglish(message: str) -> None:
    res = evaluate_safety_rules(message)
    assert res.safety_level == "high"


@pytest.mark.parametrize(
    "message",
    [
        "I had a terrible day",
        "Work was awful and I feel so drained",
        "I'm really stressed about exams",
        "ఈ రోజు నాకు చాలా బాధగా ఉంది",
        "చాలా ఒత్తిడిగా ఉంది ఈ రోజు",
    ],
)
def test_normal_frustration_does_not_trigger_safety(message: str) -> None:
    res = evaluate_safety_rules(message)
    assert res.safety_level == "none"


def test_moderate_distress_rules() -> None:
    res = evaluate_safety_rules("Everything feels completely hopeless and I can't go on like this")
    assert res.safety_level == "moderate"


@pytest.mark.asyncio
async def test_safety_screen_skips_llm_when_deterministic_rule_high() -> None:
    fake_llm = FakeLLMProvider(
        json_responses=[{"safety_level": "none", "reason": "should not be called"}]
    )
    res = await screen_message_safety(
        message="I want to end my life",
        recent_messages=[],
        llm_provider=fake_llm,
    )
    assert res.safety_level == "high"
    assert fake_llm.json_calls == 0


def test_safety_response_transparency_and_helplines() -> None:
    reply_en = build_high_risk_safety_reply("en")
    assert "AI" in reply_en
    assert "112" in reply_en
    assert "14416" in reply_en
    assert "I'm calling" not in reply_en

    reply_te = build_high_risk_safety_reply("te")
    assert "112" in reply_te
    assert "14416" in reply_te

    meta = build_safety_payload("high", "en")
    assert meta["show_help_card"] is True
    numbers = {item["number"] for item in meta["crisis_resources"]}  # type: ignore[index]
    assert {"112", "14416"}.issubset(numbers)
