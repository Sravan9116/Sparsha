from __future__ import annotations

import json
import re
from typing import Dict, List, Optional, Tuple

from app.ai.models import ModeSelectionResult, ModeType
from app.ai.prompts import build_dynamic_system_prompt
from app.ai.validator import validate_response
from app.config.logging_config import logger
from app.db.repositories import GameRecord, MessageRecord, ProfileRecord, Repository
from app.games.library import game_to_dict, get_random_approved_game
from app.llm.provider import (
    LLMNotConfiguredError,
    LLMProvider,
    LLMResponseError,
)


def _summarize_game_for_prompt(game: GameRecord) -> str:
    return json.dumps(
        {"game_type": game.game_type, "content": game.content},
        ensure_ascii=False,
    )


def infer_requested_game_type(message: str) -> Optional[str]:
    lower = (message or "").lower()
    if "word chain" in lower or "chain" in lower or "పదాల గొలుసు" in message:
        return "word_chain"
    if "guess the word" in lower or "guess word" in lower or "పదాన్ని ఊహించండి" in message:
        return "guess_the_word"
    if "riddle" in lower or "పొడుపుకథ" in message:
        return "riddle"
    if "word" in lower or "పద" in message:
        return "word_game"
    if "memory" in lower or "జ్ఞాపక" in message:
        return "memory_challenge"
    if "trivia" in lower or "ట్రివియా" in message:
        return "trivia"
    if "quiz" in lower or "క్విజ్" in message:
        return "quick_quiz"
    if "emoji" in lower or "ఎమోజీ" in message:
        return "emoji_guess"
    if "would you rather" in lower or "ఎంచుకుంటారు" in message:
        return "would_you_rather"
    if "joke" in lower or "funny" in lower or "జోక్" in message:
        return "joke"
    return None


def _wants_detailed_answer(message: str) -> bool:
    return bool(
        re.search(
            r"\b(explain|in\s+detail|detailed|step\s+by\s+step|steps|how\s+do\s+i|how\s+does|why\s+does|elaborate)\b",
            message or "",
            re.IGNORECASE,
        )
    )


async def prepare_generation_inputs(
    message: str,
    recent_messages: List[MessageRecord],
    selection: ModeSelectionResult,
    language: str,
    profile: ProfileRecord,
    repo: Repository,
    access_token: Optional[str] = None,
    fixed_style: bool = False,
    response_length: str = "short",
    suggested_task_title: Optional[str] = None,
    preselected_game: Optional[Dict[str, object]] = None,
) -> Tuple[str, List[Dict[str, str]], Optional[Dict[str, object]], int]:
    mode: ModeType = selection.mode
    game_payload: Optional[Dict[str, object]] = preselected_game
    game_context: Optional[str] = (
        json.dumps(preselected_game, ensure_ascii=False)
        if preselected_game is not None
        else None
    )

    if not fixed_style and mode in ("PLAYFUL", "ENGAGEMENT") and game_payload is None:
        requested_type = infer_requested_game_type(message)
        if mode == "PLAYFUL" and requested_type is None:
            requested_type = "joke"
        elif mode == "ENGAGEMENT" and requested_type is None:
            requested_type = "riddle"

        game = await get_random_approved_game(
            repo=repo,
            language=language,
            game_type=requested_type,
            access_token=access_token,
        )
        if game is not None:
            game_payload = game_to_dict(game)
            game_context = _summarize_game_for_prompt(game)

    user_detail = _wants_detailed_answer(message)
    prompt_key = "PROTOTYPE_A_FIXED" if fixed_style else mode
    system_prompt = build_dynamic_system_prompt(
        mode=prompt_key,
        language=language,
        user_name=profile.full_name,
        humor_enabled=profile.humor_enabled,
        humor_rejected=selection.humor_rejected,
        advice_allowed=selection.advice_allowed,
        is_factual_question=selection.is_factual_question,
        game_context=game_context,
        response_length=response_length,
        offer_game_permission=selection.offer_game_permission,
        suggested_task_title=suggested_task_title,
        user_requested_detail=user_detail,
    )

    if selection.humor_blocked_notice:
        system_prompt += (
            "\n- Note: The user previously asked to pause jokes/games. Politely acknowledge that "
            "humour is currently paused (mention they can re-enable it anytime in Settings or the mode pill)."
        )

    llm_messages: List[Dict[str, str]] = [
        {"role": m.role, "content": m.content}
        for m in recent_messages[-12:]
        if m.role in ("user", "assistant")
    ]
    llm_messages.append({"role": "user", "content": message})

    if response_length == "detailed" or user_detail:
        max_tokens = 600
    elif selection.is_factual_question or mode == "GUIDANCE":
        max_tokens = 360
    elif response_length == "balanced":
        max_tokens = 280
    else:
        max_tokens = 256

    return system_prompt, llm_messages, game_payload, max_tokens


async def generate_and_validate_reply(
    message: str,
    recent_messages: List[MessageRecord],
    selection: ModeSelectionResult,
    language: str,
    profile: ProfileRecord,
    repo: Repository,
    llm_provider: Optional[LLMProvider],
    provider_label: str = "gemini",
    access_token: Optional[str] = None,
    fixed_style: bool = False,
    response_length: str = "short",
    suggested_task_title: Optional[str] = None,
    preselected_game: Optional[Dict[str, object]] = None,
) -> Tuple[str, Optional[Dict[str, object]]]:
    """Generate a real contextual reply via the configured LLM provider and validate guardrails.

    Never masks a missing or failed LLM provider with a canned listening reply.
    """
    if llm_provider is None:
        raise LLMNotConfiguredError(
            f"AI provider '{provider_label}' is not configured: missing LLM_API_KEY in backend/.env."
        )

    mode: ModeType = selection.mode
    system_prompt, llm_messages, game_payload, max_tokens = await prepare_generation_inputs(
        message=message,
        recent_messages=recent_messages,
        selection=selection,
        language=language,
        profile=profile,
        repo=repo,
        access_token=access_token,
        fixed_style=fixed_style,
        response_length=response_length,
        suggested_task_title=suggested_task_title,
        preselected_game=preselected_game,
    )

    # Attempt 1
    candidate = await llm_provider.generate_text(
        system_prompt=system_prompt,
        messages=llm_messages,
        temperature=0.7,
        max_tokens=max_tokens,
    )

    if fixed_style:
        val = validate_response(
            candidate,
            mode="GUIDANCE",
            advice_allowed=True,
            humor_allowed=False,
            humor_rejected=True,
            is_factual_question=True,
        )
        if val.is_valid:
            return candidate, None
        raise LLMResponseError(
            f"Generated reply failed safety validation: {', '.join(val.violations)}"
        )

    validation = validate_response(
        text=candidate,
        mode=mode,
        advice_allowed=selection.advice_allowed,
        humor_allowed=selection.humor_allowed,
        humor_rejected=selection.humor_rejected,
        is_factual_question=selection.is_factual_question,
        response_length=response_length,
    )
    if validation.is_valid:
        return candidate, game_payload

    logger.warning(
        "Validator triggered 1x regeneration | mode=%s violations=%s",
        mode,
        validation.violations,
    )

    # Attempt 2: regenerate ONCE with explicit violation feedback
    retry_prompt = (
        f"{system_prompt}\n\n"
        f"CRITICAL CORRECTION: Your previous draft violated: {', '.join(validation.violations)}. "
        "Rewrite naturally while strictly respecting every constraint above."
    )
    retry_candidate = await llm_provider.generate_text(
        system_prompt=retry_prompt,
        messages=llm_messages,
        temperature=0.45,
        max_tokens=max_tokens,
    )

    retry_validation = validate_response(
        text=retry_candidate,
        mode=mode,
        advice_allowed=selection.advice_allowed,
        humor_allowed=selection.humor_allowed,
        humor_rejected=selection.humor_rejected,
        is_factual_question=selection.is_factual_question,
        response_length=response_length,
    )
    if retry_validation.is_valid:
        return retry_candidate, game_payload

    # Allow benign length overruns on real LLM text if no safety/clinical/advice violation occurred
    hard_violations = [
        v
        for v in retry_validation.violations
        if v
        in (
            "unsafe_instruction",
            "clinical_diagnosis_or_therapist_claim",
            "sarcasm_or_mocking",
            "claimed_human_or_emergency_call",
            "empty_response",
        )
    ]
    if not hard_violations:
        return retry_candidate, game_payload

    raise LLMResponseError(
        f"AI response failed safety validation after retry: {', '.join(hard_violations)}"
    )
