from __future__ import annotations

import base64
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
import httpx
from pydantic import BaseModel, Field

from app.api.deps import AuthenticatedUser, verify_supabase_jwt
from app.config.logging_config import logger
from app.config.settings import Settings, get_settings
from app.llm.provider import (
    _extract_gemini_parts_text,
    _extract_upstream_error_detail,
    _get_pooled_llm_client,
    _is_httpx_mocked,
    _map_http_status_error,
)

router = APIRouter(tags=["speech"])

ALLOWED_AUDIO_MIME_PREFIXES = (
    "audio/webm",
    "audio/ogg",
    "audio/mp4",
    "audio/mpeg",
    "audio/wav",
    "audio/aac",
)


class TranscribeRequest(BaseModel):
    audio_base64: str = Field(..., min_length=16, max_length=4_000_000)
    mime_type: str = Field(default="audio/webm", min_length=5, max_length=64)
    language: Literal["en", "te", "auto"] = "auto"


class TranscribeResponse(BaseModel):
    transcript: str
    provider: str


@router.post("/api/speech/transcribe", response_model=TranscribeResponse)
async def transcribe_ephemeral_audio(
    payload: TranscribeRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
    settings: Settings = Depends(get_settings),
) -> TranscribeResponse:
    """Ephemerally transcribe short voice audio via Gemini (zero audio saved or logged)."""
    base_mime = payload.mime_type.split(";")[0].strip().lower()
    if not any(base_mime.startswith(p) for p in ALLOWED_AUDIO_MIME_PREFIXES):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Unsupported audio format for speech recognition.",
        )

    try:
        decoded = base64.b64decode(payload.audio_base64, validate=True)
        if not decoded or len(decoded) > 3_000_000:
            raise ValueError("Invalid audio byte length")
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Malformed audio data.",
        ) from None

    if settings.llm_provider.strip().lower() != "gemini" or not settings.llm_api_key.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Backend speech fallback requires Gemini LLM_API_KEY configuration.",
            headers={"X-Sparsha-Error-Code": "llm_not_configured"},
        )

    lang_hint = (
        "Telugu (తెలుగు)"
        if payload.language == "te"
        else ("English" if payload.language == "en" else "English or Telugu")
    )
    req_body = {
        "systemInstruction": {
            "parts": [
                {
                    "text": (
                        f"Transcribe the spoken audio accurately in {lang_hint}. "
                        "Output ONLY the transcribed words with punctuation. "
                        "If silence or noise only, return an empty string."
                    )
                }
            ]
        },
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "inlineData": {
                            "mimeType": base_mime,
                            "data": payload.audio_base64,
                        }
                    },
                    {"text": "Transcribe this voice message accurately."},
                ],
            }
        ],
        "generationConfig": {"temperature": 0.0, "maxOutputTokens": 256},
    }
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.llm_model}:generateContent"
    )
    try:
        if _is_httpx_mocked():
            async with httpx.AsyncClient(timeout=settings.llm_timeout_seconds) as client:
                resp = await client.post(
                    url,
                    headers={"x-goog-api-key": settings.llm_api_key, "Content-Type": "application/json"},
                    json=req_body,
                )
        else:
            client = _get_pooled_llm_client(settings.llm_timeout_seconds)
            resp = await client.post(
                url,
                headers={"x-goog-api-key": settings.llm_api_key, "Content-Type": "application/json"},
                json=req_body,
            )
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Speech transcription timed out.") from None
    except httpx.HTTPError:
        raise HTTPException(status_code=503, detail="Could not reach speech transcription service.") from None
    finally:
        # Immediately release ephemeral audio references without disk persistence
        del decoded

    if resp.status_code >= 400:
        detail = _extract_upstream_error_detail(resp)
        err = _map_http_status_error("Gemini", resp.status_code, detail)
        raise HTTPException(
            status_code=err.http_status,
            detail=str(err),
            headers={"X-Sparsha-Error-Code": err.error_code},
        )

    data = resp.json()
    candidates = data.get("candidates") or []
    transcript = ""
    if candidates:
        parts = candidates[0].get("content", {}).get("parts", [])
        transcript = _extract_gemini_parts_text(parts).strip()

    logger.info(
        "Ephemeral speech transcribe | user=%s bytes_ok=true model=%s chars=%d",
        user.user_id[:8],
        settings.llm_model,
        len(transcript),
    )
    return TranscribeResponse(transcript=transcript, provider="gemini")
