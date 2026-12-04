from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Dict, List, Optional

import edge_tts
import httpx

from app.config.settings import Settings

_TELUGU_CHAR_RE = re.compile(r"[\u0C00-\u0C7F]")
_MARKDOWN_NOISE_RE = re.compile(r"[`*_~#>]+")
_MULTI_SPACE_RE = re.compile(r"\s+")


class TTSError(Exception):
    """Typed error raised when backend neural TTS synthesis fails."""

    def __init__(self, message: str, status_code: int = 503, error_code: str = "tts_unavailable") -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code


@dataclass(frozen=True)
class VoiceOption:
    id: str
    name: str
    gender: str  # "female" | "male"
    voice_type: str  # "Female Voice" | "Male Voice"
    language: str
    language_code: str  # "en" | "te"
    locale: str
    provider: str
    supports_telugu: bool
    paired_telugu_voice_id: str
    limitation_note: Optional[str]
    description: str
    preview_text_en: str
    preview_text_te: str


@dataclass(frozen=True)
class TTSResult:
    audio_bytes: bytes
    content_type: str
    voice_id_used: str
    requested_voice_id: str
    fallback_used: bool
    fallback_reason: Optional[str] = None
    provider: str = "edge"


DEFAULT_VOICE_ID = "en-IN-NeerjaExpressiveNeural"

VOICE_CATALOG: List[VoiceOption] = [
    VoiceOption(
        id="en-IN-NeerjaExpressiveNeural",
        name="Neerja (Warm Expressive)",
        gender="female",
        voice_type="Female Voice",
        language="English (India)",
        language_code="en",
        locale="en-IN",
        provider="edge-neural",
        supports_telugu=False,
        paired_telugu_voice_id="te-IN-ShrutiNeural",
        limitation_note="English voice only. Switch to Shruti (Female Telugu) for native Telugu speech.",
        description="Warm, natural Indian English female voice with gentle conversational pacing.",
        preview_text_en="Hey! It is really nice to hear from you. Take your time.",
        preview_text_te="నమస్కారం! నేను స్పర్శ. నెమ్మదిగా మీ మనసులోని మాట చెప్పండి.",
    ),
    VoiceOption(
        id="en-IN-PrabhatNeural",
        name="Prabhat (Calm Clear)",
        gender="male",
        voice_type="Male Voice",
        language="English (India)",
        language_code="en",
        locale="en-IN",
        provider="edge-neural",
        supports_telugu=False,
        paired_telugu_voice_id="te-IN-MohanNeural",
        limitation_note="English voice only. Switch to Mohan (Male Telugu) for native Telugu speech.",
        description="Steady, grounded Indian English male voice suited for calm support.",
        preview_text_en="I am right here with you. How has your day felt so far?",
        preview_text_te="నమస్కారం! నేను ఇక్కడ ఉన్నాను. ఈ రోజు ఎలా గడిచింది?",
    ),
    VoiceOption(
        id="en-US-AvaNeural",
        name="Ava (Soft Natural)",
        gender="female",
        voice_type="Female Voice",
        language="English (US)",
        language_code="en",
        locale="en-US",
        provider="edge-neural",
        supports_telugu=False,
        paired_telugu_voice_id="te-IN-ShrutiNeural",
        limitation_note="English voice only. Switch to Shruti (Female Telugu) for Telugu conversations.",
        description="Smooth, expressive conversational female voice with crisp clarity.",
        preview_text_en="Want to take a quiet breath together, or just talk it out?",
        preview_text_te="నమస్కారం! కాసేపు ప్రశాంతంగా మాట్లాడుకుందామా?",
    ),
    VoiceOption(
        id="en-US-AndrewNeural",
        name="Andrew (Warm Natural)",
        gender="male",
        voice_type="Male Voice",
        language="English (US)",
        language_code="en",
        locale="en-US",
        provider="edge-neural",
        supports_telugu=False,
        paired_telugu_voice_id="te-IN-MohanNeural",
        limitation_note="English voice only. Switch to Mohan (Male Telugu) for Telugu conversations.",
        description="Warm, relaxed conversational male voice with natural intonation.",
        preview_text_en="No rush at all. Say whatever feels easiest right now.",
        preview_text_te="పరవాలేదు, మీకు సౌకర్యంగా ఉన్నప్పుడు చెప్పండి.",
    ),
    VoiceOption(
        id="en-GB-SoniaNeural",
        name="Sonia (Gentle Studio)",
        gender="female",
        voice_type="Female Voice",
        language="English (UK)",
        language_code="en",
        locale="en-GB",
        provider="edge-neural",
        supports_telugu=False,
        paired_telugu_voice_id="te-IN-ShrutiNeural",
        limitation_note="English voice only. Switch to Shruti (Female Telugu) for Telugu conversations.",
        description="Clear, reassuring British English female voice.",
        preview_text_en="That sounds tiring. Want to share what happened?",
        preview_text_te="నమస్కారం! ఈ రోజు ఏమైందో చెబుతారా?",
    ),
    VoiceOption(
        id="en-GB-RyanNeural",
        name="Ryan (Calm Studio)",
        gender="male",
        voice_type="Male Voice",
        language="English (UK)",
        language_code="en",
        locale="en-GB",
        provider="edge-neural",
        supports_telugu=False,
        paired_telugu_voice_id="te-IN-MohanNeural",
        limitation_note="English voice only. Switch to Mohan (Male Telugu) for Telugu conversations.",
        description="Soft-spoken, even-toned British English male voice.",
        preview_text_en="One step at a time. Want a small game or just a quiet pause?",
        preview_text_te="నెమ్మదిగా ఒక అడుగు వేద్దాం. కాసేపు విశ్రాంతి తీసుకుంటారా?",
    ),
    VoiceOption(
        id="te-IN-ShrutiNeural",
        name="Shruti (Native Telugu)",
        gender="female",
        voice_type="Female Voice",
        language="Telugu (India)",
        language_code="te",
        locale="te-IN",
        provider="edge-neural",
        supports_telugu=True,
        paired_telugu_voice_id="te-IN-ShrutiNeural",
        limitation_note=None,
        description="Natural Telugu neural female voice; also pronounces mixed English phrases.",
        preview_text_en="నమస్కారం! నేను స్పర్శ. ఈ రోజు ఎలా ఉందో చెబుతారా?",
        preview_text_te="నమస్కారం! నేను స్పర్శ. ఈ రోజు ఎలా ఉందో చెబుతారా?",
    ),
    VoiceOption(
        id="te-IN-MohanNeural",
        name="Mohan (Native Telugu)",
        gender="male",
        voice_type="Male Voice",
        language="Telugu (India)",
        language_code="te",
        locale="te-IN",
        provider="edge-neural",
        supports_telugu=True,
        paired_telugu_voice_id="te-IN-MohanNeural",
        limitation_note=None,
        description="Warm Telugu neural male voice; also pronounces mixed English phrases.",
        preview_text_en="హలో! నేను మీతోనే ఉన్నాను. నెమ్మదిగా మాట్లాడుకుందాం.",
        preview_text_te="హలో! నేను మీతోనే ఉన్నాను. నెమ్మదిగా మాట్లాడుకుందాం.",
    ),
]

_VOICE_MAP: Dict[str, VoiceOption] = {v.id: v for v in VOICE_CATALOG}


def list_voice_options() -> List[VoiceOption]:
    return list(VOICE_CATALOG)


def get_voice_by_id(voice_id: Optional[str]) -> VoiceOption:
    if voice_id and voice_id in _VOICE_MAP:
        return _VOICE_MAP[voice_id]
    return _VOICE_MAP[DEFAULT_VOICE_ID]


def contains_telugu_script(text: str) -> bool:
    return bool(_TELUGU_CHAR_RE.search(text or ""))


def clean_text_for_tts(text: str) -> str:
    """Normalize markdown/formatting so TTS speaks smoothly without clipped or robotic artifacts."""
    cleaned = _MARKDOWN_NOISE_RE.sub("", text or "")
    cleaned = cleaned.replace("—", ", ").replace("–", ", ")
    cleaned = cleaned.replace("\n", ". ")
    cleaned = re.sub(r"\.\.+", ".", cleaned)
    cleaned = _MULTI_SPACE_RE.sub(" ", cleaned).strip()
    return cleaned


def _format_edge_rate(speed: float) -> str:
    clamped = max(0.70, min(1.40, float(speed)))
    pct = round((clamped - 1.0) * 100)
    return f"+{pct}%" if pct >= 0 else f"{pct}%"


def resolve_effective_voice(
    requested_voice_id: Optional[str],
    text: str,
    language_hint: Optional[str] = None,
) -> tuple[VoiceOption, bool, Optional[str]]:
    requested = get_voice_by_id(requested_voice_id)
    needs_telugu = contains_telugu_script(text) or language_hint == "te"
    if needs_telugu and not requested.supports_telugu:
        paired = get_voice_by_id(requested.paired_telugu_voice_id)
        reason = (
            f"{requested.name} does not support Telugu script; "
            f"switched temporarily to {paired.name} for natural Telugu speech."
        )
        return paired, True, reason
    return requested, False, None


async def _synthesize_edge_tts(text: str, voice_id: str, speed: float) -> bytes:
    rate = _format_edge_rate(speed)
    comm = edge_tts.Communicate(text=text, voice=voice_id, rate=rate)
    audio = bytearray()
    async for chunk in comm.stream():
        if chunk.get("type") == "audio":
            audio.extend(chunk["data"])
    if not audio:
        raise TTSError(f"Edge TTS returned empty audio for voice {voice_id}.")
    return bytes(audio)


async def _synthesize_openai_tts(
    text: str,
    voice: VoiceOption,
    speed: float,
    settings: Settings,
) -> bytes:
    if not settings.tts_api_key.strip():
        raise TTSError("TTS_API_KEY is not configured for OpenAI TTS.", status_code=503, error_code="tts_not_configured")
    openai_voice = "coral" if voice.gender == "female" else "ash"
    base_url = (settings.tts_base_url or "https://api.openai.com/v1").rstrip("/")
    async with httpx.AsyncClient(timeout=settings.tts_timeout_seconds) as client:
        resp = await client.post(
            f"{base_url}/audio/speech",
            headers={
                "Authorization": f"Bearer {settings.tts_api_key.strip()}",
                "Content-Type": "application/json",
            },
            json={
                "model": settings.tts_model or "gpt-4o-mini-tts",
                "voice": openai_voice,
                "input": text,
                "speed": max(0.70, min(1.40, float(speed))),
                "response_format": "mp3",
            },
        )
        resp.raise_for_status()
        if not resp.content:
            raise TTSError("OpenAI TTS returned empty audio.")
        return resp.content


async def synthesize_speech(
    text: str,
    voice_id: Optional[str],
    speed: float = 1.0,
    language_hint: Optional[str] = None,
    settings: Optional[Settings] = None,
) -> TTSResult:
    cleaned = clean_text_for_tts(text)
    if not cleaned:
        raise TTSError("No speakable text provided.", status_code=422, error_code="tts_empty_text")

    effective_voice, fallback_used, fallback_reason = resolve_effective_voice(
        requested_voice_id=voice_id,
        text=cleaned,
        language_hint=language_hint,
    )

    provider = (settings.tts_provider if settings else "edge").strip().lower()
    if provider == "openai" and settings and settings.tts_api_key.strip() and not contains_telugu_script(cleaned):
        try:
            audio = await _synthesize_openai_tts(cleaned, effective_voice, speed, settings)
            return TTSResult(
                audio_bytes=audio,
                content_type="audio/mpeg",
                voice_id_used=effective_voice.id,
                requested_voice_id=get_voice_by_id(voice_id).id,
                fallback_used=fallback_used,
                fallback_reason=fallback_reason,
                provider="openai",
            )
        except Exception:
            # Automatic neural fallback to Edge TTS if optional OpenAI TTS fails
            fallback_used = True
            fallback_reason = fallback_reason or "Primary TTS provider unavailable; used Edge neural voice."

    try:
        audio = await _synthesize_edge_tts(cleaned, effective_voice.id, speed)
        return TTSResult(
            audio_bytes=audio,
            content_type="audio/mpeg",
            voice_id_used=effective_voice.id,
            requested_voice_id=get_voice_by_id(voice_id).id,
            fallback_used=fallback_used,
            fallback_reason=fallback_reason,
            provider="edge",
        )
    except Exception as exc:
        raise TTSError(
            f"Neural TTS synthesis failed ({type(exc).__name__}): {exc}",
            status_code=503,
            error_code="tts_synthesis_failed",
        ) from exc
