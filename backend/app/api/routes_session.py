from __future__ import annotations

import asyncio
from fastapi import APIRouter, Body, Depends, HTTPException, status

from app.api.deps import AuthenticatedUser, get_repository, verify_supabase_jwt
from app.api.schemas import (
    CreateSessionRequest,
    DeleteResponse,
    MessageItem,
    SessionCreateResponse,
    SessionHistoryResponse,
    SessionListResponse,
    SessionPreferenceResponse,
    SessionSummaryItem,
    UpdatePreferenceRequest,
)
from app.db.repositories import Repository
from app.games.session_engine import game_session_manager

router = APIRouter(tags=["session"])


def _welcome_message(language: str, full_name: str = "") -> str:
    first = full_name.strip().split(" ")[0] if full_name.strip() else ""
    if language == "te":
        greeting = f"{first} గారు, " if first else ""
        return (
            f"నమస్కారం {greeting}నేను స్పర్శ, మీ AI శ్రేయోభిలాషి సహాయకుడిని. "
            "ఈ రోజు ఎలా గడిచింది—మనసులో ఉన్నది ఏదైనా పంచుకోవాలనుకుంటున్నారా?"
        )
    greeting = f" {first}" if first else ""
    return (
        f"Hi{greeting}—I'm Sparsha, your AI wellness companion. "
        "I'm here to listen at your pace; how are things feeling for you today?"
    )


@router.get("/api/sessions", response_model=SessionListResponse)
async def list_my_sessions(
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> SessionListResponse:
    sessions = await repo.list_sessions(
        user_id=user.user_id,
        limit=10,
        access_token=user.access_token,
    )

    async def _summarize(s):
        state, recent = await asyncio.gather(
            repo.get_session_state(
                session_id=s.id, user_id=user.user_id, access_token=user.access_token
            ),
            repo.get_recent_messages(
                session_id=s.id, user_id=user.user_id, limit=5, access_token=user.access_token
            ),
        )
        user_msg = next((m.content for m in recent if m.role == "user"), None)
        preview = (user_msg or (recent[-1].content if recent else "New conversation"))[:90]
        return SessionSummaryItem(
            session_id=s.id,
            current_mode=state.current_mode if state else "LISTENING",
            preview=preview,
            created_at=s.created_at,
        )

    summaries = list(await asyncio.gather(*(_summarize(s) for s in sessions)))
    return SessionListResponse(sessions=summaries)


@router.post(
    "/api/session",
    response_model=SessionCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_session(
    payload: CreateSessionRequest = Body(default_factory=CreateSessionRequest),
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> SessionCreateResponse:
    session, state, profile = await repo.create_session(
        user_id=user.user_id,
        access_token=user.access_token,
        language=payload.language,
        humor_enabled=payload.humor_enabled,
        full_name=user.full_name,
        email=user.email,
    )
    welcome = _welcome_message(profile.preferred_language, profile.full_name)
    await repo.add_message(
        session_id=session.id,
        role="assistant",
        content=welcome,
        mode=state.current_mode,
        access_token=user.access_token,
    )
    return SessionCreateResponse(
        session_id=session.id,
        current_mode=state.current_mode,
        preferred_language=profile.preferred_language,
        humor_enabled=profile.humor_enabled,
        welcome_message=welcome,
        created_at=session.created_at,
    )


@router.get("/api/session/{session_id}/messages", response_model=SessionHistoryResponse)
async def get_session_messages(
    session_id: str,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> SessionHistoryResponse:
    session = await repo.get_session(
        session_id=session_id, user_id=user.user_id, access_token=user.access_token
    )
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found.",
        )
    state, msgs = await asyncio.gather(
        repo.get_session_state(
            session_id=session_id, user_id=user.user_id, access_token=user.access_token
        ),
        repo.get_recent_messages(
            session_id=session_id,
            user_id=user.user_id,
            limit=50,
            access_token=user.access_token,
        ),
    )
    return SessionHistoryResponse(
        session_id=session_id,
        current_mode=state.current_mode if state else "LISTENING",
        interaction_preference=state.interaction_preference if state else "none",
        humor_rejected=state.humor_rejected if state else False,
        messages=[
            MessageItem(
                id=m.id,
                role=m.role,
                content=m.content,
                mode=m.mode,
                created_at=m.created_at,
            )
            for m in msgs
        ],
    )


@router.delete("/api/session/{session_id}", response_model=DeleteResponse)
async def delete_session(
    session_id: str,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> DeleteResponse:
    deleted = await repo.delete_session(
        session_id=session_id, user_id=user.user_id, access_token=user.access_token
    )
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found.",
        )
    game_session_manager.clear_session(session_id)
    return DeleteResponse(deleted=True, detail=f"Session {session_id} deleted.")


@router.patch(
    "/api/session/{session_id}/preference",
    response_model=SessionPreferenceResponse,
)
async def update_session_preference(
    session_id: str,
    payload: UpdatePreferenceRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> SessionPreferenceResponse:
    session = await repo.get_session(
        session_id=session_id, user_id=user.user_id, access_token=user.access_token
    )
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found.",
        )

    state = await repo.get_session_state(
        session_id=session_id, user_id=user.user_id, access_token=user.access_token
    )
    profile = await repo.get_profile(
        user_id=user.user_id,
        access_token=user.access_token,
        full_name=user.full_name,
        email=user.email,
    )

    if state and state.current_mode == "SAFETY" and payload.mode and payload.mode != "SAFETY":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="SAFETY mode is terminal for this session. Start a new session to resume normal chat.",
        )

    if payload.preferred_language is not None or payload.humor_enabled is not None:
        profile = await repo.update_profile(
            user_id=user.user_id,
            access_token=user.access_token,
            preferred_language=payload.preferred_language,
            humor_enabled=payload.humor_enabled,
        )

    next_mode = payload.mode or (state.current_mode if state else "LISTENING")
    next_pref = payload.interaction_preference or (
        state.interaction_preference if state else "none"
    )
    next_humor_rejected = state.humor_rejected if state else False

    if payload.mode in ("PLAYFUL", "ENGAGEMENT") or payload.humor_enabled is True:
        next_humor_rejected = False
        if payload.mode in ("PLAYFUL", "ENGAGEMENT"):
            next_pref = "welcomes_humor"
    elif payload.humor_enabled is False:
        next_humor_rejected = True
        if next_mode in ("PLAYFUL", "ENGAGEMENT"):
            next_mode = "LISTENING"

    updated = await repo.update_session_state(
        session_id=session_id,
        user_id=user.user_id,
        current_mode=next_mode,
        interaction_preference=next_pref,
        humor_rejected=next_humor_rejected,
        access_token=user.access_token,
    )

    return SessionPreferenceResponse(
        session_id=session_id,
        current_mode=updated.current_mode,
        interaction_preference=updated.interaction_preference,
        humor_rejected=updated.humor_rejected,
        humor_enabled=profile.humor_enabled,
        preferred_language=profile.preferred_language,
    )
