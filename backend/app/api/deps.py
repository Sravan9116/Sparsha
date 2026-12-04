from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass
from typing import Any, Dict, Optional

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config.settings import Settings, get_settings
from app.db.repositories import InMemoryRepository, Repository
from app.db.supabase_client import SupabaseRepository
from app.games.library import FALLBACK_GAMES
from app.llm.provider import LLMProvider, get_llm_provider
from app.tasks.catalog import FALLBACK_WELLNESS_TASKS

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: str
    access_token: str
    email: Optional[str] = None
    full_name: str = ""


_shared_in_memory_repo: Optional[InMemoryRepository] = None
_jwks_clients: dict[str, Any] = {}


def get_repository(settings: Settings = Depends(get_settings)) -> Repository:
    """Return SupabaseRepository when configured, else process-local InMemoryRepository."""
    global _shared_in_memory_repo
    if settings.supabase_configured:
        return SupabaseRepository(settings)
    if _shared_in_memory_repo is None:
        _shared_in_memory_repo = InMemoryRepository(
            initial_games=FALLBACK_GAMES,
            initial_tasks=FALLBACK_WELLNESS_TASKS,
        )
    return _shared_in_memory_repo


def get_llm(settings: Settings = Depends(get_settings)) -> Optional[LLMProvider]:
    return get_llm_provider(settings)


def _b64url_decode(segment: str) -> bytes:
    padded = segment + "=" * ((4 - len(segment) % 4) % 4)
    return base64.urlsafe_b64decode(padded.encode("ascii"))


def _parse_jwt_unverified(token: str) -> tuple[Dict[str, Any], Dict[str, Any], bytes, bytes]:
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Invalid JWT structure")
    header = json.loads(_b64url_decode(parts[0]).decode("utf-8"))
    payload = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
    signing_input = f"{parts[0]}.{parts[1]}".encode("ascii")
    signature = _b64url_decode(parts[2])
    if not isinstance(header, dict) or not isinstance(payload, dict):
        raise ValueError("Invalid JWT JSON claims")
    return header, payload, signing_input, signature


def _verify_hs256_jwt(token: str, secret: str) -> Dict[str, Any]:
    header, payload, signing_input, signature = _parse_jwt_unverified(token)
    if header.get("alg") != "HS256":
        raise ValueError("Unsupported HMAC algorithm")
    expected_sig = hmac.new(
        secret.encode("utf-8"), signing_input, hashlib.sha256
    ).digest()
    if not hmac.compare_digest(signature, expected_sig):
        raise ValueError("Invalid JWT signature")
    exp = payload.get("exp")
    if exp is not None and float(exp) < time.time():
        raise ValueError("JWT expired")
    return payload


def _reject_if_anonymous_claims(payload: Dict[str, Any]) -> None:
    if bool(payload.get("is_anonymous", False)):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Anonymous guest sessions are disabled. Please sign in with a registered account.",
        )


def _extract_user_claims(payload: Dict[str, Any]) -> tuple[Optional[str], str]:
    email = payload.get("email")
    meta = payload.get("user_metadata")
    full_name = ""
    if isinstance(meta, dict):
        full_name = str(meta.get("full_name") or "").strip()
    return (str(email) if email else None), full_name


def _try_verify_jwks(token: str, supabase_url: str, alg: str) -> Optional[Dict[str, Any]]:
    try:
        import jwt  # type: ignore[import-not-found]
        from jwt import PyJWKClient  # type: ignore[import-not-found]
    except Exception:
        return None

    jwks_url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    if jwks_url not in _jwks_clients:
        _jwks_clients[jwks_url] = PyJWKClient(jwks_url, cache_keys=True)
    try:
        signing_key = _jwks_clients[jwks_url].get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=[alg],
            options={"verify_aud": False},
        )
        return payload if isinstance(payload, dict) else None
    except Exception:
        return None


async def _verify_with_supabase_auth_api(
    token: str, settings: Settings
) -> Optional[Dict[str, Any]]:
    if not settings.supabase_configured:
        return None
    url = f"{settings.supabase_url.rstrip('/')}/auth/v1/user"
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(
                url,
                headers={
                    "apikey": settings.supabase_anon_key,
                    "Authorization": f"Bearer {token}",
                },
            )
            if resp.status_code != 200:
                return None
            data = resp.json()
            return data if isinstance(data, dict) else None
    except httpx.HTTPError:
        return None


async def verify_supabase_jwt(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    """Verify Supabase JWT and block unauthenticated or anonymous sessions."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token. Please sign in to continue.",
        )

    token = credentials.credentials.strip()
    try:
        header, _, _, _ = _parse_jwt_unverified(token)
        alg = str(header.get("alg", "HS256"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid JWT header.",
        ) from exc

    # 1. Symmetric HS256 verification when SUPABASE_JWT_SECRET is provided
    if alg == "HS256" and settings.supabase_jwt_secret:
        try:
            payload = _verify_hs256_jwt(token, settings.supabase_jwt_secret)
            _reject_if_anonymous_claims(payload)
            sub = payload.get("sub")
            if not sub:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Token missing subject.",
                )
            email, full_name = _extract_user_claims(payload)
            return AuthenticatedUser(
                user_id=str(sub),
                access_token=token,
                email=email,
                full_name=full_name,
            )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication session.",
            ) from exc

    # 2. Asymmetric JWKS verification (ES256 / RS256) when crypto backend is available
    if settings.supabase_url and alg in ("ES256", "RS256"):
        payload = _try_verify_jwks(token, settings.supabase_url, alg)
        if payload:
            _reject_if_anonymous_claims(payload)
            sub = payload.get("sub")
            if sub:
                email, full_name = _extract_user_claims(payload)
                return AuthenticatedUser(
                    user_id=str(sub),
                    access_token=token,
                    email=email,
                    full_name=full_name,
                )

    # 3. Direct validation against Supabase Auth /auth/v1/user (enforces revocation & confirmation)
    user_data = await _verify_with_supabase_auth_api(token, settings)
    if user_data and user_data.get("id"):
        _reject_if_anonymous_claims(user_data)
        if user_data.get("email") and not user_data.get("email_confirmed_at"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Please verify your email address before continuing.",
            )
        email, full_name = _extract_user_claims(user_data)
        return AuthenticatedUser(
            user_id=str(user_data["id"]),
            access_token=token,
            email=email,
            full_name=full_name,
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Your session has expired or is invalid. Please sign in again.",
    )
