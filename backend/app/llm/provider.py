from __future__ import annotations

import asyncio
import json
import re
import time
from typing import Any, AsyncIterator, Dict, List, Optional, Protocol

import httpx

from app.config.logging_config import logger
from app.config.settings import Settings

_ORIG_HTTPX_ASYNC_CLIENT = httpx.AsyncClient
_LLM_CLIENT_POOL: Dict[tuple[int, float], httpx.AsyncClient] = {}


def _is_httpx_mocked() -> bool:
    return httpx.AsyncClient is not _ORIG_HTTPX_ASYNC_CLIENT


def _get_pooled_llm_client(timeout_seconds: float) -> httpx.AsyncClient:
    loop = asyncio.get_running_loop()
    key = (id(loop), float(timeout_seconds))
    client = _LLM_CLIENT_POOL.get(key)
    if client is None or client.is_closed:
        client = _ORIG_HTTPX_ASYNC_CLIENT(
            timeout=httpx.Timeout(float(timeout_seconds), connect=5.0),
            limits=httpx.Limits(max_connections=30, max_keepalive_connections=15),
        )
        _LLM_CLIENT_POOL[key] = client
    return client


async def close_llm_http_clients() -> None:
    for client in list(_LLM_CLIENT_POOL.values()):
        if not client.is_closed:
            await client.aclose()
    _LLM_CLIENT_POOL.clear()


class LLMError(Exception):
    """Base exception for LLM provider failures."""

    error_code = "llm_error"
    http_status = 502
    retryable = True


class LLMNotConfiguredError(LLMError):
    """Raised when required LLM credentials or model configuration are missing."""

    error_code = "llm_not_configured"
    http_status = 503
    retryable = False


class LLMAuthError(LLMError):
    """Raised when upstream AI provider rejects authentication credentials."""

    error_code = "llm_auth_failed"
    http_status = 503
    retryable = False


class LLMRateLimitError(LLMError):
    """Raised when upstream AI provider enforces a rate limit / quota cap."""

    error_code = "llm_rate_limited"
    http_status = 429
    retryable = True


class LLMUnavailableError(LLMError):
    """Raised when the upstream AI endpoint cannot be reached or fails (5xx)."""

    error_code = "llm_unavailable"
    http_status = 503
    retryable = True


class LLMTimeoutError(LLMError):
    """Raised when the upstream LLM request exceeds timeout."""

    error_code = "llm_timeout"
    http_status = 504
    retryable = True


class LLMResponseError(LLMError):
    """Raised when the upstream LLM returns malformed or empty output."""

    error_code = "llm_invalid_response"
    http_status = 502
    retryable = True


class LLMProvider(Protocol):
    provider_name: str
    model_name: str

    async def generate_text(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 400,
    ) -> str: ...

    async def generate_json(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.1,
        max_tokens: int = 320,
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


def _map_http_status_error(
    provider: str, status_code: int, detail_hint: str = ""
) -> LLMError:
    suffix = f" ({detail_hint})" if detail_hint else ""
    lower_hint = detail_hint.lower()
    if status_code in (401, 403) or (
        status_code == 400
        and any(tok in lower_hint for tok in ("api key", "api_key", "invalid key", "unauthorized"))
    ):
        return LLMAuthError(
            f"{provider} rejected the API key (HTTP {status_code}). Check LLM_API_KEY in backend/.env{suffix}."
        )
    if status_code == 429:
        return LLMRateLimitError(
            f"{provider} rate limit exceeded (HTTP 429). Please wait a moment and retry{suffix}."
        )
    if status_code in (400, 404, 422):
        return LLMResponseError(
            f"{provider} rejected the request (HTTP {status_code}){suffix}."
        )
    return LLMUnavailableError(
        f"{provider} service error (HTTP {status_code}){suffix}."
    )


def _extract_upstream_error_detail(resp: httpx.Response) -> str:
    try:
        body = resp.json()
        if isinstance(body, dict):
            err = body.get("error")
            if isinstance(err, dict):
                return str(err.get("message", ""))[:160]
            if isinstance(err, str):
                return err[:160]
    except Exception:
        pass
    return ""


def _parse_retry_after_seconds(resp: httpx.Response, default_delay: float) -> float:
    raw = resp.headers.get("Retry-After")
    if not raw:
        return default_delay
    try:
        return max(0.2, min(3.0, float(raw.strip())))
    except ValueError:
        return default_delay


def _extract_gemini_parts_text(parts: List[Dict[str, Any]]) -> str:
    """Extract visible non-thinking text parts from Gemini candidates."""
    chunks: List[str] = []
    for p in parts:
        if p.get("thought") is True:
            continue
        txt = p.get("text")
        if isinstance(txt, str) and txt:
            chunks.append(txt)
    return "".join(chunks)


class GeminiAdapter:
    """Async adapter for Google Gemini REST API with bounded retries and thinking control."""

    provider_name = "gemini"

    def __init__(
        self,
        api_key: str,
        model: str,
        timeout_seconds: float = 15.0,
        max_retries: int = 2,
        retry_backoff_seconds: float = 0.6,
    ) -> None:
        self.api_key = api_key.strip()
        self.model = model.strip()
        self.model_name = self.model
        self.timeout_seconds = timeout_seconds
        self.max_retries = max(0, max_retries)
        self.retry_backoff_seconds = max(0.1, retry_backoff_seconds)

    def _build_contents(self, messages: List[Dict[str, str]]) -> List[Dict[str, Any]]:
        contents: List[Dict[str, Any]] = []
        for m in messages:
            text = (m.get("content") or "").strip()
            if not text:
                continue
            role = "model" if m.get("role") == "assistant" else "user"
            if contents and contents[-1]["role"] == role:
                contents[-1]["parts"][0]["text"] += f"\n{text}"
            else:
                contents.append({"role": role, "parts": [{"text": text}]})

        if not contents:
            contents.append({"role": "user", "parts": [{"text": "Hello"}]})
        elif contents[0]["role"] == "model":
            contents.insert(0, {"role": "user", "parts": [{"text": "(Session started)"}]})
        return contents

    def _build_generation_config(
        self,
        temperature: float,
        max_tokens: int,
        json_mode: bool = False,
    ) -> Dict[str, Any]:
        # Floor at 256 tokens to prevent truncated output on short-turn responses
        safe_max = max(256, int(max_tokens)) if not json_mode else max(256, int(max_tokens))
        cfg: Dict[str, Any] = {
            "temperature": temperature,
            "maxOutputTokens": safe_max,
        }
        if json_mode:
            cfg["responseMimeType"] = "application/json"
        if "2.5" in self.model:
            cfg["thinkingConfig"] = {"thinkingBudget": 0}
        elif "3." in self.model and "flash" in self.model and "preview" not in self.model:
            cfg["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}
        return cfg

    async def verify_connectivity(self) -> Dict[str, Any]:
        started = time.perf_counter()
        sample = await self.generate_text(
            system_prompt="Reply with only the word ok.",
            messages=[{"role": "user", "content": "ping"}],
            temperature=0.0,
            max_tokens=32,
        )
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        return {
            "ok": True,
            "provider": self.provider_name,
            "model": self.model,
            "latency_ms": elapsed_ms,
            "sample": sample[:24],
        }

    async def generate_text(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 400,
        json_mode: bool = False,
    ) -> str:
        if not self.api_key:
            raise LLMNotConfiguredError(
                "AI provider 'gemini' is not configured: missing LLM_API_KEY in backend/.env."
            )

        payload: Dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": self._build_contents(messages),
            "generationConfig": self._build_generation_config(
                temperature=temperature,
                max_tokens=max_tokens,
                json_mode=json_mode,
            ),
        }

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:generateContent"
        )

        last_error: Optional[LLMError] = None
        for attempt in range(self.max_retries + 1):
            started = time.perf_counter()
            try:
                if _is_httpx_mocked():
                    async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                        resp = await client.post(
                            url,
                            headers={
                                "x-goog-api-key": self.api_key,
                                "Content-Type": "application/json",
                            },
                            json=payload,
                        )
                else:
                    client = _get_pooled_llm_client(self.timeout_seconds)
                    resp = await client.post(
                        url,
                        headers={
                            "x-goog-api-key": self.api_key,
                            "Content-Type": "application/json",
                        },
                        json=payload,
                    )
            except httpx.TimeoutException as exc:
                logger.warning(
                    "LLM request timeout | provider=gemini model=%s attempt=%d/%d",
                    self.model,
                    attempt + 1,
                    self.max_retries + 1,
                )
                last_error = LLMTimeoutError("Gemini request timed out. Please retry.")
                if attempt < self.max_retries:
                    await asyncio.sleep(self.retry_backoff_seconds * (2**attempt))
                    continue
                raise last_error from exc
            except httpx.HTTPError as exc:
                logger.warning(
                    "LLM network error | provider=gemini model=%s attempt=%d/%d err=%s",
                    self.model,
                    attempt + 1,
                    self.max_retries + 1,
                    type(exc).__name__,
                )
                last_error = LLMUnavailableError(f"Could not reach Gemini API: {exc}")
                if attempt < self.max_retries:
                    await asyncio.sleep(self.retry_backoff_seconds * (2**attempt))
                    continue
                raise last_error from exc

            elapsed_ms = int((time.perf_counter() - started) * 1000)
            logger.info(
                "LLM API response | provider=gemini model=%s json=%s status=%s attempt=%d duration_ms=%d",
                self.model,
                json_mode,
                resp.status_code,
                attempt + 1,
                elapsed_ms,
            )

            if resp.status_code >= 400:
                detail = _extract_upstream_error_detail(resp)
                mapped = _map_http_status_error("Gemini", resp.status_code, detail)
                if resp.status_code in (429, 500, 502, 503, 504) and attempt < self.max_retries:
                    delay = _parse_retry_after_seconds(
                        resp, self.retry_backoff_seconds * (2**attempt)
                    )
                    await asyncio.sleep(delay)
                    last_error = mapped
                    continue
                raise mapped

            try:
                data = resp.json()
                candidates = data.get("candidates") or []
                parts = candidates[0]["content"]["parts"]
                text = _extract_gemini_parts_text(parts).strip()
                if not text:
                    raise LLMResponseError("Gemini returned an empty response.")
                return text
            except (IndexError, KeyError, TypeError, ValueError) as exc:
                raise LLMResponseError(f"Unexpected Gemini response format: {exc}") from exc

        raise last_error or LLMUnavailableError("Gemini request failed after retries.")

    async def generate_json(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.1,
        max_tokens: int = 320,
    ) -> Dict[str, Any]:
        raw = await self.generate_text(
            system_prompt=system_prompt,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=True,
        )
        return _extract_json_object(raw)

    async def generate_text_stream(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 400,
    ) -> AsyncIterator[str]:
        if not self.api_key:
            raise LLMNotConfiguredError(
                "AI provider 'gemini' is not configured: missing LLM_API_KEY in backend/.env."
            )
        payload: Dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": self._build_contents(messages),
            "generationConfig": self._build_generation_config(
                temperature=temperature,
                max_tokens=max_tokens,
                json_mode=False,
            ),
        }
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:streamGenerateContent?alt=sse"
        )

        for attempt in range(self.max_retries + 1):
            emitted_any = False
            try:
                if _is_httpx_mocked():
                    async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                        async with client.stream(
                            "POST",
                            url,
                            headers={
                                "x-goog-api-key": self.api_key,
                                "Content-Type": "application/json",
                            },
                            json=payload,
                        ) as resp:
                            if resp.status_code >= 400:
                                await resp.aread()
                                detail = _extract_upstream_error_detail(resp)
                                mapped = _map_http_status_error("Gemini", resp.status_code, detail)
                                if (
                                    resp.status_code in (429, 500, 502, 503, 504)
                                    and attempt < self.max_retries
                                ):
                                    delay = _parse_retry_after_seconds(
                                        resp, self.retry_backoff_seconds * (2**attempt)
                                    )
                                    await asyncio.sleep(delay)
                                    continue
                                raise mapped

                            async for line in resp.aiter_lines():
                                if not line.startswith("data:"):
                                    continue
                                raw_data = line[5:].strip()
                                if not raw_data or raw_data == "[DONE]":
                                    continue
                                try:
                                    chunk = json.loads(raw_data)
                                    parts = chunk["candidates"][0]["content"]["parts"]
                                    delta = _extract_gemini_parts_text(parts)
                                    if delta:
                                        emitted_any = True
                                        yield delta
                                except (KeyError, IndexError, TypeError, ValueError):
                                    continue
                            return
                else:
                    client = _get_pooled_llm_client(self.timeout_seconds)
                    async with client.stream(
                        "POST",
                        url,
                        headers={
                            "x-goog-api-key": self.api_key,
                            "Content-Type": "application/json",
                        },
                        json=payload,
                    ) as resp:
                        if resp.status_code >= 400:
                            await resp.aread()
                            detail = _extract_upstream_error_detail(resp)
                            mapped = _map_http_status_error("Gemini", resp.status_code, detail)
                            if (
                                resp.status_code in (429, 500, 502, 503, 504)
                                and attempt < self.max_retries
                            ):
                                delay = _parse_retry_after_seconds(
                                    resp, self.retry_backoff_seconds * (2**attempt)
                                )
                                await asyncio.sleep(delay)
                                continue
                            raise mapped

                        async for line in resp.aiter_lines():
                            if not line.startswith("data:"):
                                continue
                            raw_data = line[5:].strip()
                            if not raw_data or raw_data == "[DONE]":
                                continue
                            try:
                                chunk = json.loads(raw_data)
                                parts = chunk["candidates"][0]["content"]["parts"]
                                delta = _extract_gemini_parts_text(parts)
                                if delta:
                                    emitted_any = True
                                    yield delta
                            except (KeyError, IndexError, TypeError, ValueError):
                                continue
                        return
            except httpx.TimeoutException as exc:
                if not emitted_any and attempt < self.max_retries:
                    await asyncio.sleep(self.retry_backoff_seconds * (2**attempt))
                    continue
                raise LLMTimeoutError("Gemini streaming timed out. Please retry.") from exc
            except httpx.HTTPError as exc:
                if not emitted_any and attempt < self.max_retries:
                    await asyncio.sleep(self.retry_backoff_seconds * (2**attempt))
                    continue
                raise LLMUnavailableError(f"Could not reach Gemini API: {exc}") from exc


class OpenAICompatAdapter:
    """Async adapter for OpenAI-compatible chat completions APIs (OpenAI, Groq, OpenRouter, Ollama)."""

    def __init__(
        self,
        provider_name: str,
        api_key: str,
        model: str,
        base_url: str = "",
        timeout_seconds: float = 15.0,
        require_api_key: bool = True,
        max_retries: int = 2,
        retry_backoff_seconds: float = 0.6,
    ) -> None:
        self.provider_name = provider_name
        self.api_key = api_key.strip()
        self.model = model.strip()
        self.model_name = self.model
        self.base_url = (base_url or "https://api.openai.com/v1").rstrip("/")
        self.timeout_seconds = timeout_seconds
        self.require_api_key = require_api_key
        self.max_retries = max(0, max_retries)
        self.retry_backoff_seconds = max(0.1, retry_backoff_seconds)

    async def verify_connectivity(self) -> Dict[str, Any]:
        started = time.perf_counter()
        sample = await self.generate_text(
            system_prompt="Reply with only the word ok.",
            messages=[{"role": "user", "content": "ping"}],
            temperature=0.0,
            max_tokens=32,
        )
        return {
            "ok": True,
            "provider": self.provider_name,
            "model": self.model,
            "latency_ms": int((time.perf_counter() - started) * 1000),
            "sample": sample[:24],
        }

    async def generate_text(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 400,
        json_mode: bool = False,
    ) -> str:
        if self.require_api_key and not self.api_key:
            raise LLMNotConfiguredError(
                f"AI provider '{self.provider_name}' is not configured: missing LLM_API_KEY in backend/.env."
            )

        chat_messages = [{"role": "system", "content": system_prompt}]
        for m in messages:
            content = (m.get("content") or "").strip()
            if not content:
                continue
            role = m.get("role", "user")
            if role not in ("user", "assistant", "system"):
                role = "user"
            chat_messages.append({"role": role, "content": content})

        payload: Dict[str, Any] = {
            "model": self.model,
            "messages": chat_messages,
            "temperature": temperature,
            "max_tokens": max(120, int(max_tokens)),
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"

        last_error: Optional[LLMError] = None
        for attempt in range(self.max_retries + 1):
            started = time.perf_counter()
            try:
                if _is_httpx_mocked():
                    async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                        resp = await client.post(
                            f"{self.base_url}/chat/completions",
                            headers=headers,
                            json=payload,
                        )
                else:
                    client = _get_pooled_llm_client(self.timeout_seconds)
                    resp = await client.post(
                        f"{self.base_url}/chat/completions",
                        headers=headers,
                        json=payload,
                    )
            except httpx.TimeoutException as exc:
                last_error = LLMTimeoutError(
                    f"{self.provider_name} request timed out. Please retry."
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(self.retry_backoff_seconds * (2**attempt))
                    continue
                raise last_error from exc
            except httpx.HTTPError as exc:
                last_error = LLMUnavailableError(f"Could not reach {self.provider_name}: {exc}")
                if attempt < self.max_retries:
                    await asyncio.sleep(self.retry_backoff_seconds * (2**attempt))
                    continue
                raise last_error from exc

            elapsed_ms = int((time.perf_counter() - started) * 1000)
            logger.info(
                "LLM API response | provider=%s model=%s json=%s status=%s attempt=%d duration_ms=%d",
                self.provider_name,
                self.model,
                json_mode,
                resp.status_code,
                attempt + 1,
                elapsed_ms,
            )

            if resp.status_code >= 400:
                detail = _extract_upstream_error_detail(resp)
                mapped = _map_http_status_error(self.provider_name, resp.status_code, detail)
                if resp.status_code in (429, 500, 502, 503, 504) and attempt < self.max_retries:
                    delay = _parse_retry_after_seconds(
                        resp, self.retry_backoff_seconds * (2**attempt)
                    )
                    await asyncio.sleep(delay)
                    last_error = mapped
                    continue
                raise mapped

            try:
                data = resp.json()
                text = data["choices"][0]["message"]["content"].strip()
                if not text:
                    raise LLMResponseError(f"{self.provider_name} returned an empty response.")
                return text
            except (IndexError, KeyError, TypeError, AttributeError, ValueError) as exc:
                raise LLMResponseError(f"Unexpected {self.provider_name} response format: {exc}") from exc

        raise last_error or LLMUnavailableError(f"{self.provider_name} request failed.")

    async def generate_json(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.1,
        max_tokens: int = 320,
    ) -> Dict[str, Any]:
        raw = await self.generate_text(
            system_prompt=system_prompt,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=True,
        )
        return _extract_json_object(raw)

    async def generate_text_stream(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 400,
    ) -> AsyncIterator[str]:
        if self.require_api_key and not self.api_key:
            raise LLMNotConfiguredError(
                f"AI provider '{self.provider_name}' is not configured: missing LLM_API_KEY in backend/.env."
            )
        chat_messages = [{"role": "system", "content": system_prompt}]
        for m in messages:
            content = (m.get("content") or "").strip()
            if not content:
                continue
            role = m.get("role", "user")
            if role not in ("user", "assistant", "system"):
                role = "user"
            chat_messages.append({"role": role, "content": content})
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        payload: Dict[str, Any] = {
            "model": self.model,
            "messages": chat_messages,
            "temperature": temperature,
            "max_tokens": max(120, int(max_tokens)),
            "stream": True,
        }
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                async with client.stream(
                    "POST",
                    f"{self.base_url}/chat/completions",
                    headers=headers,
                    json=payload,
                ) as resp:
                    if resp.status_code >= 400:
                        await resp.aread()
                        detail = _extract_upstream_error_detail(resp)
                        raise _map_http_status_error(self.provider_name, resp.status_code, detail)
                    async for line in resp.aiter_lines():
                        if not line.startswith("data:"):
                            continue
                        raw_data = line[5:].strip()
                        if not raw_data or raw_data == "[DONE]":
                            continue
                        try:
                            chunk = json.loads(raw_data)
                            delta = chunk["choices"][0]["delta"].get("content", "")
                            if delta:
                                yield delta
                        except (KeyError, IndexError, TypeError, ValueError):
                            continue
        except httpx.TimeoutException as exc:
            raise LLMTimeoutError(f"{self.provider_name} streaming timed out. Please retry.") from exc
        except httpx.HTTPError as exc:
            raise LLMUnavailableError(f"Could not reach {self.provider_name}: {exc}") from exc


def get_llm_provider(settings: Settings) -> Optional[LLMProvider]:
    """Return configured LLM provider adapter, or None if credentials are missing."""
    provider = settings.llm_provider.strip().lower()
    if provider == "ollama":
        base_url = settings.llm_base_url or "http://127.0.0.1:11434/v1"
        return OpenAICompatAdapter(
            provider_name="ollama",
            api_key=settings.llm_api_key or "ollama",
            model=settings.llm_model,
            base_url=base_url,
            timeout_seconds=settings.llm_timeout_seconds,
            require_api_key=False,
            max_retries=settings.llm_max_retries,
            retry_backoff_seconds=settings.llm_retry_backoff_seconds,
        )

    if not settings.llm_api_key.strip():
        return None

    if provider == "gemini":
        return GeminiAdapter(
            api_key=settings.llm_api_key,
            model=settings.llm_model,
            timeout_seconds=settings.llm_timeout_seconds,
            max_retries=settings.llm_max_retries,
            retry_backoff_seconds=settings.llm_retry_backoff_seconds,
        )

    default_urls = {
        "openai": "https://api.openai.com/v1",
        "groq": "https://api.groq.com/openai/v1",
        "openrouter": "https://openrouter.ai/api/v1",
    }
    return OpenAICompatAdapter(
        provider_name=provider or "openai",
        api_key=settings.llm_api_key,
        model=settings.llm_model,
        base_url=settings.llm_base_url or default_urls.get(provider, "https://api.openai.com/v1"),
        timeout_seconds=settings.llm_timeout_seconds,
        max_retries=settings.llm_max_retries,
        retry_backoff_seconds=settings.llm_retry_backoff_seconds,
    )
