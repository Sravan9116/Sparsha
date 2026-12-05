from __future__ import annotations

import pytest

from app.ai.prompts import build_dynamic_system_prompt
from app.tts.provider import clean_text_for_tts, resolve_effective_voice
from tests.conftest import FakeLLMProvider, make_client, make_test_jwt


def _auth_headers(user_id: str = "user-upgrade") -> dict[str, str]:
    return {"Authorization": f"Bearer {make_test_jwt(user_id)}"}


def test_tts_voice_catalog_and_telugu_limitation_disclosure(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    resp = client.get("/api/tts/voices")
    assert resp.status_code == 200
    voices = resp.json()["voices"]

    genders = {v["gender"] for v in voices}
    assert "female" in genders
    assert "male" in genders

    en_voice = next(v for v in voices if v["id"] == "en-IN-NeerjaExpressiveNeural")
    assert en_voice["supports_telugu"] is False
    assert en_voice["limitation_note"]
    assert en_voice["paired_telugu_voice_id"] == "te-IN-ShrutiNeural"

    te_voice = next(v for v in voices if v["id"] == "te-IN-ShrutiNeural")
    assert te_voice["supports_telugu"] is True

    # Auto fallback pair when English-only voice encounters Telugu script
    effective, used_fallback, reason = resolve_effective_voice(
        requested_voice_id="en-US-AndrewNeural",
        text="నమస్కారం ఈ రోజు ఎలా ఉంది?",
        language_hint="te",
    )
    assert effective.id == "te-IN-MohanNeural"
    assert used_fallback is True
    assert reason and "Mohan" in reason

    assert clean_text_for_tts("**Hello**\nNext step — breathe.") == "Hello. Next step , breathe."


def test_tts_speak_requires_auth(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    resp = client.post("/api/tts/speak", json={"text": "Hello", "voice_id": "en-IN-NeerjaExpressiveNeural"})
    assert resp.status_code == 401


def test_profile_voice_language_length_preferences_persist(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    headers = _auth_headers("user-voice-persist")

    patch_resp = client.patch(
        "/api/me/profile",
        json={
            "preferred_voice_id": "en-US-AndrewNeural",
            "speech_rate": 1.15,
            "language_mode": "auto",
            "response_length": "detailed",
            "sound_enabled": False,
            "games_enabled": True,
            "tasks_enabled": True,
        },
        headers=headers,
    )
    assert patch_resp.status_code == 200
    body = patch_resp.json()
    assert body["preferred_voice_id"] == "en-US-AndrewNeural"
    assert body["speech_rate"] == pytest.approx(1.15)
    assert body["language_mode"] == "auto"
    assert body["response_length"] == "detailed"
    assert body["sound_enabled"] is False

    get_resp = client.get("/api/me/profile", headers=headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["preferred_voice_id"] == "en-US-AndrewNeural"


def test_concise_and_detailed_prompt_instructions() -> None:
    short_prompt = build_dynamic_system_prompt(mode="NORMAL", language="en", response_length="short")
    assert "4-8 words" in short_prompt

    detail_prompt = build_dynamic_system_prompt(mode="GUIDANCE", language="en", response_length="detailed")
    assert "DETAILED" in detail_prompt


def test_permission_before_unsolicited_game_then_accept(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {
                "safety_level": "none",
                "intent": "bored_distraction",
                "expressed_emotion": "tired",
                "interaction_preference": "none",
                "suggested_mode": "ENGAGEMENT",
                "humor_allowed": True,
                "advice_allowed": False,
                "wants_engagement": True,
                "requires_safety_review": False,
            },
            {
                "safety_level": "none",
                "intent": "accept_game",
                "expressed_emotion": "open",
                "interaction_preference": "welcomes_humor",
                "suggested_mode": "ENGAGEMENT",
                "humor_allowed": True,
                "advice_allowed": False,
                "wants_engagement": True,
                "requires_safety_review": False,
            },
        ],
        text_responses=[
            "Want a little distraction?",
            "Here is a light word game for you!",
        ],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers("user-perm")
    sid = client.post("/api/session", json={"language": "en"}, headers=headers).json()["session_id"]

    turn1 = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "I am feeling bored", "language": "auto"},
        headers=headers,
    )
    assert turn1.status_code == 200
    assert turn1.json()["game"] is None

    turn2 = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "yes sure", "language": "auto"},
        headers=headers,
    )
    assert turn2.status_code == 200
    assert turn2.json()["mode"] == "ENGAGEMENT"
    assert turn2.json()["game"] is not None


def test_all_six_interactive_game_types_supported(repo, test_settings) -> None:
    client = make_client(repo, test_settings, FakeLLMProvider())
    headers = _auth_headers("user-games")
    for game_type in ("riddle", "would_you_rather", "word_game", "memory_challenge", "trivia", "quick_quiz"):
        en_resp = client.get(f"/api/games/random?type={game_type}&language=en", headers=headers)
        assert en_resp.status_code == 200, f"EN failed for {game_type}"
        assert en_resp.json()["game_type"] == game_type

        te_resp = client.get(f"/api/games/random?type={game_type}&language=te", headers=headers)
        assert te_resp.status_code == 200, f"TE failed for {game_type}"
        assert te_resp.json()["game_type"] == game_type


def test_wellness_tasks_lifecycle_and_contextual_suggestion(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {
                "safety_level": "none",
                "intent": "screen_fatigue",
                "expressed_emotion": "tired",
                "interaction_preference": "wants_advice",
                "suggested_mode": "GUIDANCE",
                "humor_allowed": False,
                "advice_allowed": True,
                "requires_safety_review": False,
            },
        ],
        text_responses=["Rest your eyes away from bright pixels for a minute."],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers("user-tasks")

    tasks_resp = client.get("/api/tasks?language=en", headers=headers)
    assert tasks_resp.status_code == 200
    assert len(tasks_resp.json()["tasks"]) == 8

    start_resp = client.post(
        "/api/tasks/breathing-break/log",
        json={"status": "started"},
        headers=headers,
    )
    assert start_resp.status_code == 200
    log_id = start_resp.json()["id"]

    done_resp = client.post(
        "/api/tasks/breathing-break/log",
        json={"status": "completed", "log_id": log_id, "duration_spent_seconds": 60},
        headers=headers,
    )
    assert done_resp.status_code == 200
    assert done_resp.json()["status"] == "completed"
    assert done_resp.json()["completed_at"] is not None

    skip_resp = client.post(
        "/api/tasks/short-walk/log",
        json={"status": "skipped"},
        headers=headers,
    )
    assert skip_resp.status_code == 200
    assert skip_resp.json()["status"] == "skipped"

    hist_resp = client.get("/api/tasks/history", headers=headers)
    assert hist_resp.status_code == 200
    assert len(hist_resp.json()["logs"]) == 2

    # Contextual suggestion in chat when eyes feel strained
    sid = client.post("/api/session", json={"language": "en"}, headers=headers).json()["session_id"]
    chat_resp = client.post(
        "/api/chat",
        json={"session_id": sid, "message": "My eyes hurt from staring at the laptop screen", "language": "auto"},
        headers=headers,
    )
    assert chat_resp.status_code == 200
    assert chat_resp.json()["suggested_task"] is not None
    assert chat_resp.json()["suggested_task"]["id"] == "screen-break"


def test_chat_stream_sse_emits_deltas_and_done(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {
                "safety_level": "none",
                "intent": "greeting",
                "expressed_emotion": "neutral",
                "interaction_preference": "none",
                "suggested_mode": "NORMAL",
                "humor_allowed": True,
                "advice_allowed": False,
                "requires_safety_review": False,
            },
        ],
        text_responses=["Hey! How's your day going?"],
    )
    client = make_client(repo, test_settings, llm)
    headers = _auth_headers("user-stream")
    sid = client.post("/api/session", json={"language": "en"}, headers=headers).json()["session_id"]

    resp = client.post(
        "/api/chat/stream",
        json={"session_id": sid, "message": "Hi", "language": "auto"},
        headers=headers,
    )
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers["content-type"]
    assert "event: delta" in resp.text
    assert "event: done" in resp.text
    assert "Hey! How's your day going?" in resp.text


def test_my_insights_aggregates_real_sessions_and_tasks_only(repo, test_settings) -> None:
    llm = FakeLLMProvider(
        json_responses=[
            {
                "safety_level": "none",
                "intent": "greeting",
                "expressed_emotion": "neutral",
                "interaction_preference": "wants_to_vent",
                "suggested_mode": "LISTENING",
                "humor_allowed": False,
                "advice_allowed": False,
                "requires_safety_review": False,
            },
        ],
        text_responses=["I am listening. Tell me more."],
    )
    client = make_client(repo, test_settings, llm)
    assert client.get("/api/me/insights").status_code == 401

    headers = _auth_headers("user-insights")
    sid = client.post("/api/session", json={"language": "en"}, headers=headers).json()["session_id"]
    client.post(
        "/api/chat",
        json={"session_id": sid, "message": "Just listen please", "language": "auto"},
        headers=headers,
    )
    client.post(
        "/api/tasks/write-thoughts/log",
        json={"status": "completed", "note": "Felt calmer after walking outside."},
        headers=headers,
    )

    resp = client.get("/api/me/insights", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_sessions"] == 1
    assert data["total_user_messages"] == 1
    assert data["mode_counts"]["LISTENING"] >= 1
    assert data["tasks_completed"] == 1
    assert data["completed_by_category"]["reflection"] == 1
    assert len(data["recent_notes"]) == 1
    assert "calmer" in data["recent_notes"][0]["note"]

