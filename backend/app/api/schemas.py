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


class SessionSummaryItem(BaseModel):
    session_id: str
    current_mode: str
    preview: str
    created_at: str


class SessionListResponse(BaseModel):
    sessions: List[SessionSummaryItem]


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
        Literal["LISTENING", "COMFORT", "PLAYFUL", "ENGAGEMENT", "GUIDANCE", "QUIET", "NORMAL"]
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
    language: Literal["en", "te", "auto"] = "auto"
    input_type: Literal["voice", "text"] = "text"
    response_length: Optional[Literal["short", "balanced", "detailed"]] = None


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


class ResponseTimings(BaseModel):
    db_read_ms: int = 0
    nlu_safety_ms: int = 0
    llm_ttfb_ms: int = 0
    llm_generate_ms: int = 0
    db_write_ms: int = 0
    total_ms: int = 0


class ActiveGameStatePayload(BaseModel):
    game_id: str
    session_id: str
    game_type: str
    title: str
    current_question: str
    options: List[str] = Field(default_factory=list)
    hint: Optional[str] = None
    hint_revealed: bool = False
    revealed: bool = False
    expected_answer_revealed: Optional[str] = None
    explanation: Optional[str] = None
    score: int = 0
    attempts: int = 0
    difficulty: Literal["easy", "medium"] = "easy"
    progress_current: int = 1
    progress_total: int = 3
    status: Literal["active", "completed", "exited"] = "active"
    used_words: List[str] = Field(default_factory=list)
    last_feedback: Optional[str] = None
    game: Optional[GamePayload] = None


class GameStartRequest(BaseModel):
    game_type: Optional[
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
    ] = None
    language: Literal["en", "te"] = "en"
    difficulty: Literal["easy", "medium"] = "easy"


class GameActionRequest(BaseModel):
    action: Literal["answer", "hint", "next", "restart", "exit", "reveal"]
    answer: Optional[str] = Field(default=None, max_length=300)
    language: Literal["en", "te"] = "en"


class GameActionResponse(BaseModel):
    reply: str
    mode: str
    active_game: ActiveGameStatePayload


class WellnessTaskPayload(BaseModel):
    id: str
    category: str
    duration_seconds: int
    title: str
    title_en: str
    title_te: str
    description: str
    description_en: str
    description_te: str
    steps: List[str]
    steps_en: List[str]
    steps_te: List[str]
    sort_order: int = 0


class ChatResponse(BaseModel):
    reply: str
    mode: str
    language_used: str = "en"
    response_length: str = "short"
    game: Optional[GamePayload] = None
    active_game: Optional[ActiveGameStatePayload] = None
    suggested_task: Optional[WellnessTaskPayload] = None
    safety_level: Literal["none", "moderate", "high"]
    show_help_card: bool
    crisis_resources: List[CrisisResourceItem] = Field(default_factory=list)
    stop_voice: bool = False
    timings: Optional[ResponseTimings] = None


class ProfileResponse(BaseModel):
    id: str
    full_name: str
    email: Optional[str] = None
    avatar_url: Optional[str] = None
    preferred_language: str
    humor_enabled: bool
    voice_pref: str
    preferred_voice_id: str = "en-IN-NeerjaExpressiveNeural"
    speech_rate: float = 1.0
    language_mode: str = "auto"
    response_length: str = "short"
    sound_enabled: bool = True
    games_enabled: bool = True
    tasks_enabled: bool = True
    created_at: str
    updated_at: str


class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, max_length=120)
    avatar_url: Optional[str] = Field(default=None, max_length=500)
    preferred_language: Optional[Literal["en", "te"]] = None
    humor_enabled: Optional[bool] = None
    voice_pref: Optional[Literal["orb", "text", "muted"]] = None
    preferred_voice_id: Optional[str] = Field(default=None, max_length=80)
    speech_rate: Optional[float] = Field(default=None, ge=0.70, le=1.40)
    language_mode: Optional[Literal["en", "te", "auto"]] = None
    response_length: Optional[Literal["short", "balanced", "detailed"]] = None
    sound_enabled: Optional[bool] = None
    games_enabled: Optional[bool] = None
    tasks_enabled: Optional[bool] = None


class VoiceOptionItem(BaseModel):
    id: str
    name: str
    gender: str
    voice_type: str
    language: str
    language_code: str
    locale: str
    provider: str
    supports_telugu: bool
    paired_telugu_voice_id: str
    limitation_note: Optional[str] = None
    description: str


class TTSVoiceCatalogResponse(BaseModel):
    voices: List[VoiceOptionItem]


class TTSPreviewRequest(BaseModel):
    voice_id: str = Field(..., min_length=1, max_length=80)
    language: Literal["en", "te"] = "en"
    speed: float = Field(default=1.0, ge=0.70, le=1.40)


class TTSSpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=3000)
    voice_id: Optional[str] = Field(default=None, max_length=80)
    language: Optional[Literal["en", "te", "auto"]] = None
    speed: float = Field(default=1.0, ge=0.70, le=1.40)


class UserTaskLogItem(BaseModel):
    id: str
    user_id: str
    task_id: str
    status: Literal["started", "completed", "skipped", "cancelled"]
    note: Optional[str] = None
    duration_spent_seconds: Optional[int] = None
    started_at: str
    completed_at: Optional[str] = None
    updated_at: str


class WellnessTasksListResponse(BaseModel):
    tasks: List[WellnessTaskPayload]
    recent_logs: List[UserTaskLogItem]


class TaskActionRequest(BaseModel):
    status: Literal["started", "completed", "skipped", "cancelled"]
    log_id: Optional[str] = Field(default=None, max_length=64)
    note: Optional[str] = Field(default=None, max_length=500)
    duration_spent_seconds: Optional[int] = Field(default=None, ge=0, le=7200)


class TaskHistoryResponse(BaseModel):
    logs: List[UserTaskLogItem]


class InsightNoteItem(BaseModel):
    id: str
    task_id: str
    note: str
    created_at: str


class InsightsResponse(BaseModel):
    total_sessions: int
    total_user_messages: int
    total_assistant_messages: int
    mode_counts: Dict[str, int]
    tasks_completed: int
    tasks_skipped: int
    tasks_started: int
    completed_by_category: Dict[str, int]
    recent_activity_days: List[str]
    recent_notes: List[InsightNoteItem]


class DeleteResponse(BaseModel):
    deleted: bool
    detail: str


class HealthResponse(BaseModel):
    status: str
    version: str
    fixed_style: bool
    llm_provider: str
    llm_model: str = "gemini-3.1-flash-lite"
    llm_configured: bool
    llm_config_error: Optional[str] = None
    tts_provider: str = "edge"
    supabase_configured: bool
