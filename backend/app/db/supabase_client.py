from __future__ import annotations

import asyncio
from typing import Any, Dict, List, Optional
import httpx

from app.config.settings import Settings
from app.db.repositories import (
    GameRecord,
    MessageRecord,
    ProfileRecord,
    SessionRecord,
    SessionStateRecord,
    UserTaskLogRecord,
    WellnessTaskRecord,
    utc_now_iso,
)


_ORIG_SUPABASE_HTTPX_CLIENT = httpx.AsyncClient
_SUPABASE_CLIENT_POOL: Dict[tuple[int, float], httpx.AsyncClient] = {}


def _get_pooled_supabase_client(timeout_seconds: float) -> httpx.AsyncClient:
    loop = asyncio.get_running_loop()
    key = (id(loop), float(timeout_seconds))
    client = _SUPABASE_CLIENT_POOL.get(key)
    if client is None or client.is_closed:
        client = _ORIG_SUPABASE_HTTPX_CLIENT(
            timeout=httpx.Timeout(float(timeout_seconds), connect=5.0),
            limits=httpx.Limits(max_connections=25, max_keepalive_connections=15),
        )
        _SUPABASE_CLIENT_POOL[key] = client
    return client


async def close_supabase_http_clients() -> None:
    for client in list(_SUPABASE_CLIENT_POOL.values()):
        if not client.is_closed:
            await client.aclose()
    _SUPABASE_CLIENT_POOL.clear()


class SupabaseRepository:
    """Async PostgREST client executing queries with user JWT to preserve Supabase RLS."""

    def __init__(self, settings: Settings) -> None:
        self.base_url = settings.supabase_url.rstrip("/")
        self.rest_url = f"{self.base_url}/rest/v1"
        self.anon_key = settings.supabase_anon_key
        self.service_role_key = settings.supabase_service_role_key
        self.timeout = 10.0

    def _headers(
        self,
        access_token: Optional[str] = None,
        use_service_role: bool = False,
        prefer: Optional[str] = None,
    ) -> Dict[str, str]:
        if use_service_role and self.service_role_key:
            key = self.service_role_key
            bearer = self.service_role_key
        else:
            key = self.anon_key
            bearer = access_token or self.anon_key
        headers = {
            "apikey": key,
            "Authorization": f"Bearer {bearer}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    async def _request(
        self,
        method: str,
        path: str,
        access_token: Optional[str] = None,
        params: Optional[Dict[str, str]] = None,
        json_body: Optional[Any] = None,
        prefer: Optional[str] = None,
        use_service_role: bool = False,
    ) -> Any:
        url = f"{self.rest_url}/{path.lstrip('/')}"
        headers = self._headers(
            access_token=access_token,
            use_service_role=use_service_role,
            prefer=prefer,
        )
        if httpx.AsyncClient is not _ORIG_SUPABASE_HTTPX_CLIENT:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.request(
                    method=method,
                    url=url,
                    headers=headers,
                    params=params,
                    json=json_body,
                )
        else:
            client = _get_pooled_supabase_client(self.timeout)
            resp = await client.request(
                method=method,
                url=url,
                headers=headers,
                params=params,
                json=json_body,
            )
        resp.raise_for_status()
        if resp.status_code == 204 or not resp.text:
            return None
        return resp.json()

    async def ensure_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        preferred_language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        full_name: Optional[str] = None,
        email: Optional[str] = None,
    ) -> ProfileRecord:
        rows = await self._request(
            "GET",
            "profiles",
            access_token=access_token,
            params={"id": f"eq.{user_id}", "select": "*"},
        )
        if rows:
            row = rows[0]
            updates: Dict[str, Any] = {}
            if preferred_language and preferred_language != row.get("preferred_language"):
                updates["preferred_language"] = preferred_language
            if humor_enabled is not None and humor_enabled != row.get("humor_enabled"):
                updates["humor_enabled"] = humor_enabled
            if full_name and not row.get("full_name"):
                updates["full_name"] = full_name
            if email and not row.get("email"):
                updates["email"] = email
            if updates:
                updated = await self._request(
                    "PATCH",
                    "profiles",
                    access_token=access_token,
                    params={"id": f"eq.{user_id}"},
                    json_body=updates,
                    prefer="return=representation",
                )
                row = updated[0]
            return self._to_profile(row)

        payload: Dict[str, Any] = {
            "id": user_id,
            "full_name": full_name or "",
            "email": email,
            "preferred_language": preferred_language or "en",
            "humor_enabled": True if humor_enabled is None else humor_enabled,
        }
        created = await self._request(
            "POST",
            "profiles",
            access_token=access_token,
            json_body=payload,
            prefer="return=representation,resolution=merge-duplicates",
        )
        return self._to_profile(created[0])

    async def get_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        full_name: Optional[str] = None,
        email: Optional[str] = None,
    ) -> ProfileRecord:
        return await self.ensure_profile(
            user_id,
            access_token=access_token,
            full_name=full_name,
            email=email,
        )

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
        await self.ensure_profile(user_id, access_token=access_token)
        updates: Dict[str, Any] = {}
        if full_name is not None:
            updates["full_name"] = full_name
        if avatar_url is not None:
            updates["avatar_url"] = avatar_url
        if preferred_language is not None:
            updates["preferred_language"] = preferred_language
        if humor_enabled is not None:
            updates["humor_enabled"] = humor_enabled
        if voice_pref is not None:
            updates["voice_pref"] = voice_pref
        if preferred_voice_id is not None:
            updates["preferred_voice_id"] = preferred_voice_id
        if speech_rate is not None:
            updates["speech_rate"] = round(float(speech_rate), 2)
        if language_mode is not None:
            updates["language_mode"] = language_mode
        if response_length is not None:
            updates["response_length"] = response_length
        if sound_enabled is not None:
            updates["sound_enabled"] = sound_enabled
        if games_enabled is not None:
            updates["games_enabled"] = games_enabled
        if tasks_enabled is not None:
            updates["tasks_enabled"] = tasks_enabled
        if not updates:
            return await self.get_profile(user_id, access_token=access_token)
        rows = await self._request(
            "PATCH",
            "profiles",
            access_token=access_token,
            params={"id": f"eq.{user_id}"},
            json_body=updates,
            prefer="return=representation",
        )
        return self._to_profile(rows[0])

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
            access_token=access_token,
            preferred_language=language,
            humor_enabled=humor_enabled,
            full_name=full_name,
            email=email,
        )
        session_rows = await self._request(
            "POST",
            "sessions",
            access_token=access_token,
            json_body={"user_id": user_id},
            prefer="return=representation",
        )
        session = self._to_session(session_rows[0])
        state_rows = await self._request(
            "POST",
            "session_states",
            access_token=access_token,
            json_body={
                "session_id": session.id,
                "current_mode": "LISTENING",
                "interaction_preference": "none",
                "humor_rejected": False,
            },
            prefer="return=representation",
        )
        state = self._to_state(state_rows[0])
        return session, state, profile

    async def list_sessions(
        self,
        user_id: str,
        limit: int = 20,
        access_token: Optional[str] = None,
    ) -> List[SessionRecord]:
        rows = await self._request(
            "GET",
            "sessions",
            access_token=access_token,
            params={
                "user_id": f"eq.{user_id}",
                "select": "*",
                "order": "created_at.desc",
                "limit": str(limit),
            },
        )
        return [self._to_session(r) for r in (rows or [])]

    async def get_session(
        self, session_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Optional[SessionRecord]:
        rows = await self._request(
            "GET",
            "sessions",
            access_token=access_token,
            params={"id": f"eq.{session_id}", "user_id": f"eq.{user_id}", "select": "*"},
        )
        if not rows:
            return None
        return self._to_session(rows[0])

    async def delete_session(
        self, session_id: str, user_id: str, access_token: Optional[str] = None
    ) -> bool:
        rows = await self._request(
            "DELETE",
            "sessions",
            access_token=access_token,
            params={"id": f"eq.{session_id}", "user_id": f"eq.{user_id}"},
            prefer="return=representation",
        )
        return bool(rows)

    async def get_session_state(
        self, session_id: str, user_id: str, access_token: Optional[str] = None
    ) -> Optional[SessionStateRecord]:
        session = await self.get_session(session_id, user_id, access_token=access_token)
        if not session:
            return None
        rows = await self._request(
            "GET",
            "session_states",
            access_token=access_token,
            params={"session_id": f"eq.{session_id}", "select": "*"},
        )
        if not rows:
            return None
        return self._to_state(rows[0])

    async def update_session_state(
        self,
        session_id: str,
        user_id: str,
        current_mode: str,
        interaction_preference: str,
        humor_rejected: bool,
        access_token: Optional[str] = None,
    ) -> SessionStateRecord:
        rows = await self._request(
            "PATCH",
            "session_states",
            access_token=access_token,
            params={"session_id": f"eq.{session_id}"},
            json_body={
                "current_mode": current_mode,
                "interaction_preference": interaction_preference,
                "humor_rejected": humor_rejected,
            },
            prefer="return=representation",
        )
        return self._to_state(rows[0])

    async def get_recent_messages(
        self,
        session_id: str,
        user_id: str,
        limit: int = 10,
        access_token: Optional[str] = None,
    ) -> List[MessageRecord]:
        session = await self.get_session(session_id, user_id, access_token=access_token)
        if not session:
            return []
        rows = await self._request(
            "GET",
            "messages",
            access_token=access_token,
            params={
                "session_id": f"eq.{session_id}",
                "select": "*",
                "order": "created_at.desc",
                "limit": str(limit),
            },
        )
        ordered = list(reversed(rows or []))
        return [self._to_message(r) for r in ordered]

    async def add_message(
        self,
        session_id: str,
        role: str,
        content: str,
        mode: str,
        access_token: Optional[str] = None,
    ) -> MessageRecord:
        rows = await self._request(
            "POST",
            "messages",
            access_token=access_token,
            json_body={
                "session_id": session_id,
                "role": role,
                "content": content,
                "mode": mode,
            },
            prefer="return=representation",
        )
        return self._to_message(rows[0])

    async def get_turn_context(
        self,
        user_id: str,
        session_id: str,
        recent_limit: int = 8,
        access_token: Optional[str] = None,
    ) -> tuple[ProfileRecord, SessionStateRecord, List[MessageRecord]]:
        profile_task = self.get_profile(user_id, access_token=access_token)
        state_task = self._request(
            "GET",
            "session_states",
            access_token=access_token,
            params={"session_id": f"eq.{session_id}", "select": "*"},
        )
        msgs_task = self._request(
            "GET",
            "messages",
            access_token=access_token,
            params={
                "session_id": f"eq.{session_id}",
                "select": "*",
                "order": "created_at.desc",
                "limit": str(recent_limit),
            },
        )
        profile, state_rows, msg_rows = await asyncio.gather(
            profile_task, state_task, msgs_task
        )
        state = (
            self._to_state(state_rows[0])
            if state_rows
            else SessionStateRecord(session_id=session_id)
        )
        ordered = list(reversed(msg_rows or []))
        recent = [self._to_message(r) for r in ordered]
        return profile, state, recent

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
        msg_batch_task = self._request(
            "POST",
            "messages",
            access_token=access_token,
            json_body=[
                {
                    "session_id": session_id,
                    "role": "user",
                    "content": user_message,
                    "mode": mode,
                },
                {
                    "session_id": session_id,
                    "role": "assistant",
                    "content": assistant_reply,
                    "mode": mode,
                },
            ],
        )
        state_task = self.update_session_state(
            session_id=session_id,
            user_id=user_id,
            current_mode=mode,
            interaction_preference=interaction_preference,
            humor_rejected=humor_rejected,
            access_token=access_token,
        )
        await asyncio.gather(msg_batch_task, state_task)

    async def list_approved_games(
        self,
        game_type: Optional[str] = None,
        language: Optional[str] = None,
        access_token: Optional[str] = None,
    ) -> List[GameRecord]:
        params: Dict[str, str] = {"is_approved": "eq.true", "select": "*"}
        if game_type:
            params["game_type"] = f"eq.{game_type}"
        if language:
            params["language"] = f"eq.{language}"
        rows = await self._request(
            "GET",
            "games",
            access_token=access_token,
            params=params,
        )
        return [
            GameRecord(
                id=str(r["id"]),
                game_type=r["game_type"],
                language=r["language"],
                content=r["content"],
                is_approved=bool(r.get("is_approved", True)),
            )
            for r in (rows or [])
        ]

    async def list_wellness_tasks(
        self, access_token: Optional[str] = None
    ) -> List[WellnessTaskRecord]:
        rows = await self._request(
            "GET",
            "wellness_tasks",
            access_token=access_token,
            params={
                "is_active": "eq.true",
                "select": "*",
                "order": "sort_order.asc",
            },
        )
        return [
            WellnessTaskRecord(
                id=str(r["id"]),
                category=str(r["category"]),
                duration_seconds=int(r.get("duration_seconds", 60)),
                title_en=str(r["title_en"]),
                title_te=str(r["title_te"]),
                description_en=str(r["description_en"]),
                description_te=str(r["description_te"]),
                steps_en=list(r.get("steps_en") or []),
                steps_te=list(r.get("steps_te") or []),
                is_active=bool(r.get("is_active", True)),
                sort_order=int(r.get("sort_order", 0)),
            )
            for r in (rows or [])
        ]

    async def list_user_task_logs(
        self,
        user_id: str,
        limit: int = 50,
        access_token: Optional[str] = None,
    ) -> List[UserTaskLogRecord]:
        rows = await self._request(
            "GET",
            "user_task_logs",
            access_token=access_token,
            params={
                "user_id": f"eq.{user_id}",
                "select": "*",
                "order": "started_at.desc",
                "limit": str(limit),
            },
        )
        return [self._to_task_log(r) for r in (rows or [])]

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
        if log_id:
            updates: Dict[str, Any] = {"status": status}
            if note is not None:
                updates["note"] = note
            if duration_spent_seconds is not None:
                updates["duration_spent_seconds"] = duration_spent_seconds
            if status == "completed":
                updates["completed_at"] = now
            rows = await self._request(
                "PATCH",
                "user_task_logs",
                access_token=access_token,
                params={"id": f"eq.{log_id}", "user_id": f"eq.{user_id}"},
                json_body=updates,
                prefer="return=representation",
            )
            if rows:
                return self._to_task_log(rows[0])

        payload: Dict[str, Any] = {
            "user_id": user_id,
            "task_id": task_id,
            "status": status,
            "note": note,
            "duration_spent_seconds": duration_spent_seconds,
            "completed_at": now if status == "completed" else None,
        }
        rows = await self._request(
            "POST",
            "user_task_logs",
            access_token=access_token,
            json_body=payload,
            prefer="return=representation",
        )
        return self._to_task_log(rows[0])

    async def delete_all_user_data(
        self, user_id: str, access_token: Optional[str] = None
    ) -> None:
        await self._request(
            "DELETE",
            "user_task_logs",
            access_token=access_token,
            params={"user_id": f"eq.{user_id}"},
        )
        await self._request(
            "DELETE",
            "sessions",
            access_token=access_token,
            params={"user_id": f"eq.{user_id}"},
        )

    @staticmethod
    def _to_profile(row: Dict[str, Any]) -> ProfileRecord:
        return ProfileRecord(
            id=str(row["id"]),
            full_name=str(row.get("full_name") or ""),
            email=row.get("email"),
            avatar_url=row.get("avatar_url"),
            preferred_language=row.get("preferred_language", "en"),
            humor_enabled=bool(row.get("humor_enabled", True)),
            voice_pref=row.get("voice_pref", "orb"),
            preferred_voice_id=str(row.get("preferred_voice_id") or "en-IN-NeerjaExpressiveNeural"),
            speech_rate=float(row.get("speech_rate") if row.get("speech_rate") is not None else 1.0),
            language_mode=str(row.get("language_mode") or "auto"),
            response_length=str(row.get("response_length") or "short"),
            sound_enabled=bool(row.get("sound_enabled", True)),
            games_enabled=bool(row.get("games_enabled", True)),
            tasks_enabled=bool(row.get("tasks_enabled", True)),
            created_at=str(row.get("created_at", "")),
            updated_at=str(row.get("updated_at", row.get("created_at", ""))),
        )

    @staticmethod
    def _to_task_log(row: Dict[str, Any]) -> UserTaskLogRecord:
        return UserTaskLogRecord(
            id=str(row["id"]),
            user_id=str(row["user_id"]),
            task_id=str(row["task_id"]),
            status=str(row["status"]),
            note=row.get("note"),
            duration_spent_seconds=row.get("duration_spent_seconds"),
            started_at=str(row.get("started_at", "")),
            completed_at=row.get("completed_at"),
            updated_at=str(row.get("updated_at", row.get("started_at", ""))),
        )

    @staticmethod
    def _to_session(row: Dict[str, Any]) -> SessionRecord:
        return SessionRecord(
            id=str(row["id"]),
            user_id=str(row["user_id"]),
            created_at=str(row.get("created_at", "")),
            ended_at=row.get("ended_at"),
        )

    @staticmethod
    def _to_state(row: Dict[str, Any]) -> SessionStateRecord:
        return SessionStateRecord(
            session_id=str(row["session_id"]),
            current_mode=row.get("current_mode", "LISTENING"),
            interaction_preference=row.get("interaction_preference", "none"),
            humor_rejected=bool(row.get("humor_rejected", False)),
            updated_at=str(row.get("updated_at", "")),
        )

    @staticmethod
    def _to_message(row: Dict[str, Any]) -> MessageRecord:
        return MessageRecord(
            id=str(row["id"]),
            session_id=str(row["session_id"]),
            role=row["role"],
            content=row["content"],
            mode=row.get("mode", "LISTENING"),
            created_at=str(row.get("created_at", "")),
        )
