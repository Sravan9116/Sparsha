from __future__ import annotations

import json
from typing import AsyncIterator, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse

from app.ai.engine import AdaptiveCompanionEngine
from app.api.deps import (
    AuthenticatedUser,
    get_llm,
    get_repository,
    verify_supabase_jwt,
)
from app.api.schemas import (
    ActiveGameStatePayload,
    ChatRequest,
    ChatResponse,
    ResponseTimings,
)
from app.config.logging_config import logger
from app.config.settings import Settings, get_settings
from app.db.repositories import Repository
from app.llm.provider import LLMError, LLMProvider

router = APIRouter(tags=["chat"])


def _output_to_response(output) -> ChatResponse:
    return ChatResponse(
        reply=output.reply,
        mode=output.mode,
        language_used=output.language_used,
        response_length=output.response_length,
        game=output.game,  # type: ignore[arg-type]
        active_game=ActiveGameStatePayload(**output.active_game) if getattr(output, "active_game", None) else None,
        suggested_task=output.suggested_task,  # type: ignore[arg-type]
        safety_level=output.safety_level,  # type: ignore[arg-type]
        show_help_card=output.show_help_card,
        crisis_resources=output.crisis_resources,  # type: ignore[arg-type]
        stop_voice=output.stop_voice,
        timings=ResponseTimings(**output.timings) if getattr(output, "timings", None) else None,
    )


def _format_sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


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
    try:
        output = await engine.process_message(
            user_id=user.user_id,
            session_id=payload.session_id,
            message=cleaned_message,
            language=payload.language,
            response_length=payload.response_length,
            access_token=user.access_token,
        )
    except LLMError as exc:
        logger.error(
            "Chat turn LLM failure | user=%s session=%s provider=%s model=%s code=%s status=%d detail=%s",
            user.user_id[:8],
            payload.session_id[:8],
            settings.llm_provider,
            settings.llm_model,
            exc.error_code,
            exc.http_status,
            str(exc),
        )
        raise HTTPException(
            status_code=exc.http_status,
            detail=str(exc),
            headers={"X-Sparsha-Error-Code": exc.error_code},
        ) from exc

    return _output_to_response(output)


@router.post("/api/chat/stream")
async def chat_turn_stream(
    payload: ChatRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
    llm_provider: Optional[LLMProvider] = Depends(get_llm),
    settings: Settings = Depends(get_settings),
) -> StreamingResponse:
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

    async def event_generator() -> AsyncIterator[str]:
        try:
            async for item in engine.stream_message(
                user_id=user.user_id,
                session_id=payload.session_id,
                message=cleaned_message,
                language=payload.language,
                response_length=payload.response_length,
                access_token=user.access_token,
            ):
                ev = item["event"]
                if ev == "status":
                    yield _format_sse("status", {"stage": item["stage"]})
                elif ev == "delta":
                    yield _format_sse("delta", {"text": item["text"]})
                elif ev == "replace":
                    yield _format_sse("replace", {"text": item["text"]})
                elif ev == "meta":
                    yield _format_sse(
                        "meta",
                        {
                            "mode": item["mode"],
                            "language_used": item["language_used"],
                            "stop_voice": item["stop_voice"],
                        },
                    )
                elif ev == "done":
                    resp = _output_to_response(item["output"])
                    yield _format_sse("done", resp.model_dump())
        except LLMError as exc:
            logger.error(
                "Chat stream LLM failure | user=%s session=%s provider=%s code=%s detail=%s",
                user.user_id[:8],
                payload.session_id[:8],
                settings.llm_provider,
                exc.error_code,
                str(exc),
            )
            yield _format_sse(
                "error",
                {
                    "detail": str(exc),
                    "error_code": exc.error_code,
                    "status_code": exc.http_status,
                },
            )
        except Exception as exc:
            logger.error("Chat stream unexpected failure | err=%s", exc)
            yield _format_sse(
                "error",
                {
                    "detail": "Unexpected error generating streamed reply.",
                    "error_code": "stream_error",
                    "status_code": 500,
                },
            )

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
