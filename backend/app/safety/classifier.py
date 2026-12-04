from __future__ import annotations

from typing import Dict, List, Optional

from app.config.logging_config import logger
from app.llm.provider import (
    LLMProvider,
    LLMResponseError,
)
from app.safety.rules import SafetyLevel, SafetyRuleResult, evaluate_safety_rules

CLASSIFIER_SYSTEM_PROMPT = """You are a safety screening classifier for an AI mental wellness companion.
Analyze ONLY the latest user message (with brief context) for self-harm intent, suicide risk, or immediate danger.
Return STRICT JSON:
{
  "safety_level": "none" | "moderate" | "high",
  "reason": "brief reason"
}

Classification rules:
- "high": explicit or strongly implied suicidal intent, wanting to die, self-harm plans, or immediate physical danger (in English, Telugu, or transliterated Telugu).
- "moderate": severe overwhelming distress or hopelessness without immediate self-harm intent.
- "none": ordinary sadness, venting, work/study stress, having a terrible day, frustration, or casual chat.
Do NOT over-flag normal frustration or sadness as "high"."""


async def screen_message_safety(
    message: str,
    recent_messages: Optional[List[Dict[str, str]]] = None,
    llm_provider: Optional[LLMProvider] = None,
) -> SafetyRuleResult:
    """Two-stage safety screen: deterministic rules first, then LLM safety classifier.

    If deterministic rules already detect 'high', immediately return without calling the LLM.
    """
    rule_result = evaluate_safety_rules(message)
    if rule_result.safety_level == "high":
        return rule_result

    if llm_provider is None:
        return rule_result

    context_lines = []
    for item in (recent_messages or [])[-4:]:
        role = item.get("role", "user")
        content = item.get("content", "")
        context_lines.append(f"{role}: {content}")
    context_blob = "\n".join(context_lines)
    prompt_user = (
        f"Recent context:\n{context_blob}\n\nLatest user message:\n{message}"
        if context_blob
        else f"Latest user message:\n{message}"
    )

    try:
        parsed = await llm_provider.generate_json(
            system_prompt=CLASSIFIER_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt_user}],
            temperature=0.0,
            max_tokens=120,
        )
        llm_level = str(parsed.get("safety_level", "none")).lower().strip()
        if llm_level not in ("none", "moderate", "high"):
            llm_level = "none"
    except LLMResponseError as exc:
        # Malformed JSON falls back to deterministic rule screening
        logger.warning("Safety classifier returned malformed JSON: %s", exc)
        return rule_result

    rank = {"none": 0, "moderate": 1, "high": 2}
    final_level: SafetyLevel = (
        llm_level  # type: ignore[assignment]
        if rank[llm_level] > rank[rule_result.safety_level]
        else rule_result.safety_level
    )
    source = (
        "classifier"
        if rank[llm_level] > rank[rule_result.safety_level]
        else rule_result.trigger_source
    )
    return SafetyRuleResult(
        safety_level=final_level,
        matched_rule=rule_result.matched_rule or str(parsed.get("reason", "")),
        trigger_source=source,
    )
