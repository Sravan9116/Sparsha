from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from app.ai.engine import AdaptiveCompanionEngine
from app.api.deps import (
    AuthenticatedUser,
    get_llm,
    get_repository,
    verify_supabase_jwt,
)
from app.api.schemas import ChatRequest, ChatResponse
from app.config.settings import Settings, get_settings
from app.db.repositories import Repository
from app.llm.provider import LLMProvider

router = APIRouter(tags=["chat"])


@router.post("/api/chat", response_model=ChatResponse)
async def chat_turn(
    payload: ChatRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
    llm_provider: Optional[LLMProvider] = Depends(get_llm),
    settings: Settings = Depends(get_settings),
) -> ChatResponse:
    session = await repo.get_session(
        session_id=payload.session_id,
        user_id=user.user_id,
        access_token=user.access_token,
    )
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found.",
        )

    cleaned_message = payload.message.strip()
    if not cleaned_message:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Message cannot be empty.",
        )

    engine = AdaptiveCompanionEngine(
        repo=repo,
        llm_provider=llm_provider,
        settings=settings,
    )
    output = await engine.process_message(
        user_id=user.user_id,
        session_id=payload.session_id,
        message=cleaned_message,
        language=payload.language,
        access_token=user.access_token,
    )

    return ChatResponse(
        reply=output.reply,
        mode=output.mode,
        game=output.game,  # type: ignore[arg-type]
        safety_level=output.safety_level,  # type: ignore[arg-type]
        show_help_card=output.show_help_card,
        crisis_resources=output.crisis_resources,  # type: ignore[arg-type]
    )
