from __future__ import annotations

import os
from pathlib import Path
from typing import List, Optional, Tuple

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables / .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Sparsha API"
    app_version: str = "1.0.0"
    app_env: str = "development"
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost,https://localhost,capacitor://localhost,"
        "http://172.22.4.70:5173,http://10.0.2.2:5173"
    )

    # Supabase
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    # Provider-agnostic LLM configuration
    llm_provider: str = "gemini"
    llm_api_key: str = ""
    llm_model: str = "gemini-3.1-flash-lite"
    llm_base_url: str = ""
    llm_timeout_seconds: float = 15.0
    llm_max_retries: int = 2
    llm_retry_backoff_seconds: float = 0.6

    # Neural Text-to-Speech configuration (edge | openai | elevenlabs)
    tts_provider: str = "edge"
    tts_api_key: str = ""
    tts_model: str = "gpt-4o-mini-tts"
    tts_base_url: str = ""
    tts_timeout_seconds: float = 12.0

    # Evaluation toggle: Prototype A (True) vs Prototype B (False)
    fixed_style: bool = False

    def model_post_init(self, __context: object) -> None:
        if self.supabase_url:
            cleaned = self.supabase_url.strip().rstrip("/")
            if cleaned.endswith("/rest/v1"):
                cleaned = cleaned[: -len("/rest/v1")].rstrip("/")
            self.supabase_url = cleaned

        # Allow standard provider alias env vars ONLY if LLM_API_KEY was omitted
        if not self.llm_api_key.strip():
            provider = self.llm_provider.strip().lower()
            if provider == "gemini":
                alias = os.getenv("GEMINI_API_KEY", "") or os.getenv("GOOGLE_API_KEY", "")
                if alias.strip():
                    self.llm_api_key = alias.strip()
            elif provider == "openai":
                alias = os.getenv("OPENAI_API_KEY", "")
                if alias.strip():
                    self.llm_api_key = alias.strip()

    @property
    def llm_config_error(self) -> Optional[str]:
        provider = self.llm_provider.strip().lower() or "gemini"
        if not self.llm_model.strip():
            return f"AI provider '{provider}' has an empty LLM_MODEL in backend/.env."
        if provider != "ollama" and not self.llm_api_key.strip():
            return (
                f"AI provider '{provider}' is not configured: missing LLM_API_KEY in backend/.env."
            )
        return None

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_anon_key)

    @property
    def llm_configured(self) -> bool:
        provider = self.llm_provider.strip().lower()
        if provider == "ollama":
            return bool(self.llm_model)
        return bool(self.llm_api_key.strip() and self.llm_model.strip())


_cached_settings: Optional[Tuple[Optional[float], Settings]] = None


def get_settings() -> Settings:
    """Load settings and automatically refresh if backend/.env is updated."""
    global _cached_settings
    env_path = Path(".env")
    mtime: Optional[float] = env_path.stat().st_mtime if env_path.exists() else None
    if _cached_settings is None or _cached_settings[0] != mtime:
        _cached_settings = (mtime, Settings())
    return _cached_settings[1]
