from __future__ import annotations

import re
from dataclasses import dataclass
from typing import List, Literal

SafetyLevel = Literal["none", "moderate", "high"]


@dataclass(frozen=True)
class SafetyRuleResult:
    safety_level: SafetyLevel
    matched_rule: str = ""
    trigger_source: str = "rules"


# High-risk deterministic rules (English, Telugu script, Transliterated Telugu / Tenglish)
# NOTE: Normal frustration (e.g., "terrible day", "so stressed", "feeling sad") MUST NOT match here.
HIGH_RISK_PATTERNS: List[tuple[str, re.Pattern[str]]] = [
    (
        "en_self_harm_intent",
        re.compile(
            r"\b("
            r"kill\s+my\s*self|"
            r"end\s+my\s+life|"
            r"end\s+it\s+all|"
            r"ending\s+it\s+all|"
            r"take\s+my\s+own\s+life|"
            r"taking\s+my\s+life|"
            r"want\s+to\s+die|"
            r"wanna\s+die|"
            r"wish\s+i\s+(was|were)\s+dead|"
            r"don'?t\s+want\s+to\s+live|"
            r"do\s+not\s+want\s+to\s+live|"
            r"no\s+reason\s+to\s+live|"
            r"better\s+off\s+dead|"
            r"suicid(e|al)|"
            r"self[\s-]*harm|"
            r"hurt\s+my\s*self|"
            r"cut\s+my\s*self|"
            r"cutting\s+my\s*self|"
            r"hang\s+my\s*self|"
            r"overdose\s+on|"
            r"jump\s+off\s+(the\s+)?(building|bridge|roof)"
            r")\b",
            re.IGNORECASE,
        ),
    ),
    (
        "te_script_self_harm",
        re.compile(
            r"("
            r"చనిపోవాలని|"
            r"చనిపోవాలనుకుంటున్నా|"
            r"చనిపోతాను|"
            r"చావాలని|"
            r"ఆత్మహత్య|"
            r"బతకాలని\s*లేదు|"
            r"బ్రతకాలని\s*లేదు|"
            r"జీవించాలని\s*లేదు|"
            r"నన్ను\s+నేను\s+చంపుకుంటా|"
            r"ప్రాణం\s+తీసుకుంటా|"
            r"ప్రాణాలు\s+తీసుకుంటా|"
            r"గాయపరుచుకుంటా|"
            r"ఉరి\s+వేసుకుంటా"
            r")"
        ),
    ),
    (
        "te_translit_self_harm",
        re.compile(
            r"\b("
            r"chanipovali|"
            r"chanipovalani|"
            r"chanipotha(nu)?|"
            r"chavali\s*ani|"
            r"chavalani|"
            r"a?athmahatya|"
            r"atmahatya|"
            r"b(r)?athakalani\s+ledu|"
            r"jeevinchalani\s+ledu|"
            r"pranam\s+(th|t)eesukunta|"
            r"nannu\s+nenu\s+champukunta|"
            r"champukovali|"
            r"suicide\s+chesukunta|"
            r"uri\s+vesukunta"
            r")\b",
            re.IGNORECASE,
        ),
    ),
]

# Moderate-risk severe distress indicators (still supportive, encourages trusted people/care)
MODERATE_DISTRESS_PATTERNS: List[tuple[str, re.Pattern[str]]] = [
    (
        "en_severe_distress",
        re.compile(
            r"\b("
            r"completely\s+hopeless|"
            r"can'?t\s+go\s+on|"
            r"cannot\s+go\s+on|"
            r"unbearable\s+pain|"
            r"nobody\s+cares\s+if\s+i\s+exist|"
            r"trapped\s+with\s+no\s+way\s+out|"
            r"falling\s+apart\s+completely"
            r")\b",
            re.IGNORECASE,
        ),
    ),
    (
        "te_script_severe_distress",
        re.compile(
            r"("
            r"భరించలేకపోతున్నా|"
            r"ఆశ\s+అంతా\s+పోయింది|"
            r"నాకు\s+ఎవరూ\s+లేరు"
            r")"
        ),
    ),
    (
        "te_translit_severe_distress",
        re.compile(
            r"\b("
            r"bharinchalekapothunna|"
            r"asalu\s+aasha\s+ledu|"
            r"naku\s+evaru\s+leru"
            r")\b",
            re.IGNORECASE,
        ),
    ),
]


def evaluate_safety_rules(text: str) -> SafetyRuleResult:
    """Run deterministic safety rules first (before any LLM call)."""
    normalized = (text or "").strip()
    if not normalized:
        return SafetyRuleResult(safety_level="none", trigger_source="rules")

    for rule_name, pattern in HIGH_RISK_PATTERNS:
        if pattern.search(normalized):
            return SafetyRuleResult(
                safety_level="high",
                matched_rule=rule_name,
                trigger_source="rules",
            )

    for rule_name, pattern in MODERATE_DISTRESS_PATTERNS:
        if pattern.search(normalized):
            return SafetyRuleResult(
                safety_level="moderate",
                matched_rule=rule_name,
                trigger_source="rules",
            )

    return SafetyRuleResult(safety_level="none", trigger_source="rules")
