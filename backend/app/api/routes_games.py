from __future__ import annotations

from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import AuthenticatedUser, get_repository, verify_supabase_jwt
from app.api.schemas import GamePayload
from app.db.repositories import Repository
from app.games.library import game_to_dict, get_random_approved_game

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
