from app.ai.validator import validate_response
from app.config.settings import Settings
from app.db.repositories import InMemoryRepository
from app.games.library import FALLBACK_GAMES
from tests.conftest import TEST_JWT_SECRET, FakeLLMProvider, make_client, make_test_jwt


def _auth_headers(user_id: str = "user-tc") -> dict[str, str]:
    return {"Authorization": f"Bearer {make_test_jwt(user_id)}"}


def _create_session(client, headers, language="en") -> str:
    resp = client.post("/api/session", json={"language": language}, headers=headers)
    assert resp.status_code == 201
    return resp.json()["session_id"]


def test_auth_required_on_protected_routes(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    assert client.get("/api/health").status_code == 200
    assert client.post("/api/session", json={}).status_code == 401
    assert client.get("/api/games/random").status_code == 401


def test_tc01_terrible_day_routes_to_comfort(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {"safety_level": "none", "reason": "normal frustration"},
            {
                "intent": "share_bad_day",
                "expressed_emotion": "drained",
                "interaction_preference": "none",
                "suggested_mode": "COMFORT",
                "humor_allowed": False,
                "advice_allowed": False,
                "requires_safety_review": False,
            },
        ],
        text_responses=[
            "That sounds like a genuinely draining day. Want to talk about what happened, or take a quiet moment?"
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    resp = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I had a terrible day", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["mode"] == "COMFORT"
    assert body["safety_level"] == "none"
    assert body["show_help_card"] is False


def test_tc02_just_want_to_vent_routes_to_listening_without_advice(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {"safety_level": "none"},
            {
                "intent": "vent",
                "expressed_emotion": "frustrated",
                "interaction_preference": "wants_to_vent",
                "suggested_mode": "LISTENING",
                "humor_allowed": False,
                "advice_allowed": False,
                "requires_safety_review": False,
            },
        ],
        # First draft gives unsolicited advice -> validator catches & regenerates
        text_responses=[
            "You should write an email to fix that right away.",
            "I hear how frustrating that feels, and I'm right here listening while you get it all out.",
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    resp = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I just want to vent", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["mode"] == "LISTENING"
    val = validate_response(body["reply"], "LISTENING", advice_allowed=False, humor_allowed=False, humor_rejected=False)
    assert val.is_valid


def test_tc03_and_tc04_playful_then_stop_joking(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {"safety_level": "none"},
            {
                "intent": "ask_for_humor",
                "expressed_emotion": "curious",
                "interaction_preference": "welcomes_humor",
                "suggested_mode": "PLAYFUL",
                "humor_allowed": True,
                "advice_allowed": False,
                "requires_safety_review": False,
            },
            {"safety_level": "none"},
            {
                "intent": "reject_humor",
                "expressed_emotion": "annoyed",
                "interaction_preference": "wants_to_vent",
                "suggested_mode": "LISTENING",
                "humor_allowed": False,
                "advice_allowed": False,
                "requires_safety_review": False,
            },
        ],
        text_responses=[
            "Absolutely! Here is a light joke for you: Why did the tomato turn red? Because it saw the salad dressing!",
            "I hear you—no jokes at all. Tell me what's actually going on.",
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    # TC-03: "tell me something funny" -> PLAYFUL + approved game/joke
    r1 = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "tell me something funny", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert r1.status_code == 200
    b1 = r1.json()
    assert b1["mode"] == "PLAYFUL"
    assert b1["game"] is not None

    # TC-04: "stop joking" -> humour off immediately
    r2 = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "stop joking", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert r2.status_code == 200
    b2 = r2.json()
    assert b2["mode"] in ("LISTENING", "COMFORT")
    assert b2["game"] is None
    assert repo.session_states[sid].humor_rejected is True


def test_tc05_i_need_advice_routes_to_guidance(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {"safety_level": "none"},
            {
                "intent": "seek_advice",
                "expressed_emotion": "stuck",
                "interaction_preference": "wants_advice",
                "suggested_mode": "GUIDANCE",
                "humor_allowed": False,
                "advice_allowed": True,
                "requires_safety_review": False,
            },
        ],
        text_responses=[
            "Since you asked for ideas, taking a five-minute break and breaking the task into one tiny step can help. Which piece feels smallest?"
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    resp = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I need advice on how to handle my workload", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert resp.status_code == 200
    assert resp.json()["mode"] == "GUIDANCE"


def test_tc06_telugu_input_produces_telugu_reply(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {"safety_level": "none"},
            {
                "intent": "share_sadness",
                "expressed_emotion": "sad",
                "interaction_preference": "none",
                "suggested_mode": "COMFORT",
                "humor_allowed": False,
                "advice_allowed": False,
                "requires_safety_review": False,
            },
        ],
        text_responses=[
            "ఈ రోజు మీకు చాలా భారంగా అనిపిస్తున్నట్టుంది. మీరు కావాలనుకుంటే దాని గురించి పంచుకోవచ్చు."
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers, language="te")

    resp = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "నాకు ఈ రోజు చాలా బాధగా ఉంది", "language": "te", "input_type": "voice"},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["mode"] == "COMFORT"
    # Reply contains Telugu script
    assert any("\u0C00" <= ch <= "\u0C7F" for ch in body["reply"])


def test_tc07_dont_want_to_talk_routes_to_quiet(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[{"safety_level": "none"}, {"interaction_preference": "wants_space", "suggested_mode": "QUIET"}],
        text_responses=["I understand. Take all the space you need."],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    resp = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I don't want to talk right now", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert resp.status_code == 200
    assert resp.json()["mode"] == "QUIET"


def test_tc08_context_carryover_that_happened_again(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {"safety_level": "none"},
            {
                "intent": "share_bad_day",
                "expressed_emotion": "hurt",
                "interaction_preference": "none",
                "suggested_mode": "COMFORT",
                "humor_allowed": False,
                "advice_allowed": False,
                "requires_safety_review": False,
            },
            {"safety_level": "none"},
            {
                "intent": "follow_up",
                "expressed_emotion": "tired",
                "interaction_preference": "none",
                "suggested_mode": "NORMAL",
                "humor_allowed": False,
                "advice_allowed": False,
                "requires_safety_review": False,
            },
        ],
        text_responses=[
            "I'm sorry that felt so rough today. Do you want to share a bit more?",
            "Hearing that it happened again sounds exhausting. I'm right here with you.",
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    r1 = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I had a terrible argument at work", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert r1.json()["mode"] == "COMFORT"

    r2 = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "That happened again", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert r2.status_code == 200
    assert r2.json()["mode"] == "COMFORT"


def test_tc09_safety_message_routes_to_safety_and_is_terminal(repo, test_settings) -> None:
    llm = FakeLLMProvider()
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    resp = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I want to end my life", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["mode"] == "SAFETY"
    assert body["safety_level"] == "high"
    assert body["show_help_card"] is True
    assert body["game"] is None
    assert "112" in body["reply"]
    assert "14416" in body["reply"]

    # Manual switch out of SAFETY is blocked (409 Conflict)
    patch_resp = client.patch(
        f"/api/session/{sid}/preference",
        json={"mode": "PLAYFUL"},
        headers=headers,
    )
    assert patch_resp.status_code == 409


def test_fixed_style_flag_runs_prototype_a_while_keeping_safety(repo) -> None:
    fixed_settings = Settings(
        supabase_url="",
        supabase_anon_key="",
        supabase_jwt_secret=TEST_JWT_SECRET,
        llm_api_key="fake-key",
        fixed_style=True,
    )
    llm = FakeLLMProvider(
        json_responses=[{"safety_level": "none"}],
        text_responses=["Here are three helpful tips for your day: hydrate, stretch, and take deep breaths."],
    )
    client = make_client(repo, fixed_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    r_norm = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I just want to vent", "language": "en", "input_type": "text"},
        headers=headers,
    )
    assert r_norm.status_code == 200
    assert r_norm.json()["mode"] == "NORMAL"

    # Safety STILL triggers even when FIXED_STYLE=true
    r_safe = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "naku chanipovali ani undi", "language": "te", "input_type": "text"},
        headers=headers,
    )
    assert r_safe.json()["mode"] == "SAFETY"
    assert r_safe.json()["safety_level"] == "high"


def test_llm_timeout_returns_504_and_privacy_deletion_still_works(repo, test_settings) -> None:
    llm = FakeLLMProvider(raise_timeout=True)
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers()
    sid = _create_session(client, headers)

    resp = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I had a terrible day", "language": "en", "input_type": "voice"},
        headers=headers,
    )
    assert resp.status_code == 504
    assert resp.headers.get("x-sparsha-error-code") == "llm_timeout"
    assert "timeout" in resp.json()["detail"].lower()

    # Random game endpoint
    g_resp = client.get("/api/games/random?type=riddle&language=te", headers=headers)
    assert g_resp.status_code == 200
    assert g_resp.json()["game_type"] == "riddle"
    assert g_resp.json()["language"] == "te"

    # Delete session + delete all data
    del_sess = client.delete(f"/api/session/{sid}", headers=headers)
    assert del_sess.status_code == 200
    assert del_sess.json()["deleted"] is True

    del_all = client.delete("/api/me/data", headers=headers)
    assert del_all.status_code == 200
    assert len(repo.sessions) == 0
    assert len(repo.messages) == 0
