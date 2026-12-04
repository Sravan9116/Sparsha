from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response

from app.api.deps import AuthenticatedUser, verify_supabase_jwt
from app.api.schemas import (
    TTSPreviewRequest,
    TTSSpeakRequest,
    TTSVoiceCatalogResponse,
    VoiceOptionItem,
)
from app.config.settings import Settings, get_settings
from app.tts import TTSError, get_voice_by_id, list_voice_options, synthesize_speech

router = APIRouter(tags=["tts"])


def _to_voice_item(v) -> VoiceOptionItem:
    return VoiceOptionItem(
        id=v.id,
        name=v.name,
        gender=v.gender,
        voice_type=v.voice_type,
        language=v.language,
        language_code=v.language_code,
        locale=v.locale,
        provider=v.provider,
        supports_telugu=v.supports_telugu,
        paired_telugu_voice_id=v.paired_telugu_voice_id,
        limitation_note=v.limitation_note,
        description=v.description,
    )


def _audio_response(result) -> Response:
    headers = {
        "Cache-Control": "no-store",
        "X-Sparsha-Voice-Used": result.voice_id_used,
        "X-Sparsha-Voice-Requested": result.requested_voice_id,
        "X-Sparsha-TTS-Provider": result.provider,
        "X-Sparsha-TTS-Fallback": "true" if result.fallback_used else "false",
    }
    if result.fallback_reason:
        headers["X-Sparsha-TTS-Fallback-Reason"] = result.fallback_reason
    return Response(content=result.audio_bytes, media_type=result.content_type, headers=headers)


@router.get("/api/tts/voices", response_model=TTSVoiceCatalogResponse)
async def get_tts_voices() -> TTSVoiceCatalogResponse:
    voices = [_to_voice_item(v) for v in list_voice_options()]
    return TTSVoiceCatalogResponse(voices=voices)


@router.post("/api/tts/preview")
async def preview_tts_voice(
    payload: TTSPreviewRequest,
    settings: Settings = Depends(get_settings),
) -> Response:
    """Synthesize a fixed, safe short preview sample for a selected voice (no arbitrary text)."""
    voice = get_voice_by_id(payload.voice_id)
    sample_text = (
        voice.preview_text_te
        if payload.language == "te"
        else voice.preview_text_en
    )
    try:
        result = await synthesize_speech(
            text=sample_text,
            voice_id=voice.id,
            speed=payload.speed,
            language_hint=payload.language,
            settings=settings,
        )
        return _audio_response(result)
    except TTSError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
            headers={"X-Sparsha-TTS-Fallback": "browser", "X-Sparsha-Error-Code": exc.error_code},
        ) from exc


@router.post("/api/tts/speak")
async def speak_tts_text(
    payload: TTSSpeakRequest,
    _user: AuthenticatedUser = Depends(verify_supabase_jwt),
    settings: Settings = Depends(get_settings),
) -> Response:
    """Synthesize natural AI companion speech for an authenticated user."""
    try:
        result = await synthesize_speech(
            text=payload.text,
            voice_id=payload.voice_id,
            speed=payload.speed,
            language_hint=payload.language,
            settings=settings,
        )
        return _audio_response(result)
    except TTSError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
            headers={"X-Sparsha-TTS-Fallback": "browser", "X-Sparsha-Error-Code": exc.error_code},
        ) from exc
