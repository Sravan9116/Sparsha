from __future__ import annotations

import json
import re
from typing import Any, Dict, List, Optional, Protocol

import httpx

from app.config.settings import Settings


class LLMError(Exception):
    """Base exception for LLM provider failures."""


class LLMUnavailableError(LLMError):
    """Raised when no LLM API key/provider is configured or endpoint fails."""


class LLMTimeoutError(LLMError):
    """Raised when the upstream LLM request exceeds timeout."""


class LLMResponseError(LLMError):
    """Raised when the upstream LLM returns malformed output."""


class LLMProvider(Protocol):
    async def generate_text(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.6,
        max_tokens: int = 300,
    ) -> str: ...

    async def generate_json(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.1,
        max_tokens: int = 300,
    ) -> Dict[str, Any]: ...


def _extract_json_object(raw: str) -> Dict[str, Any]:
    cleaned = raw.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    else:
        brace_match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if brace_match:
            cleaned = brace_match.group(0)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise LLMResponseError(f"Failed to parse JSON from LLM: {exc}") from exc
    if not isinstance(parsed, dict):
        raise LLMResponseError("LLM JSON output was not an object")
    return parsed


class GeminiAdapter:
    """Async adapter for Google Gemini REST API."""

    def __init__(self, api_key: str, model: str, timeout_seconds: float = 12.0) -> None:
        self.api_key = api_key
        self.model = model
        self.timeout_seconds = timeout_seconds

    async def generate_text(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.6,
        max_tokens: int = 300,
        json_mode: bool = False,
    ) -> str:
        if not self.api_key:
            raise LLMUnavailableError("LLM_API_KEY is not configured")

        contents: List[Dict[str, Any]] = []
        for m in messages:
            role = "model" if m.get("role") == "assistant" else "user"
            contents.append({"role": role, "parts": [{"text": m.get("content", "")}]})

        generation_config: Dict[str, Any] = {
            "temperature": temperature,
            "maxOutputTokens": max_tokens,
        }
        if json_mode:
            generation_config["responseMimeType"] = "application/json"

        payload: Dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": contents or [{"role": "user", "parts": [{"text": "Hello"}]}],
            "generationConfig": generation_config,
        }

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:generateContent"
        )

        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                resp = await client.post(
                    url,
                    params={"key": self.api_key},
                    json=payload,
                )
                resp.raise_for_status()
                data = resp.json()
        except httpx.TimeoutException as exc:
            raise LLMTimeoutError("Gemini request timed out") from exc
        except httpx.HTTPError as exc:
            raise LLMUnavailableError(f"Gemini request failed: {exc}") from exc

        try:
            candidates = data.get("candidates") or []
            parts = candidates[0]["content"]["parts"]
            text = "".join(p.get("text", "") for p in parts).strip()
            if not text:
                raise LLMResponseError("Gemini returned empty text")
            return text
        except (IndexError, KeyError, TypeError) as exc:
            raise LLMResponseError(f"Unexpected Gemini response structure: {exc}") from exc

    async def generate_json(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.1,
        max_tokens: int = 300,
    ) -> Dict[str, Any]:
        raw = await self.generate_text(
            system_prompt=system_prompt,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=True,
        )
        return _extract_json_object(raw)


class OpenAICompatAdapter:
    """Async adapter for OpenAI-compatible chat completions APIs."""

    def __init__(
        self,
        api_key: str,
        model: str,
        base_url: str = "",
        timeout_seconds: float = 12.0,
    ) -> None:
        self.api_key = api_key
        self.model = model
        self.base_url = (base_url or "https://api.openai.com/v1").rstrip("/")
        self.timeout_seconds = timeout_seconds

    async def generate_text(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.6,
        max_tokens: int = 300,
        json_mode: bool = False,
    ) -> str:
        if not self.api_key:
            raise LLMUnavailableError("LLM_API_KEY is not configured")

        chat_messages = [{"role": "system", "content": system_prompt}]
        for m in messages:
            role = m.get("role", "user")
            if role not in ("user", "assistant", "system"):
                role = "user"
            chat_messages.append({"role": role, "content": m.get("content", "")})

        payload: Dict[str, Any] = {
            "model": self.model,
            "messages": chat_messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                resp = await client.post(
                    f"{self.base_url}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )
                resp.raise_for_status()
                data = resp.json()
        except httpx.TimeoutException as exc:
            raise LLMTimeoutError("OpenAI-compatible request timed out") from exc
        except httpx.HTTPError as exc:
            raise LLMUnavailableError(f"LLM request failed: {exc}") from exc

        try:
            text = data["choices"][0]["message"]["content"].strip()
            if not text:
                raise LLMResponseError("LLM returned empty text")
            return text
        except (IndexError, KeyError, TypeError, AttributeError) as exc:
            raise LLMResponseError(f"Unexpected OpenAI response structure: {exc}") from exc

    async def generate_json(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.1,
        max_tokens: int = 300,
    ) -> Dict[str, Any]:
        raw = await self.generate_text(
            system_prompt=system_prompt,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=True,
        )
        return _extract_json_object(raw)


def get_llm_provider(settings: Settings) -> Optional[LLMProvider]:
    """Return configured LLM provider adapter, or None if API key is missing."""
    if not settings.llm_api_key:
        return None
    provider = settings.llm_provider.strip().lower()
    if provider == "gemini":
        return GeminiAdapter(
            api_key=settings.llm_api_key,
            model=settings.llm_model,
            timeout_seconds=settings.llm_timeout_seconds,
        )
    return OpenAICompatAdapter(
        api_key=settings.llm_api_key,
        model=settings.llm_model,
        base_url=settings.llm_base_url,
        timeout_seconds=settings.llm_timeout_seconds,
    )
