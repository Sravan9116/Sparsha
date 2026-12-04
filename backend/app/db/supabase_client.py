from __future__ import annotations

from typing import Any, Dict, List, Optional
import httpx

from app.config.settings import Settings
from app.db.repositories import (
    GameRecord,
    MessageRecord,
    ProfileRecord,
    SessionRecord,
    SessionStateRecord,
)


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
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.request(
                method=method,
                url=url,
                headers=self._headers(
                    access_token=access_token,
                    use_service_role=use_service_role,
                    prefer=prefer,
                ),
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
        self, user_id: str, access_token: Optional[str] = None
    ) -> ProfileRecord:
        return await self.ensure_profile(user_id, access_token=access_token)

    async def update_profile(
        self,
        user_id: str,
        access_token: Optional[str] = None,
        preferred_language: Optional[str] = None,
        humor_enabled: Optional[bool] = None,
        voice_pref: Optional[str] = None,
    ) -> ProfileRecord:
        await self.ensure_profile(user_id, access_token=access_token)
        updates: Dict[str, Any] = {}
        if preferred_language is not None:
            updates["preferred_language"] = preferred_language
        if humor_enabled is not None:
            updates["humor_enabled"] = humor_enabled
        if voice_pref is not None:
            updates["voice_pref"] = voice_pref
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
    ) -> tuple[SessionRecord, SessionStateRecord, ProfileRecord]:
        profile = await self.ensure_profile(
            user_id,
            access_token=access_token,
            preferred_language=language,
            humor_enabled=humor_enabled,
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

    async def delete_all_user_data(
        self, user_id: str, access_token: Optional[str] = None
    ) -> None:
        # Delete all sessions (cascades messages + session_states) and profile via user JWT
        await self._request(
            "DELETE",
            "sessions",
            access_token=access_token,
            params={"user_id": f"eq.{user_id}"},
        )
        await self._request(
            "DELETE",
            "profiles",
            access_token=access_token,
            params={"id": f"eq.{user_id}"},
        )

    @staticmethod
    def _to_profile(row: Dict[str, Any]) -> ProfileRecord:
        return ProfileRecord(
            id=str(row["id"]),
            preferred_language=row.get("preferred_language", "en"),
            humor_enabled=bool(row.get("humor_enabled", True)),
            voice_pref=row.get("voice_pref", "orb"),
            created_at=str(row.get("created_at", "")),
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
