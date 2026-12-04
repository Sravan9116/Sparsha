from __future__ import annotations

from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import AuthenticatedUser, get_repository, verify_supabase_jwt
from app.api.schemas import (
    TaskActionRequest,
    TaskHistoryResponse,
    UserTaskLogItem,
    WellnessTaskPayload,
    WellnessTasksListResponse,
)
from app.config.logging_config import logger
from app.db.repositories import Repository
from app.tasks import FALLBACK_WELLNESS_TASKS, list_wellness_tasks, task_to_dict

router = APIRouter(tags=["tasks"])

_VALID_TASK_IDS = {t.id for t in FALLBACK_WELLNESS_TASKS}


def _to_log_item(log) -> UserTaskLogItem:
    return UserTaskLogItem(
        id=log.id,
        user_id=log.user_id,
        task_id=log.task_id,
        status=log.status,  # type: ignore[arg-type]
        note=log.note,
        duration_spent_seconds=log.duration_spent_seconds,
        started_at=log.started_at,
        completed_at=log.completed_at,
        updated_at=log.updated_at,
    )


@router.get("/api/tasks", response_model=WellnessTasksListResponse)
async def get_wellness_tasks(
    language: Literal["en", "te"] = Query(default="en"),
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> WellnessTasksListResponse:
    tasks = await list_wellness_tasks(repo, access_token=user.access_token)
    try:
        logs = await repo.list_user_task_logs(
            user_id=user.user_id,
            limit=25,
            access_token=user.access_token,
        )
    except httpx.HTTPStatusError as exc:
        logger.warning("Task logs query unavailable (apply 006_voice_prefs_and_tasks.sql): %s", exc)
        logs = []
    return WellnessTasksListResponse(
        tasks=[WellnessTaskPayload(**task_to_dict(t, language=language)) for t in tasks],  # type: ignore[arg-type]
        recent_logs=[_to_log_item(item) for item in logs],
    )


@router.get("/api/tasks/history", response_model=TaskHistoryResponse)
async def get_task_history(
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> TaskHistoryResponse:
    try:
        logs = await repo.list_user_task_logs(
            user_id=user.user_id,
            limit=50,
            access_token=user.access_token,
        )
    except httpx.HTTPStatusError as exc:
        logger.warning("Task history query failed: %s", exc)
        logs = []
    return TaskHistoryResponse(logs=[_to_log_item(item) for item in logs])


@router.post("/api/tasks/{task_id}/log", response_model=UserTaskLogItem)
async def log_task_action(
    task_id: str,
    payload: TaskActionRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> UserTaskLogItem:
    tasks = await list_wellness_tasks(repo, access_token=user.access_token)
    known_ids = {t.id for t in tasks} | _VALID_TASK_IDS
    if task_id not in known_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Wellness task not found.",
        )

    try:
        record = await repo.upsert_user_task_log(
            user_id=user.user_id,
            task_id=task_id,
            status=payload.status,
            log_id=payload.log_id,
            note=payload.note.strip() if payload.note else None,
            duration_spent_seconds=payload.duration_spent_seconds,
            access_token=user.access_token,
        )
    except httpx.HTTPStatusError as exc:
        if exc.response is not None and exc.response.status_code in (400, 404):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Supabase migration 006_voice_prefs_and_tasks.sql must be applied before saving task history.",
            ) from exc
        raise
    return _to_log_item(record)
