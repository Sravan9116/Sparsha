from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_llm
from app.api.schemas import HealthResponse
from app.config.settings import Settings, get_settings
from app.llm.provider import LLMError, LLMNotConfiguredError, LLMProvider

router = APIRouter(tags=["health"])


@router.get("/api/health", response_model=HealthResponse)
async def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    return HealthResponse(
        status="ok",
        version=settings.app_version,
        fixed_style=settings.fixed_style,
        llm_provider=settings.llm_provider,
        llm_model=settings.llm_model,
        llm_configured=settings.llm_configured,
        llm_config_error=settings.llm_config_error,
        tts_provider=settings.tts_provider,
        supabase_configured=settings.supabase_configured,
    )


@router.get("/api/health/llm")
async def verify_llm_connectivity(
    settings: Settings = Depends(get_settings),
    llm_provider: LLMProvider | None = Depends(get_llm),
) -> dict:
    """Verify configured LLM API key, model, and live upstream reachability without leaking secrets."""
    if llm_provider is None:
        detail = settings.llm_config_error or "LLM_API_KEY is missing in backend/.env."
        raise HTTPException(
            status_code=503,
            detail=detail,
            headers={"X-Sparsha-Error-Code": "llm_not_configured"},
        )
    try:
        verifier = getattr(llm_provider, "verify_connectivity", None)
        if callable(verifier):
            return await verifier()
        reply = await llm_provider.generate_text(
            system_prompt="Reply with only the single word ok.",
            messages=[{"role": "user", "content": "ping"}],
            temperature=0.0,
            max_tokens=32,
        )
        return {
            "ok": True,
            "provider": settings.llm_provider,
            "model": settings.llm_model,
            "sample": reply[:24],
        }
    except LLMNotConfiguredError as exc:
        raise HTTPException(
            status_code=503,
            detail=str(exc),
            headers={"X-Sparsha-Error-Code": exc.error_code},
        ) from exc
    except LLMError as exc:
        raise HTTPException(
            status_code=exc.http_status,
            detail=str(exc),
            headers={"X-Sparsha-Error-Code": exc.error_code},
        ) from exc
