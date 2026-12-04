import time
import jwt

from tests.conftest import TEST_JWT_SECRET, FakeLLMProvider, make_client, make_test_jwt


def _make_custom_jwt(payload: dict) -> str:
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


def test_unauthenticated_requests_return_401(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())

    assert client.get("/api/health").status_code == 200
    assert client.get("/api/sessions").status_code == 401
    assert client.post("/api/session", json={}).status_code == 401
    assert client.get("/api/session/some-id/messages").status_code == 401
    assert client.delete("/api/session/some-id").status_code == 401
    assert client.patch("/api/session/some-id/preference", json={"mode": "LISTENING"}).status_code == 401
    assert client.post(
        "/api/chat",
        json={"session_id": "s1", "message": "hi", "language": "en", "input_type": "text"},
    ).status_code == 401
    assert client.get("/api/games/random").status_code == 401
    assert client.get("/api/me/profile").status_code == 401
    assert client.patch("/api/me/profile", json={"full_name": "Test"}).status_code == 401
    assert client.delete("/api/me/data").status_code == 401


def test_anonymous_jwt_is_rejected_with_401(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    anon_token = _make_custom_jwt(
        {"sub": "anon-user-1", "aud": "authenticated", "is_anonymous": True}
    )
    headers = {"Authorization": f"Bearer {anon_token}"}
    resp = client.post("/api/session", json={}, headers=headers)
    assert resp.status_code == 401
    assert "anonymous" in resp.json()["detail"].lower()


def test_expired_jwt_is_rejected_with_401(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    expired_token = _make_custom_jwt(
        {"sub": "user-1", "aud": "authenticated", "exp": int(time.time()) - 60}
    )
    resp = client.get(
        "/api/me/profile",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert resp.status_code == 401


def test_cross_user_isolation_and_profile_history(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())

    token_a = _make_custom_jwt(
        {
            "sub": "user-a",
            "aud": "authenticated",
            "email": "alice@example.com",
            "user_metadata": {"full_name": "Alice Rao"},
        }
    )
    token_b = make_test_jwt("user-b")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # User A profile synced from token claims
    prof_a = client.get("/api/me/profile", headers=headers_a)
    assert prof_a.status_code == 200
    assert prof_a.json()["full_name"] == "Alice Rao"
    assert prof_a.json()["email"] == "alice@example.com"

    # User A creates a session and sends a chat message
    sess_a = client.post("/api/session", json={"language": "en"}, headers=headers_a)
    assert sess_a.status_code == 201
    sid_a = sess_a.json()["session_id"]
    assert "Alice" in sess_a.json()["welcome_message"]

    chat_a = client.post(
        "/api/chat",
        json={"session_id": sid_a, "message": "I had a terrible day", "language": "en", "input_type": "text"},
        headers=headers_a,
    )
    assert chat_a.status_code == 200

    # User A sees their session history
    hist_a = client.get("/api/sessions", headers=headers_a)
    assert hist_a.status_code == 200
    assert len(hist_a.json()["sessions"]) == 1

    # User B cannot read, chat in, modify, or delete User A's session
    assert client.get("/api/sessions", headers=headers_b).json()["sessions"] == []
    assert client.get(f"/api/session/{sid_a}/messages", headers=headers_b).status_code == 404
    assert (
        client.post(
            "/api/chat",
            json={"session_id": sid_a, "message": "hi", "language": "en", "input_type": "text"},
            headers=headers_b,
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/session/{sid_a}/preference",
            json={"mode": "QUIET"},
            headers=headers_b,
        ).status_code
        == 404
    )
    assert client.delete(f"/api/session/{sid_a}", headers=headers_b).status_code == 404
