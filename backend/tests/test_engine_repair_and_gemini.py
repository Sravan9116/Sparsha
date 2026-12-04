from __future__ import annotations

import json

import httpx
import pytest

from app.ai.mode_selector import select_mode
from app.ai.models import InterpretationResult
from app.config.settings import Settings
from app.db.repositories import ProfileRecord, SessionStateRecord
from app.llm.provider import GeminiAdapter, LLMAuthError
from tests.conftest import FakeLLMProvider, make_client, make_test_jwt


def _auth_headers(user_id: str = "user-repair") -> dict[str, str]:
    return {"Authorization": f"Bearer {make_test_jwt(user_id)}"}


def test_explicit_solution_quiet_and_comfort_patterns() -> None:
    prof = ProfileRecord(id="u1")
    state = SessionStateRecord(session_id="s1")
    neutral = InterpretationResult(suggested_mode="NORMAL")

    sol = select_mode("I need a solution for my workload", "none", neutral, state, prof)
    assert sol.mode == "GUIDANCE"
    assert sol.advice_allowed is True

    quiet = select_mode("I don't want to talk about it right now", "none", neutral, state, prof)
    assert quiet.mode == "QUIET"

    comfort = select_mode("I am not feeling good today.", "none", neutral, state, prof)
    assert comfort.mode == "COMFORT"


def test_health_reports_missing_llm_config_and_llm_verify_endpoint(repo, test_settings) -> None:
    unconfigured = Settings(
        supabase_url="",
        supabase_anon_key="",
        supabase_jwt_secret=test_settings.supabase_jwt_secret,
        llm_provider="gemini",
        llm_api_key="",
        llm_model="gemini-2.5-flash",
    )
    client = make_client(repo, unconfigured, None)
    h = client.get("/api/health")
    assert h.status_code == 200
    body = h.json()
    assert body["llm_configured"] is False
    assert "LLM_API_KEY" in body["llm_config_error"]

    llm_probe = client.get("/api/health/llm")
    assert llm_probe.status_code == 503
    assert "LLM_API_KEY" in llm_probe.json()["detail"]


@pytest.mark.asyncio
async def test_gemini_adapter_filters_thought_parts_sets_thinking_budget_and_retries(monkeypatch) -> None:
    calls: list[dict] = []

    class FakeResponse:
        def __init__(self, status_code: int, payload: dict, headers: dict | None = None) -> None:
            self.status_code = status_code
            self._payload = payload
            self.headers = headers or {}

        def json(self) -> dict:
            return self._payload

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, headers=None, json=None):
            calls.append({"url": url, "json": json})
            if len(calls) == 1:
                return FakeResponse(429, {"error": {"message": "Rate limit"}}, {"Retry-After": "0.1"})
            return FakeResponse(
                200,
                {
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {"thought": True, "text": "internal scratch reasoning"},
                                    {"text": "Hey! How is your day going?"},
                                ]
                            }
                        }
                    ]
                },
            )

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)
    adapter = GeminiAdapter(
        api_key="test-key",
        model="gemini-2.5-flash",
        max_retries=2,
        retry_backoff_seconds=0.05,
    )
    reply = await adapter.generate_text("System", [{"role": "user", "content": "Hi"}], max_tokens=80)
    assert reply == "Hey! How is your day going?"
    assert len(calls) == 2
    gen_cfg = calls[0]["json"]["generationConfig"]
    assert gen_cfg["thinkingConfig"] == {"thinkingBudget": 0}
    assert gen_cfg["maxOutputTokens"] >= 256


@pytest.mark.asyncio
async def test_gemini_adapter_maps_400_api_key_not_valid_to_auth_error(monkeypatch) -> None:
    class FakeResponse:
        status_code = 400
        headers = {}

        def json(self) -> dict:
            return {"error": {"message": "API key not valid. Please pass a valid API key."}}

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, *args, **kwargs):
            return FakeResponse()

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)
    adapter = GeminiAdapter(api_key="bad-key", model="gemini-2.5-flash", max_retries=2)
    with pytest.raises(LLMAuthError) as exc:
        await adapter.generate_text("System", [{"role": "user", "content": "Hi"}])
    assert "API key" in str(exc.value)


def test_session_isolation_across_new_conversations(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {"safety_level": "none"},
            {"intent": "share", "suggested_mode": "LISTENING", "interaction_preference": "wants_to_vent"},
            {"safety_level": "none"},
            {"intent": "greeting", "suggested_mode": "NORMAL", "interaction_preference": "none"},
        ],
        text_responses=[
            "I hear you about that tough presentation.",
            "Hi! Fresh conversation started—what's on your mind?",
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers("user-isolation")

    s1 = client.post("/api/session", json={"language": "en"}, headers=headers).json()["session_id"]
    client.post(
        "/api/chat",
        json={"session_id": s1, "message": "My DBMS exam is tomorrow", "language": "en"},
        headers=headers,
    )

    s2 = client.post("/api/session", json={"language": "en"}, headers=headers).json()["session_id"]
    assert s2 != s1

    resp2 = client.post(
        "/api/chat",
        json={"session_id": s2, "message": "Hi", "language": "en"},
        headers=headers,
    )
    assert resp2.status_code == 200

    # Verify session 2 messages contain zero leakage from session 1
    hist1 = client.get(f"/api/session/{s1}/messages", headers=headers).json()["messages"]
    hist2 = client.get(f"/api/session/{s2}/messages", headers=headers).json()["messages"]
    assert any("DBMS" in m["content"] for m in hist1)
    assert all("DBMS" not in m["content"] for m in hist2)
