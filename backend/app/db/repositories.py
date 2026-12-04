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
    preferred_language: str = "en"
    humor_enabled: bool = True
    voice_pref: str = "orb"
    created_at: str = field(default_factory=utc_now_iso)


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
    ) -> ProfileRecord: ...

    async def get_profile(
        self, user_id: str, access_token: Optional[str] = None
    ) -> ProfileRecord: ...

    async def update_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        preferred_language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        voice_pref: Optional[str] = None,
    ) -> ProfileRecord: ...

    async def create_session(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
    ) -> tuple[SessionRecord, SessionStateRecord, ProfileRecord]: ...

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

    async def list_approved_games(
        self,
        game_type: Optional[str] = None,
        language: Optional[str] = None,
        access_token: Optional[str] = None,
    ) -> List[GameRecord]: ...

    async def delete_all_user_data(
        self, user_id: str, access_token: Optional[str] = None
    ) -> None: ...


class InMemoryRepository:
    """Thread-safe / single-process in-memory repository for unit tests & offline evaluation."""

    def __init__(self, initial_games: Optional[List[GameRecord]] = None) -> None:
        self.profiles: Dict[str, ProfileRecord] = {}
        self.sessions: Dict[str, SessionRecord] = {}
        self.session_states: Dict[str, SessionStateRecord] = {}
        self.messages: Dict[str, List[MessageRecord]] = {}
        self.games: List[GameRecord] = list(initial_games or [])

    async def ensure_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        preferred_language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
    ) -> ProfileRecord:
        profile = self.profiles.get(user_id)
        if profile is None:
            profile = ProfileRecord(
                id=user_id,
                preferred_language=preferred_language or "en",
                humor_enabled=True if humor_enabled is None else humor_enabled,
            )
            self.profiles[user_id] = profile
        else:
            if preferred_language is not None:
                profile.preferred_language = preferred_language
            if humor_enabled is not None:
                profile.humor_enabled = humor_enabled
        return profile

    async def get_profile(
        self, user_id: str, access_token: Optional[str] = None
    ) -> ProfileRecord:
        return await self.ensure_profile(user_id)

    async def update_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        preferred_language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        voice_pref: Optional[str] = None,
    ) -> ProfileRecord:
        profile = await self.ensure_profile(user_id)
        if preferred_language is not None:
            profile.preferred_language = preferred_language
        if humor_enabled is not None:
            profile.humor_enabled = humor_enabled
        if voice_pref is not None:
            profile.voice_pref = voice_pref
        return profile

    async def create_session(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
    ) -> tuple[SessionRecord, SessionStateRecord, ProfileRecord]:
        profile = await self.ensure_profile(
            user_id,
            preferred_language=language,
            humor_enabled=humor_enabled,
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

    async def delete_all_user_data(
        self, user_id: str, access_token: Optional[str] = None
    ) -> None:
        user_sessions = [sid for sid, s in self.sessions.items() if s.user_id == user_id]
        for sid in user_sessions:
            self.sessions.pop(sid, None)
            self.session_states.pop(sid, None)
            self.messages.pop(sid, None)
        self.profiles.pop(user_id, None)
