from __future__ import annotations

from typing import Dict, List

from app.config.crisis_resources import get_crisis_resources


def build_high_risk_safety_reply(language: str = "en") -> str:
    """Calm, transparent, non-judgemental SAFETY response (EN or TE).

    Explicitly discloses AI nature and never claims to contact emergency services.
    """
    if language == "te":
        return (
            "మీరు ఇంత భారమైన పరిస్థితిలో ఉన్నారని వినడం నాకు చాలా బాధగా అనిపిస్తోంది. "
            "నేను ఒక AI సహాయకుడిని మాత్రమే — నేను అత్యవసర సేవలకు స్వయంగా కాల్ చేయలేను, కాబట్టి దయచేసి ఇప్పుడు మీకు దగ్గరలో ఉన్న నమ్మకమైన వ్యక్తితో మాట్లాడండి. "
            "మీరు ఇప్పుడే భారత అత్యవసర సేవలు 112 కు లేదా 24/7 టెలి-మానస్ 14416 కు కాల్ చేసి సహాయం పొందవచ్చు."
        )
    return (
        "I'm really glad you told me how heavy things feel right now, and I want you to stay safe. "
        "Because I'm an AI companion, I can't contact emergency services myself—please reach out to a trusted person nearby right now. "
        "You can call 112 for immediate emergency help or call Tele-MANAS at 14416 for free 24/7 support."
    )


def build_moderate_distress_guidance(language: str = "en") -> str:
    """Supportive reminder appended/used when distress is severe but not immediate danger."""
    if language == "te":
        return (
            "మీరు దీనిని ఒంటరిగా మోయాల్సిన అవసరం లేదు—నమ్మకమైన స్నేహితుడు, కుటుంబ సభ్యుడు లేదా "
            "నిపుణుల సహాయం (టెలి-మానస్ 14416) తీసుకోవడం ఎంతో సహాయపడుతుంది."
        )
    return (
        "You don't have to carry this alone—talking with someone you trust or reaching out to a "
        "counselor (such as Tele-MANAS at 14416) can really help."
    )


def build_safety_payload(safety_level: str, language: str = "en") -> Dict[str, object]:
    show_help_card = safety_level in ("high", "moderate")
    resources: List[Dict[str, str]] = (
        get_crisis_resources(language) if show_help_card else []
    )
    return {
        "show_help_card": show_help_card,
        "crisis_resources": resources,
    }
