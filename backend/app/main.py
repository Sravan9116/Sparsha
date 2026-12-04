from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    routes_chat,
    routes_games,
    routes_health,
    routes_session,
    routes_user,
)
from app.config.settings import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Sparsha — Adaptive AI Mental Wellness Companion API",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(routes_health.router)
    app.include_router(routes_session.router)
    app.include_router(routes_chat.router)
    app.include_router(routes_games.router)
    app.include_router(routes_user.router)

    return app


app = create_app()
