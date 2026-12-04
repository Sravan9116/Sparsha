from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import AuthenticatedUser, get_repository, verify_supabase_jwt
from app.api.schemas import DeleteResponse, ProfileResponse, UpdateProfileRequest
from app.db.repositories import Repository

router = APIRouter(tags=["user"])


@router.get("/api/me/profile", response_model=ProfileResponse)
async def get_my_profile(
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> ProfileResponse:
    profile = await repo.get_profile(user_id=user.user_id, access_token=user.access_token)
    return ProfileResponse(
        id=profile.id,
        preferred_language=profile.preferred_language,
        humor_enabled=profile.humor_enabled,
        voice_pref=profile.voice_pref,
    )


@router.patch("/api/me/profile", response_model=ProfileResponse)
async def update_my_profile(
    payload: UpdateProfileRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    repo: Repository = Depends(get_repository),
) -> ProfileResponse:
    profile = await repo.update_profile(
        user_id=user.user_id,
        access_token=user.access_token,
        preferred_language=payload.preferred_language,
        humor_enabled=payload.humor_enabled,
        voice_pref=payload.voice_pref,
    )
    return ProfileResponse(
        id=profile.id,
        preferred_language=profile.preferred_language,
        humor_enabled=profile.humor_enabled,
        voice_pref=profile.voice_pref,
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
        detail="All sessions, messages, states, and profile preferences deleted.",
    )
