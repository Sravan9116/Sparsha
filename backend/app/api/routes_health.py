from fastapi import APIRouter, Depends

from app.api.schemas import HealthResponse
from app.config.settings import Settings, get_settings

router = APIRouter(tags=["health"])


@router.get("/api/health", response_model=HealthResponse)
async def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    return HealthResponse(
        status="ok",
        version=settings.app_version,
        fixed_style=settings.fixed_style,
        llm_provider=settings.llm_provider,
        llm_configured=settings.llm_configured,
        supabase_configured=settings.supabase_configured,
    )
