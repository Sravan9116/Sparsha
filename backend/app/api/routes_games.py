from __future__ import annotations

from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import AuthenticatedUser, get_repository, verify_supabase_jwt
from app.api.schemas import (
    ActiveGameStatePayload,
    GameActionRequest,
    GameActionResponse,
    GamePayload,
    GameStartRequest,
)
from app.db.repositories import Repository
from app.games.library import game_to_dict, get_random_approved_game
from app.games.session_engine import game_session_manager

router = APIRouter(tags=["games"])


@router.get("/api/games/random", response_model=GamePayload)
async def get_random_game(
    type: Optional[
        Literal[
            "would_you_rather",
            "emoji_guess",
            "riddle",
            "joke",
            "word_game",
            "word_chain",
            "guess_the_word",
            "memory_challenge",
            "trivia",
            "quick_quiz",
        ]
    ] = Query(default=None),
    language: Literal["en", "te"] = Query(default="en"),
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> GamePayload:
    game = await get_random_approved_game(
        repo=repo,
        language=language,
        game_type=type,
        access_token=user.access_token,
    )
    if game is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No approved games found for the requested filter.",
        )
    return GamePayload(**game_to_dict(game))  # type: ignore[arg-type]


@router.get("/api/session/{session_id}/game", response_model=Optional[ActiveGameStatePayload])
async def get_session_game_state(
    session_id: str,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> Optional[ActiveGameStatePayload]:
    session = await repo.get_session(
        session_id=session_id, user_id=user.user_id, access_token=user.access_token
    )
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    state = game_session_manager.get_state(session_id)
    if state is None:
        return None
    return ActiveGameStatePayload(**state.to_payload())


@router.post("/api/session/{session_id}/game/start", response_model=GameActionResponse)
async def start_session_game(
    session_id: str,
    payload: GameStartRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> GameActionResponse:
    session = await repo.get_session(
        session_id=session_id, user_id=user.user_id, access_token=user.access_token
    )
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    session_state = await repo.get_session_state(
        session_id=session_id, user_id=user.user_id, access_token=user.access_token
    )
    if session_state and session_state.current_mode == "SAFETY":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Games remain paused while safety support is active.",
        )

    active = await game_session_manager.start_game(
        repo=repo,
        session_id=session_id,
        language=payload.language,
        game_type=payload.game_type,
        difficulty=payload.difficulty,
        access_token=user.access_token,
    )
    intro = game_session_manager.format_intro_message(active, payload.language)
    await repo.save_turn_atomic(
        session_id=session_id,
        user_id=user.user_id,
        user_message=f"Start {active.title}",
        assistant_reply=intro,
        mode="ENGAGEMENT",
        interaction_preference="welcomes_humor",
        humor_rejected=False,
        access_token=user.access_token,
    )
    return GameActionResponse(
        reply=intro,
        mode="ENGAGEMENT",
        active_game=ActiveGameStatePayload(**active.to_payload()),
    )


@router.post("/api/session/{session_id}/game/action", response_model=GameActionResponse)
async def handle_session_game_action(
    session_id: str,
    payload: GameActionRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> GameActionResponse:
    session = await repo.get_session(
        session_id=session_id, user_id=user.user_id, access_token=user.access_token
    )
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")

    reply, active = await game_session_manager.process_action(
        repo=repo,
        session_id=session_id,
        action=payload.action,
        answer_text=payload.answer,
        language=payload.language,
        access_token=user.access_token,
    )
    next_mode = "NORMAL" if active.status == "exited" else "ENGAGEMENT"
    user_label = (
        payload.answer.strip()
        if payload.action == "answer" and payload.answer
        else f"[game:{payload.action}]"
    )
    await repo.save_turn_atomic(
        session_id=session_id,
        user_id=user.user_id,
        user_message=user_label,
        assistant_reply=reply,
        mode=next_mode,
        interaction_preference="none" if active.status == "exited" else "welcomes_humor",
        humor_rejected=False,
        access_token=user.access_token,
    )
    return GameActionResponse(
        reply=reply,
        mode=next_mode,
        active_game=ActiveGameStatePayload(**active.to_payload()),
    )
