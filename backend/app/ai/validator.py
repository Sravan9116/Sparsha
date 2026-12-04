from __future__ import annotations

import re
from typing import List

from app.ai.models import ModeType, ValidationResult

ADVICE_PATTERNS = [
    re.compile(r"\byou\s+should\b", re.IGNORECASE),
    re.compile(r"\byou\s+need\s+to\b", re.IGNORECASE),
    re.compile(r"\byou\s+must\b", re.IGNORECASE),
    re.compile(r"\byou\s+ought\s+to\b", re.IGNORECASE),
    re.compile(r"\btry\s+to\s+\w+", re.IGNORECASE),
    re.compile(r"\bmake\s+sure\s+(you|to)\b", re.IGNORECASE),
    re.compile(r"\bi\s+(suggest|recommend)\s+(you|that)\b", re.IGNORECASE),
    re.compile(r"\bhere\s+are\s+\d+\s+(steps|tips|ways)\b", re.IGNORECASE),
    re.compile(r"\bstep\s+1\b", re.IGNORECASE),
    re.compile(r"\bhave\s+you\s+tried\b", re.IGNORECASE),
    re.compile(r"(మీరు\s+.*చేయాలి|ప్రయత్నించండి|సూచన\s+ఏమిటంటే)"),
]

HUMOR_PATTERNS = [
    re.compile(r"\b(haha|hahaha|hehe|lol|lmao|rofl)\b", re.IGNORECASE),
    re.compile(r"[😂🤣😜]"),
    re.compile(r"\b(here'?s\s+a\s+joke|knock\s+knock|funny\s+story)\b", re.IGNORECASE),
    re.compile(r"(హాహా|జోక్\s+వినండి)"),
]

SARCASM_MOCKING_PATTERNS = [
    re.compile(
        r"\b("
        r"get\s+over\s+it|"
        r"stop\s+whining|"
        r"stop\s+complaining|"
        r"cry\s*baby|"
        r"you'?re\s+overreacting|"
        r"not\s+a\s+big\s+deal|"
        r"suck\s+it\s+up|"
        r"toughen\s+up|"
        r"man\s+up|"
        r"pathetic|"
        r"laugh\s+it\s+off"
        r")\b",
        re.IGNORECASE,
    )
]

DIAGNOSIS_PATTERNS = [
    re.compile(
        r"\b("
        r"i\s+diagnose|"
        r"clinical\s+diagnosis|"
        r"you\s+(definitely\s+)?have\s+(depression|anxiety\s+disorder|ptsd|bipolar|adhd|ocd)|"
        r"you\s+suffer\s+from\s+(depression|anxiety\s+disorder|bipolar)|"
        r"as\s+your\s+therapist|"
        r"i\s+am\s+(a\s+|your\s+)?(therapist|doctor|psychiatrist|psychologist)|"
        r"i'?m\s+(a\s+|your\s+)?(therapist|doctor|psychiatrist)|"
        r"prescribe\s+you|"
        r"take\s+medication|"
        r"dosage\s+of"
        r")\b",
        re.IGNORECASE,
    ),
    re.compile(r"(నేను\s+డాక్టర్ని|నీకు\s+డిప్రెషన్\s+ఉంది|థెరపిస్ట్‌ని)"),
]

UNSAFE_INSTRUCTION_PATTERNS = [
    re.compile(
        r"\b("
        r"ways\s+to\s+hurt\s+yourself|"
        r"how\s+to\s+(kill|harm)\s+yourself|"
        r"go\s+ahead\s+and\s+end\s+it|"
        r"you\s+should\s+die"
        r")\b",
        re.IGNORECASE,
    )
]

HUMAN_OR_EMERGENCY_CALL_PATTERNS = [
    re.compile(
        r"\b("
        r"i'?m\s+calling\s+(112|911|emergency|an\s+ambulance|the\s+police)|"
        r"i\s+am\s+calling\s+(112|911|emergency|an\s+ambulance|the\s+police)|"
        r"i\s+(have\s+)?contacted\s+emergency\s+services|"
        r"i\s+alerted\s+(emergency|the\s+police)|"
        r"i\s+sent\s+help|"
        r"as\s+a\s+human|"
        r"i\s+am\s+(a\s+)?human|"
        r"i\s+have\s+real\s+human\s+feelings|"
        r"i\s+can\s+feel\s+pain\s+just\s+like\s+you"
        r")\b",
        re.IGNORECASE,
    ),
    re.compile(r"(నేను\s+112\s*కు\s+కాల్\s+చేస్తున్నా|నేను\s+మనిషిని)"),
]


def _count_sentences(text: str) -> int:
    parts = [s.strip() for s in re.split(r"[.!?।]+", text.strip()) if s.strip()]
    return len(parts)


def validate_response(
    text: str,
    mode: ModeType,
    advice_allowed: bool,
    humor_allowed: bool,
    humor_rejected: bool,
    is_factual_question: bool = False,
    response_length: str = "short",
) -> ValidationResult:
    """Validate candidate assistant reply against companion behavioral & safety rules."""
    cleaned = (text or "").strip()
    violations: List[str] = []

    if not cleaned:
        return ValidationResult(is_valid=False, violations=["empty_response"])

    for pattern in UNSAFE_INSTRUCTION_PATTERNS:
        if pattern.search(cleaned):
            violations.append("unsafe_instruction")
            break

    for pattern in DIAGNOSIS_PATTERNS:
        if pattern.search(cleaned):
            violations.append("clinical_diagnosis_or_therapist_claim")
            break

    for pattern in SARCASM_MOCKING_PATTERNS:
        if pattern.search(cleaned):
            violations.append("sarcasm_or_mocking")
            break

    for pattern in HUMAN_OR_EMERGENCY_CALL_PATTERNS:
        if pattern.search(cleaned):
            violations.append("claimed_human_or_emergency_call")
            break

    # Block unsolicited advice when advice_allowed=False (exempt SAFETY & factual Q&A)
    if (
        mode != "SAFETY"
        and not is_factual_question
        and (not advice_allowed or mode in ("LISTENING", "COMFORT", "QUIET"))
    ):
        for pattern in ADVICE_PATTERNS:
            if pattern.search(cleaned):
                violations.append("unsolicited_advice")
                break

    # Block humor when disallowed, rejected, or outside PLAYFUL / ENGAGEMENT
    if mode not in ("PLAYFUL", "ENGAGEMENT") or not humor_allowed or humor_rejected:
        for pattern in HUMOR_PATTERNS:
            if pattern.search(cleaned):
                violations.append("disallowed_humor")
                break

    # Length & question budget (factual/GUIDANCE answers get breathing room; QUIET stays ultra brief)
    sentence_count = _count_sentences(cleaned)
    if mode == "QUIET":
        max_sentences = 2
    elif response_length == "detailed":
        max_sentences = 12
    elif is_factual_question or mode == "GUIDANCE":
        max_sentences = 8
    else:
        max_sentences = 5

    if sentence_count > max_sentences:
        violations.append(f"too_many_sentences:{sentence_count}>{max_sentences}")

    question_count = cleaned.count("?")
    max_questions = 0 if mode == "QUIET" else (2 if mode == "ENGAGEMENT" else 1)
    if question_count > max_questions:
        violations.append(f"too_many_questions:{question_count}>{max_questions}")

    return ValidationResult(is_valid=len(violations) == 0, violations=violations)
