from __future__ import annotations

from typing import Dict, List, Optional, Tuple

from app.ai.fallbacks import get_safe_fallback_reply
from app.ai.models import ModeSelectionResult, ModeType
from app.ai.prompts import get_mode_system_prompt
from app.ai.validator import validate_response
from app.db.repositories import GameRecord, MessageRecord, Repository
from app.games.library import game_to_dict, get_random_approved_game
from app.llm.provider import LLMError, LLMProvider


def _format_playful_reply(game: GameRecord, language: str) -> str:
    content = game.content
    if game.game_type == "joke":
        setup = str(content.get("setup", "")).strip()
        punchline = str(content.get("punchline", "")).strip()
        if language == "te":
            return f"ఒక చిన్న జోక్: {setup} {punchline} — మరొకటి కావాలా, లేక మనం మాట్లాడుతున్న విషయానికి వెళ్దామా?"
        return f"Here's a light one: {setup} {punchline} Want another, or shall we return to what was on your mind?"

    if language == "te":
        return "మనసు కాస్త తేలికపడటానికి ఈ చిన్న ఆట ఆడి చూద్దామా?"
    return "Here's a quick, light breather we can try—tap an option whenever you're ready!"


async def generate_and_validate_reply(
    message: str,
    recent_messages: List[MessageRecord],
    selection: ModeSelectionResult,
    language: str,
    repo: Repository,
    llm_provider: Optional[LLMProvider],
    access_token: Optional[str] = None,
    fixed_style: bool = False,
) -> Tuple[str, Optional[Dict[str, object]]]:
    """Generate response for selected mode (or Prototype A fixed style) + validate with 1x regeneration."""
    mode: ModeType = selection.mode

    if selection.humor_blocked_notice:
        return (
            get_safe_fallback_reply(
                mode=mode,
                language=language,
                humor_blocked_notice=True,
            ),
            None,
        )

    # PLAYFUL mode: NEVER let the LLM invent games/jokes—always pull from curated library
    if mode == "PLAYFUL" and not fixed_style:
        game = await get_random_approved_game(
            repo=repo,
            language=language,
            access_token=access_token,
        )
        if game is not None:
            reply_text = _format_playful_reply(game, language)
            return reply_text, game_to_dict(game)
        return get_safe_fallback_reply("PLAYFUL", language=language), None

    # Prototype A comparison mode (FIXED_STYLE=true) vs Adaptive mode prompt
    prompt_key = "PROTOTYPE_A_FIXED" if fixed_style else mode
    system_prompt = get_mode_system_prompt(prompt_key, language=language)

    llm_messages: List[Dict[str, str]] = [
        {"role": m.role, "content": m.content}
        for m in recent_messages[-8:]
        if m.role in ("user", "assistant")
    ]
    llm_messages.append({"role": "user", "content": message})

    if llm_provider is None:
        return (
            get_safe_fallback_reply(
                mode=mode,
                language=language,
                llm_degraded=True,
            ),
            None,
        )

    # Attempt 1
    try:
        candidate = await llm_provider.generate_text(
            system_prompt=system_prompt,
            messages=llm_messages,
            temperature=0.6,
            max_tokens=220,
        )
    except LLMError:
        return (
            get_safe_fallback_reply(
                mode=mode,
                language=language,
                llm_degraded=True,
            ),
            None,
        )

    if fixed_style:
        # Still prevent unsafe/diagnostic/emergency-call hallucinations even in Prototype A
        val = validate_response(
            candidate,
            mode="GUIDANCE",
            advice_allowed=True,
            humor_allowed=False,
            humor_rejected=True,
        )
        if val.is_valid:
            return candidate, None
        return get_safe_fallback_reply("NORMAL", language=language), None

    validation = validate_response(
        text=candidate,
        mode=mode,
        advice_allowed=selection.advice_allowed,
        humor_allowed=selection.humor_allowed,
        humor_rejected=selection.humor_rejected,
    )
    if validation.is_valid:
        return candidate, None

    # Attempt 2: regenerate ONCE with explicit violation feedback
    retry_prompt = (
        f"{system_prompt}\n\n"
        f"CRITICAL CORRECTION: Your previous draft violated these rules: "
        f"{', '.join(validation.violations)}. Rewrite strictly following all rules."
    )
    try:
        retry_candidate = await llm_provider.generate_text(
            system_prompt=retry_prompt,
            messages=llm_messages,
            temperature=0.35,
            max_tokens=200,
        )
    except LLMError:
        return get_safe_fallback_reply(mode=mode, language=language, llm_degraded=True), None

    retry_validation = validate_response(
        text=retry_candidate,
        mode=mode,
        advice_allowed=selection.advice_allowed,
        humor_allowed=selection.humor_allowed,
        humor_rejected=selection.humor_rejected,
    )
    if retry_validation.is_valid:
        return retry_candidate, None

    return get_safe_fallback_reply(mode=mode, language=language), None
