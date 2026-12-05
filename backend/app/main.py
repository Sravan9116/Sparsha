from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    routes_chat,
    routes_games,
    routes_health,
    routes_session,
    routes_speech,
    routes_tasks,
    routes_tts,
    routes_user,
)
from app.config.logging_config import logger
from app.config.settings import get_settings
from app.db.supabase_client import close_supabase_http_clients
from app.llm.provider import close_llm_http_clients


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
    await close_llm_http_clients()
    await close_supabase_http_clients()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Sparsha — Adaptive AI Mental Wellness Companion API",
        lifespan=lifespan,
    )

    cors_regex = (
        r"^https?://(localhost|127\.0\.0\.1|10\.0\.2\.2|10\.0\.3\.2|"
        r"192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$"
        if settings.app_env.strip().lower() != "production"
        else None
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=cors_regex,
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
    app.include_router(routes_speech.router)
    app.include_router(routes_tasks.router)
    app.include_router(routes_tts.router)
    app.include_router(routes_user.router)

    return app


app = create_app()
