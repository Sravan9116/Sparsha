from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class CreateSessionRequest(BaseModel):
    language: Optional[Literal["en", "te"]] = None
    humor_enabled: Optional[bool] = None


class SessionCreateResponse(BaseModel):
    session_id: str
    current_mode: str
    preferred_language: str
    humor_enabled: bool
    welcome_message: str
    created_at: str


class MessageItem(BaseModel):
    id: str
    role: str
    content: str
    mode: str
    created_at: str


class SessionHistoryResponse(BaseModel):
    session_id: str
    current_mode: str
    interaction_preference: str
    humor_rejected: bool
    messages: List[MessageItem]


class UpdatePreferenceRequest(BaseModel):
    mode: Optional[
        Literal["LISTENING", "COMFORT", "PLAYFUL", "GUIDANCE", "QUIET", "NORMAL"]
    ] = None
    interaction_preference: Optional[
        Literal["wants_space", "wants_advice", "wants_to_vent", "welcomes_humor", "none"]
    ] = None
    humor_enabled: Optional[bool] = None
    preferred_language: Optional[Literal["en", "te"]] = None


class SessionPreferenceResponse(BaseModel):
    session_id: str
    current_mode: str
    interaction_preference: str
    humor_rejected: bool
    humor_enabled: bool
    preferred_language: str


class ChatRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1, max_length=2000)
    language: Literal["en", "te"] = "en"
    input_type: Literal["voice", "text"] = "text"


class CrisisResourceItem(BaseModel):
    id: str
    name: str
    number: str
    tel_uri: str
    description: str
    hours: str
    alternate_number: Optional[str] = None


class GamePayload(BaseModel):
    id: str
    game_type: str
    language: str
    content: Dict[str, Any]


class ChatResponse(BaseModel):
    reply: str
    mode: str
    game: Optional[GamePayload] = None
    safety_level: Literal["none", "moderate", "high"]
    show_help_card: bool
    crisis_resources: List[CrisisResourceItem] = Field(default_factory=list)


class ProfileResponse(BaseModel):
    id: str
    preferred_language: str
    humor_enabled: bool
    voice_pref: str


class UpdateProfileRequest(BaseModel):
    preferred_language: Optional[Literal["en", "te"]] = None
    humor_enabled: Optional[bool] = None
    voice_pref: Optional[Literal["orb", "text", "muted"]] = None


class DeleteResponse(BaseModel):
    deleted: bool
    detail: str


class HealthResponse(BaseModel):
    status: str
    version: str
    fixed_style: bool
    llm_provider: str
    llm_configured: bool
    supabase_configured: bool
