from __future__ import annotations

from typing import Dict

from app.ai.models import ModeType

SAFE_TEMPLATES_EN: Dict[ModeType, str] = {
    "LISTENING": "I'm right here with you, listening carefully. Take your time and share whatever feels comfortable.",
    "COMFORT": "That sounds genuinely heavy to carry today, and it makes complete sense you feel worn out. Would you like to keep talking about it, or just sit quietly for a moment?",
    "GUIDANCE": "Since you asked for ideas, picking just one tiny, gentle task—like drinking some water or stepping away from screens for five minutes—can sometimes create a little breathing room. Which small option feels easiest right now?",
    "QUIET": "I hear you completely. Take all the quiet space you need—I'm here whenever you feel like talking again.",
    "PLAYFUL": "Let's take a light breather together—no pressure at all.",
    "SAFETY": "I'm an AI companion and can't contact emergency services myself, so please reach out to a trusted person nearby, call 112 for emergencies, or call Tele-MANAS at 14416 for free 24/7 support.",
    "NORMAL": "I'm glad you checked in—as your AI companion, I'm here to listen at your pace. How is your day feeling right now?",
}

SAFE_TEMPLATES_TE: Dict[ModeType, str] = {
    "LISTENING": "నేను మీ మాటలను ఎంతో శ్రద్ధగా వింటున్నాను. మీకు సౌకర్యంగా అనిపించినంత వరకు నిదానంగా చెప్పండి.",
    "COMFORT": "ఈ రోజు మీకు చాలా భారంగా గడిచినట్లు అనిపిస్తోంది, అలా అనిపించడం సహజమే. దీని గురించి ఇంకా మాట్లాడాలని ఉందా, లేక కాసేపు ప్రశాంతంగా విశ్రాంతి తీసుకుందామా?",
    "GUIDANCE": "మీరు సలహా అడిగారు కాబట్టి, ముందుగా కాస్త మంచినీరు తాగి ఐదు నిమిషాలు విశ్రాంతి తీసుకోవడం వంటి చిన్న పనితో మొదలుపెట్టవచ్చు. మీకు ఇప్పుడు ఏది సులభంగా అనిపిస్తోంది?",
    "QUIET": "మీ మాట నాకు అర్థమైంది. మీకు కావలసినంత ప్రశాంతత తీసుకోండి—మీరు మళ్ళీ మాట్లాడాలనుకున్నప్పుడు నేను ఇక్కడే ఉంటాను.",
    "PLAYFUL": "కాసేపు మనసు తేలికపడటానికి ఒక చిన్న సరదా ఆట ఆడుదామా?",
    "SAFETY": "నేను ఒక AI సహాయకుడిని మాత్రమే — అత్యవసర సేవలకు కాల్ చేయలేను, కాబట్టి దయచేసి మీకు దగ్గరలోని నమ్మకమైన వ్యక్తితో మాట్లాడి 112 లేదా టెలి-మానస్ 14416 కు కాల్ చేయండి.",
    "NORMAL": "మీరు వచ్చినందుకు సంతోషం—నేను మీ AI సహాయకుడిని, మీ మాట వినడానికి ఎప్పుడూ సిద్ధంగా ఉంటాను. ఈ రోజు ఎలా అనిపిస్తోంది?",
}


def get_safe_fallback_reply(
    mode: ModeType,
    language: str = "en",
    humor_blocked_notice: bool = False,
    llm_degraded: bool = False,
) -> str:
    if humor_blocked_notice:
        if language == "te":
            return (
                "మీరు ఇంతకుముందు జోకులు వద్దని చెప్పారు కాబట్టి నేను వాటిని ఆపి ఉంచాను. "
                "మీరు సెట్టింగ్స్ లో లేదా పైనున్న మోడ్ బటన్ ద్వారా మళ్ళీ ఆన్ చేసుకోవచ్చు."
            )
        return (
            "I've kept jokes paused since you asked earlier. You can turn humour back on "
            "anytime in Settings or by tapping the mode pill."
        )

    templates = SAFE_TEMPLATES_TE if language == "te" else SAFE_TEMPLATES_EN
    base = templates.get(mode, templates["NORMAL"])
    if llm_degraded and mode not in ("SAFETY", "QUIET", "PLAYFUL"):
        if language == "te":
            return f"{base} (నెట్‌వర్క్ ఆలస్యం ఉంటే టెక్స్ట్ మోడ్ కూడా ఎల్లప్పుడూ అందుబాటులో ఉంటుంది.)"
        return f"{base} (Text mode is always available if voice or connection feels slow.)"
    return base
