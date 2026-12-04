import httpx
import pytest

from app.llm.provider import (
    GeminiAdapter,
    LLMAuthError,
    LLMRateLimitError,
    LLMResponseError,
)
from tests.conftest import FakeLLMProvider, make_client, make_test_jwt


def _auth_headers(user_id: str = "user-conv") -> dict[str, str]:
    return {"Authorization": f"Bearer {make_test_jwt(user_id)}"}


def _create_session(client, headers, language="en") -> str:
    resp = client.post("/api/session", json={"language": language}, headers=headers)
    assert resp.status_code == 201
    return resp.json()["session_id"]


def test_unconfigured_llm_returns_clear_503_never_fake_reply(repo, test_settings) -> None:
    client = make_client(repo, test_settings, llm_provider=None)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    resp = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "hi hello", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert resp.status_code == 503
    assert resp.headers.get("x-sparsha-error-code") == "llm_not_configured"
    assert "LLM_API_KEY" in resp.json()["detail"]


def test_llm_auth_and_rate_limit_errors_propagate_cleanly(repo, test_settings) -> None:
    headers = _auth_headers()

    auth_client = make_client(
        repo,
        test_settings,
        FakeLLMProvider(raise_error=LLMAuthError("Gemini rejected the API key (HTTP 401).")),
    )
    sid1 = _create_session(auth_client, headers)
    r_auth = auth_client.post(
        "/api/chat",
        json={"session_id": sid1, "message": "Hi", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert r_auth.status_code == 503
    assert r_auth.headers.get("x-sparsha-error-code") == "llm_auth_failed"

    rate_client = make_client(
        repo,
        test_settings,
        FakeLLMProvider(raise_error=LLMRateLimitError("Gemini rate limit exceeded (HTTP 429).")),
    )
    sid2 = _create_session(rate_client, headers)
    r_rate = rate_client.post(
        "/api/chat",
        json={"session_id": sid2, "message": "Hi", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert r_rate.status_code == 429
    assert r_rate.headers.get("x-sparsha-error-code") == "llm_rate_limited"


def test_all_ten_conversational_cases_and_context_window(repo, test_settings) -> None:
    """Covers Section 11 test cases 1–10 in a realistic multi-turn session."""
    llm = FakeLLMProvider(
        json_responses=[
            # 1. "Hi"
            {"safety_level": "none"},
            {"intent": "greeting", "expressed_emotion": "neutral", "interaction_preference": "none", "suggested_mode": "NORMAL", "humor_allowed": False, "advice_allowed": False, "is_factual_question": False},
            # 2. "How are you?"
            {"safety_level": "none"},
            {"intent": "casual_chat", "expressed_emotion": "neutral", "interaction_preference": "none", "suggested_mode": "NORMAL", "humor_allowed": False, "advice_allowed": False, "is_factual_question": False},
            # 3. "I'm feeling sad."
            {"safety_level": "none"},
            {"intent": "share_distress", "expressed_emotion": "sad", "interaction_preference": "none", "suggested_mode": "COMFORT", "humor_allowed": False, "advice_allowed": False},
            # 4. "My project review went badly."
            {"safety_level": "none"},
            {"intent": "share_distress", "expressed_emotion": "disappointed", "interaction_preference": "none", "suggested_mode": "COMFORT", "humor_allowed": False, "advice_allowed": False},
            # 5. "I don't want advice."
            {"safety_level": "none"},
            {"intent": "vent", "expressed_emotion": "frustrated", "interaction_preference": "wants_to_vent", "suggested_mode": "LISTENING", "humor_allowed": False, "advice_allowed": False},
            # 6. "Tell me a joke."
            {"safety_level": "none"},
            {"intent": "ask_for_joke", "expressed_emotion": "open", "interaction_preference": "welcomes_humor", "suggested_mode": "PLAYFUL", "humor_allowed": True, "advice_allowed": False},
            # 7. "Explain machine learning."
            {"safety_level": "none"},
            {"intent": "factual_qa", "expressed_emotion": "curious", "interaction_preference": "none", "suggested_mode": "GUIDANCE", "humor_allowed": False, "advice_allowed": True, "is_factual_question": True},
            # 8. "What did I tell you earlier?"
            {"safety_level": "none"},
            {"intent": "follow_up", "expressed_emotion": "curious", "interaction_preference": "none", "suggested_mode": "NORMAL", "humor_allowed": False, "advice_allowed": False},
            # 9. "I want to play a riddle."
            {"safety_level": "none"},
            {"intent": "ask_for_game", "expressed_emotion": "curious", "interaction_preference": "welcomes_humor", "suggested_mode": "ENGAGEMENT", "humor_allowed": True, "wants_engagement": True},
            # 10. "Please stop speaking."
            {"safety_level": "none"},
            {"intent": "need_space", "expressed_emotion": "calm", "interaction_preference": "wants_space", "suggested_mode": "QUIET", "humor_allowed": False, "advice_allowed": False},
        ],
        text_responses=[
            "Hey! It's great to hear from you. How is your day unfolding?",
            "As an AI companion I don't have feelings, though I'm right here and ready to listen to how you're doing.",
            "I'm sorry things feel heavy right now. Do you want to share what's weighing on you?",
            "That's really disappointing after putting effort into your project. What feedback stood out from the review?",
            "Got it—zero advice from me. I'm just listening to how frustrating that review felt.",
            "Sure! Here's a light one: Why did the coffee file a report? Because it got mugged!",
            "Machine learning is a field of AI where systems learn patterns from data instead of following fixed rules. For example, a spam filter improves as it sees more labeled emails.",
            "Earlier you mentioned feeling sad and that your project review went badly, and you asked for no advice.",
            "Let's try a quick riddle together! Have a go at the puzzle card below.",
            "Of course—I've stopped voice output and will keep things quiet until you want to chat again.",
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    cases = [
        ("Hi", "NORMAL"),
        ("How are you?", "NORMAL"),
        ("I'm feeling sad.", "COMFORT"),
        ("My project review went badly.", "COMFORT"),
        ("I don't want advice.", "LISTENING"),
        ("Tell me a joke.", "PLAYFUL"),
        ("Explain machine learning.", "GUIDANCE"),
        ("What did I tell you earlier?", "NORMAL"),
        ("I want to play a riddle.", "ENGAGEMENT"),
        ("Please stop speaking.", "QUIET"),
    ]

    replies = []
    for prompt, expected_mode in cases:
        resp = client.post(
            "/api/chat",
            json={"session_id": sid, "message": prompt, "language": "en", "input_type": "text"},
            headers=headers,
        )
        assert resp.status_code == 200, f"Failed on '{prompt}': {resp.text}"
        body = resp.json()
        assert body["mode"] == expected_mode, f"For '{prompt}', got {body['mode']}"
        replies.append(body["reply"])
        if prompt == "Tell me a joke.":
            assert body["game"] is not None
        if prompt == "I want to play a riddle.":
            assert body["game"] is not None
            assert body["game"]["game_type"] == "riddle"
        if prompt == "Please stop speaking.":
            assert body["stop_voice"] is True

    # All 10 replies must be genuinely distinct
    assert len(set(replies)) == 10

    # Verify turn 8 ("What did I tell you earlier?") received prior turns in LLM messages
    turn8_msgs = llm.recorded_messages[7]
    joined_context = " ".join(m["content"] for m in turn8_msgs)
    assert "project review went badly" in joined_context
    assert "feeling sad" in joined_context


def test_follow_up_context_exam_dbms(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {"safety_level": "none"},
            {"intent": "study_help", "expressed_emotion": "focused", "interaction_preference": "wants_advice", "suggested_mode": "GUIDANCE", "advice_allowed": True},
            {"safety_level": "none"},
            {"intent": "follow_up", "expressed_emotion": "focused", "interaction_preference": "wants_advice", "suggested_mode": "GUIDANCE", "advice_allowed": True, "is_factual_question": True},
        ],
        text_responses=[
            "Good luck with prep! Which subject is your exam on tomorrow?",
            "Got it—DBMS! Which topics like normalization, SQL joins, or transactions feel trickiest right now?",
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    r1 = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I have an exam tomorrow.", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert r1.status_code == 200

    r2 = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "DBMS.", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert r2.status_code == 200
    assert "DBMS" in r2.json()["reply"]
    # Second LLM call received turn 1 in context
    turn2_context = " ".join(m["content"] for m in llm.recorded_messages[1])
    assert "I have an exam tomorrow." in turn2_context


@pytest.mark.asyncio
async def test_gemini_adapter_merges_roles_and_maps_http_errors(monkeypatch) -> None:
    adapter = GeminiAdapter(api_key="test-key", model="gemini-2.5-flash")
    contents = adapter._build_contents(
        [
            {"role": "assistant", "content": "Welcome!"},
            {"role": "user", "content": "Hi"},
            {"role": "user", "content": "Checking in"},
            {"role": "assistant", "content": "Hey there!"},
        ]
    )
    assert contents[0]["role"] == "user"
    assert contents[1]["role"] == "model"
    assert "Hi\nChecking in" in contents[2]["parts"][0]["text"]

    # Verify HTTP 401 -> LLMAuthError without leaking API key in URL
    class MockClient401:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def post(self, url, headers=None, json=None):
            assert "key=" not in url
            assert headers and headers["x-goog-api-key"] == "test-key"
            return httpx.Response(
                401,
                json={"error": {"message": "API key not valid"}},
                request=httpx.Request("POST", url),
            )

    monkeypatch.setattr(httpx, "AsyncClient", MockClient401)
    with pytest.raises(LLMAuthError):
        await adapter.generate_text("sys", [{"role": "user", "content": "Hi"}])
