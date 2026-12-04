from __future__ import annotations

from typing import Any, Dict, List, Optional

import jwt
import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_llm, get_repository
from app.config.settings import Settings, get_settings
from app.db.repositories import InMemoryRepository
from app.games.library import FALLBACK_GAMES
from app.llm.provider import LLMTimeoutError
from app.main import create_app


TEST_JWT_SECRET = "test-super-secret-jwt-key-for-sparsha-32chars"


class FakeLLMProvider:
    """Deterministic fake LLM provider for repeatable offline testing."""

    def __init__(
        self,
        json_responses: Optional[List[Dict[str, Any]]] = None,
        text_responses: Optional[List[str]] = None,
        raise_timeout: bool = False,
    ) -> None:
        self.json_responses = list(json_responses or [])
        self.text_responses = list(text_responses or [])
        self.raise_timeout = raise_timeout
        self.json_calls = 0
        self.text_calls = 0

    async def generate_json(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.1,
        max_tokens: int = 300,
    ) -> Dict[str, Any]:
        self.json_calls += 1
        if self.raise_timeout:
            raise LLMTimeoutError("Simulated timeout")
        if self.json_responses:
            return self.json_responses.pop(0)
        return {
            "intent": "general_sharing",
            "expressed_emotion": "neutral",
            "interaction_preference": "none",
            "suggested_mode": "LISTENING",
            "humor_allowed": False,
            "advice_allowed": False,
            "requires_safety_review": False,
        }

    async def generate_text(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.6,
        max_tokens: int = 300,
    ) -> str:
        self.text_calls += 1
        if self.raise_timeout:
            raise LLMTimeoutError("Simulated timeout")
        if self.text_responses:
            return self.text_responses.pop(0)
        if "Telugu" in system_prompt:
            return "నేను మీ మాట శ్రద్ధగా వింటున్నాను. మీరు పంచుకోవడం చాలా మంచిది."
        return "I hear how much you're carrying today, and I'm right here listening with you."


def make_test_jwt(user_id: str = "user-123") -> str:
    return jwt.encode({"sub": user_id, "aud": "authenticated"}, TEST_JWT_SECRET, algorithm="HS256")


@pytest.fixture
def repo() -> InMemoryRepository:
    return InMemoryRepository(initial_games=FALLBACK_GAMES)


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        supabase_url="",
        supabase_anon_key="",
        supabase_jwt_secret=TEST_JWT_SECRET,
        llm_api_key="fake-key",
        fixed_style=False,
    )


def make_client(
    repo: InMemoryRepository,
    settings: Settings,
    llm_provider: Optional[Any] = None,
) -> TestClient:
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_repository] = lambda: repo
    app.dependency_overrides[get_llm] = lambda: llm_provider
    return TestClient(app)
