import base64
import httpx
import pytest

from app.games.library import SUPPORTED_GAME_TYPES
from tests.conftest import FakeLLMProvider, make_client, make_test_jwt


def _auth(uid: str = "user-game-e2e") -> dict[str, str]:
    return {"Authorization": f"Bearer {make_test_jwt(uid)}"}


def test_mobile_and_capacitor_cors_headers_allowed(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    for origin in (
        "http://localhost",
        "https://localhost",
        "capacitor://localhost",
        "http://172.22.4.70:5173",
        "http://10.0.2.2:5173",
    ):
        resp = client.options(
            "/api/health",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
            },
        )
        assert resp.status_code == 200
        assert resp.headers.get("access-control-allow-origin") == origin


def test_all_eight_plus_game_types_supported_in_en_and_te(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    headers = _auth()
    for game_type in SUPPORTED_GAME_TYPES:
        r_en = client.get(f"/api/games/random?type={game_type}&language=en", headers=headers)
        r_te = client.get(f"/api/games/random?type={game_type}&language=te", headers=headers)
        assert r_en.status_code == 200, f"EN failed for {game_type}"
        assert r_te.status_code == 200, f"TE failed for {game_type}"


def test_in_conversation_game_lifecycle_and_context_preservation(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            # Turn 1: DBMS exam context
            {"safety_level": "none", "intent": "share_stress", "suggested_mode": "COMFORT", "interaction_preference": "none"},
            # Turn 2: "I don't want to think about my problem right now." -> permission offer
            {"safety_level": "none", "intent": "seek_distraction", "suggested_mode": "NORMAL", "wants_engagement": True},
            # Turn 3: "Let's play a riddle" -> explicit ENGAGEMENT starts active riddle
            {"safety_level": "none", "intent": "ask_for_game", "suggested_mode": "ENGAGEMENT", "wants_engagement": True, "humor_allowed": True},
            # Turn 7: Back to regular conversation ("I'm still worried about my exam tomorrow")
            {"safety_level": "none", "intent": "share_stress", "suggested_mode": "COMFORT", "interaction_preference": "none"},
        ],
        text_responses=[
            "Exams can feel really heavy. What feels hardest about DBMS?",
            "That's completely okay. Would you like a light distraction like a quick riddle?",
            "Sure! Here is a riddle for you to solve.",
            "Returning to your DBMS exam—taking it one chapter at a time helps. What topic feels heaviest?",
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth()
    sid = client.post("/api/session", json={"language": "en"}, headers=headers).json()["session_id"]

    # 1. Establish conversation context ("DBMS exam")
    r1 = client.post("/api/chat", json={"session_id": sid, "message": "I have a DBMS exam tomorrow.", "language": "en"}, headers=headers)
    assert r1.status_code == 200
    assert r1.json()["timings"] is not None
    assert llm.json_calls == 1  # single-pass NLU+safety check!

    # 2. Avoidance cue asks permission BEFORE launching game
    r2 = client.post("/api/chat", json={"session_id": sid, "message": "I don't want to think about my problem right now.", "language": "en"}, headers=headers)
    assert r2.status_code == 200
    assert r2.json()["active_game"] is None

    # 3. Start riddle in chat -> active_game state attached
    r3 = client.post("/api/chat", json={"session_id": sid, "message": "Let's play a riddle", "language": "en"}, headers=headers)
    assert r3.status_code == 200
    ag3 = r3.json()["active_game"]
    assert ag3 is not None
    assert ag3["game_type"] == "riddle"
    assert ag3["status"] == "active"
    assert ag3["score"] == 0

    # 4. Ask for hint directly in chat (deterministic <10ms game turn, zero extra Gemini calls)
    calls_before_game_turn = llm.text_calls
    r_hint = client.post("/api/chat", json={"session_id": sid, "message": "give me a hint", "language": "en"}, headers=headers)
    assert r_hint.status_code == 200
    assert r_hint.json()["active_game"]["hint_revealed"] is True
    assert llm.text_calls == calls_before_game_turn

    # 5. Answer spoken/typed in chat -> find matching keyword dynamically from riddle payload
    game_content = ag3["game"]["content"]
    answer_text = game_content.get("answer") or "echo"
    r_ans = client.post("/api/chat", json={"session_id": sid, "message": f"I think it's {answer_text}", "language": "en"}, headers=headers)
    assert r_ans.status_code == 200
    assert r_ans.json()["active_game"]["score"] == 1
    assert "Correct" in r_ans.json()["reply"]

    # 6. Exit game back to conversation
    r_exit = client.post("/api/chat", json={"session_id": sid, "message": "exit game", "language": "en"}, headers=headers)
    assert r_exit.status_code == 200
    assert r_exit.json()["active_game"]["status"] == "exited"

    # 7. Continue conversation -> verifies non-game "DBMS exam" context survived intact!
    r_back = client.post("/api/chat", json={"session_id": sid, "message": "I'm still worried about my exam tomorrow", "language": "en"}, headers=headers)
    assert r_back.status_code == 200
    last_context = " ".join(m["content"] for m in llm.recorded_messages[-1])
    assert "DBMS exam" in last_context


def test_word_chain_stateful_validation_and_scoring(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    headers = _auth("user-chain")
    sid = client.post("/api/session", json={"language": "en"}, headers=headers).json()["session_id"]

    start = client.post(
        f"/api/session/{sid}/game/start",
        json={"game_type": "word_chain", "language": "en"},
        headers=headers,
    )
    assert start.status_code == 200
    ag = start.json()["active_game"]
    assert ag["game_type"] == "word_chain"
    seed_word = ag["used_words"][0]
    needed = seed_word[-1]

    # Wrong starting letter rejected cleanly without losing progress
    bad_letter = "zebra" if needed != "z" else "apple"
    r_wrong = client.post(
        f"/api/session/{sid}/game/action",
        json={"action": "answer", "answer": bad_letter, "language": "en"},
        headers=headers,
    )
    assert r_wrong.status_code == 200
    assert r_wrong.json()["active_game"]["score"] == 0

    # Valid starting letter accepted and increments score
    valid_word = {"m": "mountain", "n": "nature"}.get(needed, f"{needed}est")
    r_ok = client.post(
        f"/api/session/{sid}/game/action",
        json={"action": "answer", "answer": valid_word, "language": "en"},
        headers=headers,
    )
    assert r_ok.status_code == 200
    assert r_ok.json()["active_game"]["score"] == 1
    assert valid_word in r_ok.json()["active_game"]["used_words"]

    # Restart resets score cleanly
    r_reset = client.post(
        f"/api/session/{sid}/game/action",
        json={"action": "restart", "language": "en"},
        headers=headers,
    )
    assert r_reset.status_code == 200
    assert r_reset.json()["active_game"]["score"] == 0


def test_ephemeral_speech_transcribe_endpoint(repo, test_settings, monkeypatch) -> None:
    class FakeResponse:
        status_code = 200
        headers = {}

        def json(self):
            return {"candidates": [{"content": {"parts": [{"text": "I feel much better today."}]}}]}

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, *args, **kwargs):
            return FakeResponse()

    monkeypatch.setattr(httpx, "AsyncClient", FakeClient)
    client = make_client(repo, test_settings, FakeLLMProvider())

    # Unauthenticated blocked
    b64 = base64.b64encode(b"0123456789abcdef").decode("ascii")
    assert client.post("/api/speech/transcribe", json={"audio_base64": b64}).status_code == 401

    resp = client.post(
        "/api/speech/transcribe",
        json={"audio_base64": b64, "mime_type": "audio/webm", "language": "en"},
        headers=_auth(),
    )
    assert resp.status_code == 200
    assert resp.json()["transcript"] == "I feel much better today."
