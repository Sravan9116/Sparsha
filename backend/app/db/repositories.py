from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Protocol
from uuid import uuid4


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class ProfileRecord:
    id: str
    full_name: str = ""
    email: Optional[str] = None
    avatar_url: Optional[str] = None
    preferred_language: str = "en"
    humor_enabled: bool = True
    voice_pref: str = "orb"
    preferred_voice_id: str = "en-IN-NeerjaExpressiveNeural"
    speech_rate: float = 1.0
    language_mode: str = "auto"
    response_length: str = "short"
    sound_enabled: bool = True
    games_enabled: bool = True
    tasks_enabled: bool = True
    created_at: str = field(default_factory=utc_now_iso)
    updated_at: str = field(default_factory=utc_now_iso)


@dataclass
class WellnessTaskRecord:
    id: str
    category: str
    duration_seconds: int
    title_en: str
    title_te: str
    description_en: str
    description_te: str
    steps_en: List[str]
    steps_te: List[str]
    is_active: bool = True
    sort_order: int = 0


@dataclass
class UserTaskLogRecord:
    id: str
    user_id: str
    task_id: str
    status: str  # "started" | "completed" | "skipped" | "cancelled"
    note: Optional[str] = None
    duration_spent_seconds: Optional[int] = None
    started_at: str = field(default_factory=utc_now_iso)
    completed_at: Optional[str] = None
    updated_at: str = field(default_factory=utc_now_iso)


@dataclass
class SessionRecord:
    id: str
    user_id: str
    created_at: str = field(default_factory=utc_now_iso)
    ended_at: Optional[str] = None


@dataclass
class MessageRecord:
    id: str
    session_id: str
    role: str
    content: str
    mode: str = "LISTENING"
    created_at: str = field(default_factory=utc_now_iso)


@dataclass
class SessionStateRecord:
    session_id: str
    current_mode: str = "LISTENING"
    interaction_preference: str = "none"
    humor_rejected: bool = False
    updated_at: str = field(default_factory=utc_now_iso)


@dataclass
class GameRecord:
    id: str
    game_type: str
    language: str
    content: Dict[str, Any]
    is_approved: bool = True


class Repository(Protocol):
    async def ensure_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        preferred_language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        full_name: Optional[str] = None,
        email: Optional[str] = None,
    ) -> ProfileRecord: ...

    async def get_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        full_name: Optional[str] = None,
        email: Optional[str] = None,
    ) -> ProfileRecord: ...

    async def update_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        full_name: Optional[str] = None,
        avatar_url: Optional[str] = None,
        preferred_language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        voice_pref: Optional[str] = None,
        preferred_voice_id: Optional[str] = None,
        speech_rate: Optional[float] = None,
        language_mode: Optional[str] = None,
        response_length: Optional[str] = None,
        sound_enabled: Optional[bool] = None,
        games_enabled: Optional[bool] = None,
        tasks_enabled: Optional[bool] = None,
    ) -> ProfileRecord: ...

    async def create_session(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        full_name: Optional[str] = None,
        email: Optional[str] = None,
    ) -> tuple[SessionRecord, SessionStateRecord, ProfileRecord]: ...

    async def list_sessions(
        self,
        user_id: str,
        limit: int = 20,
        access_token: Optional[str] = None,
    ) -> List[SessionRecord]: ...

    async def get_session(
        self, session_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Optional[SessionRecord]: ...

    async def delete_session(
        self, session_id: str, user_id: str, access_token: Optional[str] = None
    ) -> bool: ...

    async def get_session_state(
        self, session_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Optional[SessionStateRecord]: ...

    async def update_session_state(
        self,
        session_id: str,
        user_id: str,
        current_mode: str,
        interaction_preference: str,
        humor_rejected: bool,
        access_token: Optional[str] = None,
    ) -> SessionStateRecord: ...

    async def get_recent_messages(
        self,
        session_id: str,
        user_id: str,
        limit: int = 10,
        access_token: Optional[str] = None,
    ) -> List[MessageRecord]: ...

    async def add_message(
        self,
        session_id: str,
        role: str,
        content: str,
        mode: str,
        access_token: Optional[str] = None,
    ) -> MessageRecord: ...

    async def get_turn_context(
        self,
        user_id: str,
        session_id: str,
        recent_limit: int = 8,
        access_token: Optional[str] = None,
    ) -> tuple[ProfileRecord, SessionStateRecord, List[MessageRecord]]: ...

    async def save_turn_atomic(
        self,
        session_id: str,
        user_id: str,
        user_message: str,
        assistant_reply: str,
        mode: str,
        interaction_preference: str,
        humor_rejected: bool,
        access_token: Optional[str] = None,
    ) -> None: ...

    async def list_approved_games(
        self,
        game_type: Optional[str] = None,
        language: Optional[str] = None,
        access_token: Optional[str] = None,
    ) -> List[GameRecord]: ...

    async def list_wellness_tasks(
        self, access_token: Optional[str] = None
    ) -> List[WellnessTaskRecord]: ...

    async def list_user_task_logs(
        self,
        user_id: str,
        limit: int = 50,
        access_token: Optional[str] = None,
    ) -> List[UserTaskLogRecord]: ...

    async def upsert_user_task_log(
        self,
        user_id: str,
        task_id: str,
        status: str,
        log_id: Optional[str] = None,
        note: Optional[str] = None,
        duration_spent_seconds: Optional[int] = None,
        access_token: Optional[str] = None,
    ) -> UserTaskLogRecord: ...

    async def delete_all_user_data(
        self, user_id: str, access_token: Optional[str] = None
    ) -> None: ...


class InMemoryRepository:
    """In-memory repository for unit tests & offline evaluation."""

    def __init__(
        self,
        initial_games: Optional[List[GameRecord]] = None,
        initial_tasks: Optional[List[WellnessTaskRecord]] = None,
    ) -> None:
        self.profiles: Dict[str, ProfileRecord] = {}
        self.sessions: Dict[str, SessionRecord] = {}
        self.session_states: Dict[str, SessionStateRecord] = {}
        self.messages: Dict[str, List[MessageRecord]] = {}
        self.games: List[GameRecord] = list(initial_games or [])
        self.wellness_tasks: List[WellnessTaskRecord] = list(initial_tasks or [])
        self.task_logs: Dict[str, List[UserTaskLogRecord]] = {}

    async def ensure_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        preferred_language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        full_name: Optional[str] = None,
        email: Optional[str] = None,
    ) -> ProfileRecord:
        profile = self.profiles.get(user_id)
        if profile is None:
            profile = ProfileRecord(
                id=user_id,
                full_name=full_name or "",
                email=email,
                preferred_language=preferred_language or "en",
                humor_enabled=True if humor_enabled is None else humor_enabled,
            )
            self.profiles[user_id] = profile
        else:
            if preferred_language is not None:
                profile.preferred_language = preferred_language
            if humor_enabled is not None:
                profile.humor_enabled = humor_enabled
            if full_name and not profile.full_name:
                profile.full_name = full_name
            if email and not profile.email:
                profile.email = email
            profile.updated_at = utc_now_iso()
        return profile

    async def get_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        full_name: Optional[str] = None,
        email: Optional[str] = None,
    ) -> ProfileRecord:
        return await self.ensure_profile(user_id, full_name=full_name, email=email)

    async def update_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        full_name: Optional[str] = None,
        avatar_url: Optional[str] = None,
        preferred_language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        voice_pref: Optional[str] = None,
        preferred_voice_id: Optional[str] = None,
        speech_rate: Optional[float] = None,
        language_mode: Optional[str] = None,
        response_length: Optional[str] = None,
        sound_enabled: Optional[bool] = None,
        games_enabled: Optional[bool] = None,
        tasks_enabled: Optional[bool] = None,
    ) -> ProfileRecord:
        profile = await self.ensure_profile(user_id)
        if full_name is not None:
            profile.full_name = full_name
        if avatar_url is not None:
            profile.avatar_url = avatar_url
        if preferred_language is not None:
            profile.preferred_language = preferred_language
        if humor_enabled is not None:
            profile.humor_enabled = humor_enabled
        if voice_pref is not None:
            profile.voice_pref = voice_pref
        if preferred_voice_id is not None:
            profile.preferred_voice_id = preferred_voice_id
        if speech_rate is not None:
            profile.speech_rate = speech_rate
        if language_mode is not None:
            profile.language_mode = language_mode
        if response_length is not None:
            profile.response_length = response_length
        if sound_enabled is not None:
            profile.sound_enabled = sound_enabled
        if games_enabled is not None:
            profile.games_enabled = games_enabled
        if tasks_enabled is not None:
            profile.tasks_enabled = tasks_enabled
        profile.updated_at = utc_now_iso()
        return profile

    async def create_session(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        full_name: Optional[str] = None,
        email: Optional[str] = None,
    ) -> tuple[SessionRecord, SessionStateRecord, ProfileRecord]:
        profile = await self.ensure_profile(
            user_id,
            preferred_language=language,
            humor_enabled=humor_enabled,
            full_name=full_name,
            email=email,
        )
        sid = str(uuid4())
        session = SessionRecord(id=sid, user_id=user_id)
        state = SessionStateRecord(
            session_id=sid,
            current_mode="LISTENING",
            interaction_preference="none",
            humor_rejected=False,
        )
        self.sessions[sid] = session
        self.session_states[sid] = state
        self.messages[sid] = []
        return session, state, profile

    async def list_sessions(
        self,
        user_id: str,
        limit: int = 20,
        access_token: Optional[str] = None,
    ) -> List[SessionRecord]:
        items = [s for s in self.sessions.values() if s.user_id == user_id]
        items.sort(key=lambda s: s.created_at, reverse=True)
        return items[:limit]

    async def get_session(
        self, session_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Optional[SessionRecord]:
        session = self.sessions.get(session_id)
        if session and session.user_id == user_id:
            return session
        return None

    async def delete_session(
        self, session_id: str, user_id: str, access_token: Optional[str] = None
    ) -> bool:
        session = self.sessions.get(session_id)
        if not session or session.user_id != user_id:
            return False
        self.sessions.pop(session_id, None)
        self.session_states.pop(session_id, None)
        self.messages.pop(session_id, None)
        return True

    async def get_session_state(
        self, session_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Optional[SessionStateRecord]:
        session = await self.get_session(session_id, user_id)
        if not session:
            return None
        return self.session_states.get(session_id)

    async def update_session_state(
        self,
        session_id: str,
        user_id: str,
        current_mode: str,
        interaction_preference: str,
        humor_rejected: bool,
        access_token: Optional[str] = None,
    ) -> SessionStateRecord:
        state = self.session_states.get(session_id)
        if state is None:
            state = SessionStateRecord(session_id=session_id)
            self.session_states[session_id] = state
        state.current_mode = current_mode
        state.interaction_preference = interaction_preference
        state.humor_rejected = humor_rejected
        state.updated_at = utc_now_iso()
        return state

    async def get_recent_messages(
        self,
        session_id: str,
        user_id: str,
        limit: int = 10,
        access_token: Optional[str] = None,
    ) -> List[MessageRecord]:
        session = await self.get_session(session_id, user_id)
        if not session:
            return []
        msgs = self.messages.get(session_id, [])
        return msgs[-limit:]

    async def add_message(
        self,
        session_id: str,
        role: str,
        content: str,
        mode: str,
        access_token: Optional[str] = None,
    ) -> MessageRecord:
        msg = MessageRecord(
            id=str(uuid4()),
            session_id=session_id,
            role=role,
            content=content,
            mode=mode,
        )
        self.messages.setdefault(session_id, []).append(msg)
        return msg

    async def get_turn_context(
        self,
        user_id: str,
        session_id: str,
        recent_limit: int = 8,
        access_token: Optional[str] = None,
    ) -> tuple[ProfileRecord, SessionStateRecord, List[MessageRecord]]:
        profile = await self.get_profile(user_id, access_token=access_token)
        state = await self.get_session_state(session_id, user_id, access_token=access_token)
        if state is None:
            state = SessionStateRecord(session_id=session_id)
        msgs = await self.get_recent_messages(
            session_id, user_id, limit=recent_limit, access_token=access_token
        )
        return profile, state, msgs

    async def save_turn_atomic(
        self,
        session_id: str,
        user_id: str,
        user_message: str,
        assistant_reply: str,
        mode: str,
        interaction_preference: str,
        humor_rejected: bool,
        access_token: Optional[str] = None,
    ) -> None:
        await self.add_message(
            session_id=session_id,
            role="user",
            content=user_message,
            mode=mode,
            access_token=access_token,
        )
        await self.add_message(
            session_id=session_id,
            role="assistant",
            content=assistant_reply,
            mode=mode,
            access_token=access_token,
        )
        await self.update_session_state(
            session_id=session_id,
            user_id=user_id,
            current_mode=mode,
            interaction_preference=interaction_preference,
            humor_rejected=humor_rejected,
            access_token=access_token,
        )

    async def list_approved_games(
        self,
        game_type: Optional[str] = None,
        language: Optional[str] = None,
        access_token: Optional[str] = None,
    ) -> List[GameRecord]:
        results = [g for g in self.games if g.is_approved]
        if game_type:
            results = [g for g in results if g.game_type == game_type]
        if language:
            results = [g for g in results if g.language == language]
        return results

    async def list_wellness_tasks(
        self, access_token: Optional[str] = None
    ) -> List[WellnessTaskRecord]:
        items = [t for t in self.wellness_tasks if t.is_active]
        items.sort(key=lambda t: t.sort_order)
        return items

    async def list_user_task_logs(
        self,
        user_id: str,
        limit: int = 50,
        access_token: Optional[str] = None,
    ) -> List[UserTaskLogRecord]:
        logs = list(self.task_logs.get(user_id, []))
        logs.sort(key=lambda l: l.started_at, reverse=True)
        return logs[:limit]

    async def upsert_user_task_log(
        self,
        user_id: str,
        task_id: str,
        status: str,
        log_id: Optional[str] = None,
        note: Optional[str] = None,
        duration_spent_seconds: Optional[int] = None,
        access_token: Optional[str] = None,
    ) -> UserTaskLogRecord:
        now = utc_now_iso()
        user_logs = self.task_logs.setdefault(user_id, [])
        if log_id:
            for item in user_logs:
                if item.id == log_id:
                    item.status = status
                    if note is not None:
                        item.note = note
                    if duration_spent_seconds is not None:
                        item.duration_spent_seconds = duration_spent_seconds
                    if status == "completed":
                        item.completed_at = now
                    item.updated_at = now
                    return item
        record = UserTaskLogRecord(
            id=log_id or str(uuid4()),
            user_id=user_id,
            task_id=task_id,
            status=status,
            note=note,
            duration_spent_seconds=duration_spent_seconds,
            started_at=now,
            completed_at=now if status == "completed" else None,
            updated_at=now,
        )
        user_logs.append(record)
        return record

    async def delete_all_user_data(
        self, user_id: str, access_token: Optional[str] = None
    ) -> None:
        user_sessions = [sid for sid, s in self.sessions.items() if s.user_id == user_id]
        for sid in user_sessions:
            self.sessions.pop(sid, None)
            self.session_states.pop(sid, None)
            self.messages.pop(sid, None)
        self.task_logs.pop(user_id, None)
        self.profiles.pop(user_id, None)
