from __future__ import annotations

from collections import Counter
from typing import Dict, List

import httpx
from fastapi import APIRouter, Depends

from app.api.deps import AuthenticatedUser, get_repository, verify_supabase_jwt
from app.api.schemas import (
    DeleteResponse,
    InsightNoteItem,
    InsightsResponse,
    ProfileResponse,
    UpdateProfileRequest,
)
from app.config.logging_config import logger
from app.db.repositories import Repository
from app.tasks import FALLBACK_WELLNESS_TASKS, list_wellness_tasks

router = APIRouter(tags=["user"])


def _to_profile_response(profile) -> ProfileResponse:
    return ProfileResponse(
        id=profile.id,
        full_name=profile.full_name,
        email=profile.email,
        avatar_url=profile.avatar_url,
        preferred_language=profile.preferred_language,
        humor_enabled=profile.humor_enabled,
        voice_pref=profile.voice_pref,
        preferred_voice_id=profile.preferred_voice_id,
        speech_rate=profile.speech_rate,
        language_mode=profile.language_mode,
        response_length=profile.response_length,
        sound_enabled=profile.sound_enabled,
        games_enabled=profile.games_enabled,
        tasks_enabled=profile.tasks_enabled,
        created_at=profile.created_at,
        updated_at=profile.updated_at,
    )


@router.get("/api/me/profile", response_model=ProfileResponse)
async def get_my_profile(
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> ProfileResponse:
    profile = await repo.get_profile(
        user_id=user.user_id,
        access_token=user.access_token,
        full_name=user.full_name,
        email=user.email,
    )
    return _to_profile_response(profile)


@router.patch("/api/me/profile", response_model=ProfileResponse)
async def update_my_profile(
    payload: UpdateProfileRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> ProfileResponse:
    profile = await repo.update_profile(
        user_id=user.user_id,
        access_token=user.access_token,
        full_name=payload.full_name.strip() if payload.full_name is not None else None,
        avatar_url=payload.avatar_url.strip() if payload.avatar_url is not None else None,
        preferred_language=payload.preferred_language,
        humor_enabled=payload.humor_enabled,
        voice_pref=payload.voice_pref,
        preferred_voice_id=payload.preferred_voice_id,
        speech_rate=payload.speech_rate,
        language_mode=payload.language_mode,
        response_length=payload.response_length,
        sound_enabled=payload.sound_enabled,
        games_enabled=payload.games_enabled,
        tasks_enabled=payload.tasks_enabled,
    )
    return _to_profile_response(profile)


@router.get("/api/me/insights", response_model=InsightsResponse)
async def get_my_insights(
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> InsightsResponse:
    """Aggregate privacy-safe non-clinical engagement stats from real user sessions and task logs."""
    sessions = await repo.list_sessions(
        user_id=user.user_id,
        limit=50,
        access_token=user.access_token,
    )
    mode_counter: Counter[str] = Counter()
    total_user_messages = 0
    total_assistant_messages = 0
    active_days = set()

    for s in sessions:
        if s.created_at and len(s.created_at) >= 10:
            active_days.add(s.created_at[:10])
        msgs = await repo.get_recent_messages(
            session_id=s.id,
            user_id=user.user_id,
            limit=50,
            access_token=user.access_token,
        )
        for m in msgs:
            if m.created_at and len(m.created_at) >= 10:
                active_days.add(m.created_at[:10])
            if m.role == "user":
                total_user_messages += 1
            elif m.role == "assistant":
                total_assistant_messages += 1
                mode_counter[m.mode] += 1

    tasks = await list_wellness_tasks(repo, access_token=user.access_token)
    category_map: Dict[str, str] = {t.id: t.category for t in tasks}
    for fallback in FALLBACK_WELLNESS_TASKS:
        category_map.setdefault(fallback.id, fallback.category)

    try:
        logs = await repo.list_user_task_logs(
            user_id=user.user_id,
            limit=100,
            access_token=user.access_token,
        )
    except httpx.HTTPStatusError as exc:
        logger.warning("Task logs unavailable for insights: %s", exc)
        logs = []

    tasks_completed = 0
    tasks_skipped = 0
    tasks_started = 0
    cat_counter: Counter[str] = Counter()
    notes: List[InsightNoteItem] = []

    for log in logs:
        if log.started_at and len(log.started_at) >= 10:
            active_days.add(log.started_at[:10])
        if log.status == "completed":
            tasks_completed += 1
            cat = category_map.get(log.task_id, "calm")
            cat_counter[cat] += 1
        elif log.status == "skipped":
            tasks_skipped += 1
        elif log.status == "started":
            tasks_started += 1
        if log.note and log.note.strip():
            notes.append(
                InsightNoteItem(
                    id=log.id,
                    task_id=log.task_id,
                    note=log.note.strip(),
                    created_at=log.started_at,
                )
            )

    return InsightsResponse(
        total_sessions=len(sessions),
        total_user_messages=total_user_messages,
        total_assistant_messages=total_assistant_messages,
        mode_counts=dict(mode_counter),
        tasks_completed=tasks_completed,
        tasks_skipped=tasks_skipped,
        tasks_started=tasks_started,
        completed_by_category=dict(cat_counter),
        recent_activity_days=sorted(active_days, reverse=True)[:14],
        recent_notes=notes[:10],
    )


@router.delete("/api/me/data", response_model=DeleteResponse)
async def delete_my_data(
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> DeleteResponse:
    await repo.delete_all_user_data(
        user_id=user.user_id, access_token=user.access_token
    )
    return DeleteResponse(
        deleted=True,
        detail="All sessions, messages, and conversation states deleted.",
    )
