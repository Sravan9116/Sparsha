from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    routes_chat,
    routes_games,
    routes_health,
    routes_session,
    routes_tasks,
    routes_tts,
    routes_user,
)
from app.config.logging_config import logger
from app.config.settings import get_settings


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if settings.llm_configured:
        logger.info(
            "Sparsha startup config OK | llm_provider=%s llm_model=%s tts_provider=%s supabase_configured=%s",
            settings.llm_provider,
            settings.llm_model,
            settings.tts_provider,
            settings.supabase_configured,
        )
    else:
        logger.warning(
            "Sparsha startup config warning | %s | tts_provider=%s supabase_configured=%s",
            settings.llm_config_error,
            settings.tts_provider,
            settings.supabase_configured,
        )
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Sparsha — Adaptive AI Mental Wellness Companion API",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=[
            "X-Sparsha-Voice-Used",
            "X-Sparsha-Voice-Requested",
            "X-Sparsha-TTS-Provider",
            "X-Sparsha-TTS-Fallback",
            "X-Sparsha-TTS-Fallback-Reason",
            "X-Sparsha-Error-Code",
        ],
    )

    app.include_router(routes_health.router)
    app.include_router(routes_session.router)
    app.include_router(routes_chat.router)
    app.include_router(routes_games.router)
    app.include_router(routes_tasks.router)
    app.include_router(routes_tts.router)
    app.include_router(routes_user.router)

    return app


app = create_app()
