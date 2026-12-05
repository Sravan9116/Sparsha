import { Capacitor } from '@capacitor/core';
import type {
  ActiveGameState,
  ChatResponse,
  GameActionResponse,
  GamePayload,
  GameType,
  InsightsResponse,
  Language,
  LanguageMode,
  ModeType,
  ProfileResponse,
  ResponseLength,
  SessionCreateResponse,
  SessionHistoryResponse,
  SessionListResponse,
  SessionPreferenceResponse,
  TTSVoiceCatalogResponse,
  TaskHistoryResponse,
  TaskLogStatus,
  UserTaskLogItem,
  WellnessTasksListResponse,
} from '../types/api';

export const API_BASE_OVERRIDE_KEY = 'sparsha_api_base_override_v1';
const DEFAULT_LAN_API_BASE = 'http://172.22.4.70:8000';
const EMULATOR_API_BASE = 'http://10.0.2.2:8000';

let runtimeResolvedBaseUrl: string | null = null;

export function isLoopbackUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '[::1]'
    );
  } catch {
    return /localhost|127\.0\.0\.1/.test(rawUrl);
  }
}

function isLikelyAndroidEmulator(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /generic|emulator|sdk_gphone|goldfish|ranchu|vbox/i.test(navigator.userAgent || '');
}

export function resolveApiBaseUrl(): string {
  const isNative = Capacitor.isNativePlatform();
  const isAndroid = isNative && Capacitor.getPlatform() === 'android';

  try {
    const override = window.localStorage.getItem(API_BASE_OVERRIDE_KEY)?.trim().replace(/\/+$/, '');
    if (override && /^https?:\/\//i.test(override)) {
      if (isNative && isLoopbackUrl(override)) {
        window.localStorage.removeItem(API_BASE_OVERRIDE_KEY);
      } else {
        return override;
      }
    }
  } catch {
    // ignore storage access issues
  }

  const envUrl = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '')
    .trim()
    .replace(/\/+$/, '');

  if (isNative) {
    if (envUrl && !isLoopbackUrl(envUrl)) {
      return isAndroid && isLikelyAndroidEmulator() ? EMULATOR_API_BASE : envUrl;
    }
    return isAndroid && isLikelyAndroidEmulator() ? EMULATOR_API_BASE : DEFAULT_LAN_API_BASE;
  }

  if (typeof window !== 'undefined') {
    const pageHost = window.location.hostname;
    if (pageHost && !isLoopbackUrl(`http://${pageHost}`) && (!envUrl || isLoopbackUrl(envUrl))) {
      return `http://${pageHost}:8000`;
    }
  }

  return envUrl || 'http://127.0.0.1:8000';
}

export function getApiBaseUrl(): string {
  return (runtimeResolvedBaseUrl || resolveApiBaseUrl()).replace(/\/+$/, '');
}

export function getApiBaseOverride(): string {
  try {
    return window.localStorage.getItem(API_BASE_OVERRIDE_KEY) || '';
  } catch {
    return '';
  }
}

export function setApiBaseOverride(nextUrl: string | null): string {
  const clean = (nextUrl || '').trim().replace(/\/+$/, '');
  try {
    if (!clean) {
      window.localStorage.removeItem(API_BASE_OVERRIDE_KEY);
    } else {
      window.localStorage.setItem(API_BASE_OVERRIDE_KEY, clean);
    }
  } catch {
    // ignore storage errors
  }
  runtimeResolvedBaseUrl = null;
  return getApiBaseUrl();
}

export interface ServerHealthProbeResult {
  ok: boolean;
  url: string;
  latencyMs: number;
  llmConfigured?: boolean;
  llmModel?: string;
  error?: string;
}

export async function probeServerHealth(
  candidateUrl?: string,
  timeoutMs = 4500
): Promise<ServerHealthProbeResult> {
  const target = (candidateUrl || getApiBaseUrl()).replace(/\/+$/, '');
  const started = performance.now();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${target}/api/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - started);
    if (!resp.ok) {
      return {
        ok: false,
        url: target,
        latencyMs,
        error: `HTTP ${resp.status} from ${target}`,
      };
    }
    const body = await resp.json();
    return {
      ok: true,
      url: target,
      latencyMs,
      llmConfigured: Boolean(body?.llm_configured),
      llmModel: body?.llm_model ? String(body.llm_model) : undefined,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - started);
    const reason =
      err instanceof DOMException && err.name === 'AbortError'
        ? `Timed out after ${timeoutMs}ms reaching ${target}`
        : `Unable to reach ${target}`;
    return { ok: false, url: target, latencyMs, error: reason };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function probeAndAutoSelectBaseUrl(): Promise<ServerHealthProbeResult> {
  const primary = resolveApiBaseUrl();
  const firstCheck = await probeServerHealth(primary, 3200);
  if (firstCheck.ok) {
    runtimeResolvedBaseUrl = primary;
    return firstCheck;
  }

  const fallbacks: string[] = [];
  if (Capacitor.isNativePlatform()) {
    if (primary !== EMULATOR_API_BASE) fallbacks.push(EMULATOR_API_BASE);
    if (primary !== DEFAULT_LAN_API_BASE) fallbacks.push(DEFAULT_LAN_API_BASE);
  } else if (
    typeof window !== 'undefined' &&
    isLoopbackUrl(`http://${window.location.hostname}`) &&
    !isLoopbackUrl(primary)
  ) {
    // Only on desktop localhost browser: fall back to 127.0.0.1 if LAN loopback blocked
    fallbacks.push('http://127.0.0.1:8000');
  }

  for (const candidate of fallbacks) {
    const res = await probeServerHealth(candidate, 2500);
    if (res.ok) {
      runtimeResolvedBaseUrl = candidate;
      return res;
    }
  }
  return firstCheck;
}

export class ApiError extends Error {
  status: number;
  errorCode?: string;
  constructor(message: string, status: number, errorCode?: string) {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
  }
}

export function friendlyApiError(err: unknown): {
  message: string;
  errorCode?: string;
  retryable: boolean;
} {
  if (err instanceof ApiError) {
    const code = err.errorCode;
    if (code === 'llm_not_configured') {
      return {
        message:
          err.message ||
          "Sparsha's AI provider isn't configured yet (missing LLM_API_KEY in backend/.env). Add a valid key, restart the backend, and retry.",
        errorCode: code,
        retryable: true,
      };
    }
    if (code === 'llm_auth_failed') {
      return {
        message:
          err.message ||
          "Sparsha's AI API key was rejected by the provider. Check backend/.env and retry.",
        errorCode: code,
        retryable: true,
      };
    }
    if (code === 'llm_rate_limited' || err.status === 429) {
      return {
        message:
          err.message ||
          'The AI provider is temporarily rate-limited. Wait a moment and tap Retry.',
        errorCode: code || 'llm_rate_limited',
        retryable: true,
      };
    }
    if (code === 'llm_timeout' || err.status === 408 || err.status === 504) {
      return {
        message:
          err.message ||
          'The AI response timed out. Check your connection and tap Retry.',
        errorCode: code || 'llm_timeout',
        retryable: true,
      };
    }
    if (code === 'llm_unavailable' || err.status === 502 || err.status === 503) {
      return {
        message:
          err.message ||
          'The AI service is temporarily unavailable right now. Please tap Retry.',
        errorCode: code || 'llm_unavailable',
        retryable: true,
      };
    }
    if (err.status === 401) {
      return {
        message: err.message || 'Your session expired. Please sign in again.',
        errorCode: code || 'auth_required',
        retryable: false,
      };
    }
    if (err.status === 0 || code === 'network_error') {
      const targetUrl = getApiBaseUrl();
      return {
        message:
          err.message ||
          `Unable to reach the Sparsha server at ${targetUrl}. Check Wi-Fi, server host 0.0.0.0:8000, and firewall, then tap Retry.`,
        errorCode: code || 'network_error',
        retryable: true,
      };
    }
    return {
      message: err.message,
      errorCode: code,
      retryable: err.status >= 500 || err.status === 0,
    };
  }
  return {
    message:
      err instanceof Error
        ? err.message
        : 'Something went wrong talking to Sparsha. Please tap Retry.',
    errorCode: 'unknown_error',
    retryable: true,
  };
}

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function apiRequest<T>(
  path: string,
  token: string | null,
  options: RequestInit = {},
  timeoutMs = 20000
): Promise<T> {
  if (!token) {
    unauthorizedHandler?.();
    throw new ApiError('Please sign in or create an account to continue.', 401, 'auth_required');
  }

  const method = (options.method || 'GET').toUpperCase();
  const maxRetries = method === 'GET' ? 2 : 0;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...((options.headers as Record<string, string>) || {}),
  };

  let lastErr: ApiError | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const baseUrl = getApiBaseUrl();

    try {
      const resp = await fetch(`${baseUrl}${path}`, {
        ...options,
        headers,
        signal: controller.signal,
      });
      if (!resp.ok) {
        let detail = `Request failed (${resp.status})`;
        let errorCode = resp.headers.get('X-Sparsha-Error-Code') || undefined;
        try {
          const errBody = await resp.json();
          if (errBody?.detail) detail = String(errBody.detail);
          if (!errorCode && errBody?.error_code) errorCode = String(errBody.error_code);
        } catch {
          // ignore JSON parse error
        }
        if (resp.status === 401) {
          unauthorizedHandler?.();
        }
        const apiErr = new ApiError(detail, resp.status, errorCode);
        if (attempt < maxRetries && [502, 503, 504].includes(resp.status)) {
          lastErr = apiErr;
          await waitMs(350 * 2 ** attempt);
          continue;
        }
        throw apiErr;
      }
      return (await resp.json()) as T;
    } catch (err) {
      if (err instanceof ApiError) {
        if (attempt < maxRetries && [502, 503, 504].includes(err.status)) {
          lastErr = err;
          await waitMs(350 * 2 ** attempt);
          continue;
        }
        throw err;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new ApiError('The connection timed out. Please try again or use text mode.', 408, 'llm_timeout');
      }
      const netErr = new ApiError(
        `Unable to reach the Sparsha server at ${baseUrl}.`,
        0,
        'network_error'
      );
      if (attempt < maxRetries) {
        lastErr = netErr;
        await waitMs(350 * 2 ** attempt);
        continue;
      }
      throw netErr;
    } finally {
      window.clearTimeout(timer);
    }
  }
  throw lastErr || new ApiError(`Unable to reach the Sparsha server at ${getApiBaseUrl()}.`, 0, 'network_error');
}

export interface TTSAudioResult {
  blobUrl: string;
  voiceUsed: string;
  fallbackUsed: boolean;
  fallbackReason: string | null;
  provider: string;
}

export interface StreamHandlers {
  onStatus?: (status: { stage: 'sending' | 'understanding' | 'generating' }) => void;
  onMeta?: (meta: { mode: ModeType; language_used: Language; stop_voice: boolean }) => void;
  onDelta?: (delta: string) => void;
  onReplace?: (text: string) => void;
  onDone: (res: ChatResponse) => void;
  signal?: AbortSignal;
}

export const sparshaApi = {
  listSessions: (token: string | null) =>
    apiRequest<SessionListResponse>('/api/sessions', token),

  getSessionMessages: (token: string | null, sessionId: string) =>
    apiRequest<SessionHistoryResponse>(`/api/session/${sessionId}/messages`, token),

  createSession: (token: string | null, language: Language, humorEnabled: boolean) =>
    apiRequest<SessionCreateResponse>('/api/session', token, {
      method: 'POST',
      body: JSON.stringify({ language, humor_enabled: humorEnabled }),
    }),

  deleteSession: (token: string | null, sessionId: string) =>
    apiRequest<{ deleted: boolean }>(`/api/session/${sessionId}`, token, {
      method: 'DELETE',
    }),

  updatePreference: (
    token: string | null,
    sessionId: string,
    patch: {
      mode?: Exclude<ModeType, 'SAFETY'>;
      humor_enabled?: boolean;
      preferred_language?: Language;
    }
  ) =>
    apiRequest<SessionPreferenceResponse>(`/api/session/${sessionId}/preference`, token, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  sendChat: (
    token: string | null,
    payload: {
      session_id: string;
      message: string;
      language: LanguageMode;
      input_type: 'voice' | 'text';
      response_length?: ResponseLength;
    }
  ) =>
    apiRequest<ChatResponse>('/api/chat', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  sendChatStream: async (
    token: string | null,
    payload: {
      session_id: string;
      message: string;
      language: LanguageMode;
      input_type: 'voice' | 'text';
      response_length?: ResponseLength;
    },
    handlers: StreamHandlers
  ): Promise<void> => {
    if (!token) {
      unauthorizedHandler?.();
      throw new ApiError('Please sign in or create an account to continue.', 401, 'auth_required');
    }

    let resp: Response;
    const baseUrl = getApiBaseUrl();
    handlers.onStatus?.({ stage: 'sending' });
    try {
      resp = await fetch(`${baseUrl}/api/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
        signal: handlers.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      throw new ApiError(
        `Unable to reach the Sparsha server at ${baseUrl}.`,
        0,
        'network_error'
      );
    }

    if (!resp.ok) {
      let detail = `Request failed (${resp.status})`;
      let errorCode = resp.headers.get('X-Sparsha-Error-Code') || undefined;
      try {
        const errBody = await resp.json();
        if (errBody?.detail) detail = String(errBody.detail);
        if (!errorCode && errBody?.error_code) errorCode = String(errBody.error_code);
      } catch {
        // ignore JSON parse errors
      }
      if (resp.status === 401) unauthorizedHandler?.();
      throw new ApiError(detail, resp.status, errorCode);
    }

    if (!resp.body) {
      const full = await apiRequest<ChatResponse>('/api/chat', token, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      handlers.onDone(full);
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finished = false;

    const dispatchBlock = (block: string) => {
      const lines = block.split(/\r?\n/);
      let eventName = 'message';
      const dataLines: string[] = [];
      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }
      if (dataLines.length === 0) return;
      const parsed = JSON.parse(dataLines.join('\n'));
      if (eventName === 'status') {
        const st = String(parsed.stage || '');
        if (st === 'understanding' || st === 'generating' || st === 'sending') {
          handlers.onStatus?.({ stage: st });
        }
      } else if (eventName === 'meta') {
        handlers.onMeta?.(parsed);
      } else if (eventName === 'delta') {
        handlers.onDelta?.(String(parsed.text || ''));
      } else if (eventName === 'replace') {
        handlers.onReplace?.(String(parsed.text || ''));
      } else if (eventName === 'error') {
        throw new ApiError(
          String(parsed.detail || 'Streaming error'),
          Number(parsed.status_code || 500),
          parsed.error_code ? String(parsed.error_code) : undefined
        );
      } else if (eventName === 'done') {
        finished = true;
        handlers.onDone(parsed as ChatResponse);
      }
    };

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let sepIndex = buffer.indexOf('\n\n');
        while (sepIndex !== -1) {
          const block = buffer.slice(0, sepIndex).trim();
          buffer = buffer.slice(sepIndex + 2);
          if (block) dispatchBlock(block);
          sepIndex = buffer.indexOf('\n\n');
        }
      }
      if (buffer.trim()) {
        dispatchBlock(buffer.trim());
      }
    } catch (err) {
      if (err instanceof ApiError) throw err;
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      throw new ApiError('Connection interrupted before completing the reply.', 0, 'network_error');
    }
    if (!finished) {
      throw new ApiError('Stream ended before receiving a complete reply.', 502, 'stream_error');
    }
  },

  getRandomGame: (token: string | null, language: Language, type?: GameType) => {
    const query = new URLSearchParams({ language });
    if (type) query.set('type', type);
    return apiRequest<GamePayload>(`/api/games/random?${query.toString()}`, token);
  },

  getProfile: (token: string | null) =>
    apiRequest<ProfileResponse>('/api/me/profile', token),

  updateProfile: (
    token: string | null,
    patch: Partial<
      Pick<
        ProfileResponse,
        | 'full_name'
        | 'avatar_url'
        | 'preferred_language'
        | 'humor_enabled'
        | 'voice_pref'
        | 'preferred_voice_id'
        | 'speech_rate'
        | 'language_mode'
        | 'response_length'
        | 'sound_enabled'
        | 'games_enabled'
        | 'tasks_enabled'
      >
    >
  ) =>
    apiRequest<ProfileResponse>('/api/me/profile', token, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteAllMyData: (token: string | null) =>
    apiRequest<{ deleted: boolean }>('/api/me/data', token, {
      method: 'DELETE',
    }),

  listTtsVoices: async (): Promise<TTSVoiceCatalogResponse> => {
    const baseUrl = getApiBaseUrl();
    const resp = await fetch(`${baseUrl}/api/tts/voices`);
    if (!resp.ok) throw new ApiError('Could not load voice catalog.', resp.status);
    return (await resp.json()) as TTSVoiceCatalogResponse;
  },

  previewTtsVoice: async (
    payload: { voice_id: string; language: Language; speed: number },
    signal?: AbortSignal
  ): Promise<TTSAudioResult> => {
    const baseUrl = getApiBaseUrl();
    let resp: Response;
    try {
      resp = await fetch(`${baseUrl}/api/tts/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      throw new ApiError(`Unable to reach ${baseUrl} for voice preview.`, 0, 'network_error');
    }
    if (!resp.ok) {
      throw new ApiError(`Voice preview failed (${resp.status})`, resp.status);
    }
    const blob = await resp.blob();
    return {
      blobUrl: URL.createObjectURL(blob),
      voiceUsed: resp.headers.get('X-Sparsha-Voice-Used') || payload.voice_id,
      fallbackUsed: resp.headers.get('X-Sparsha-TTS-Fallback') === 'true',
      fallbackReason: resp.headers.get('X-Sparsha-TTS-Fallback-Reason'),
      provider: resp.headers.get('X-Sparsha-TTS-Provider') || 'edge',
    };
  },

  speakTts: async (
    token: string | null,
    payload: { text: string; voice_id?: string; language?: LanguageMode; speed: number },
    signal?: AbortSignal
  ): Promise<TTSAudioResult> => {
    if (!token) {
      throw new ApiError(PROTECTED_AUTH_ERR, 401);
    }
    const baseUrl = getApiBaseUrl();
    let resp: Response;
    try {
      resp = await fetch(`${baseUrl}/api/tts/speak`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
        signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      throw new ApiError(`Unable to reach ${baseUrl} for speech synthesis.`, 0, 'network_error');
    }
    if (!resp.ok) {
      if (resp.status === 401) unauthorizedHandler?.();
      throw new ApiError(`TTS synthesis failed (${resp.status})`, resp.status);
    }
    const blob = await resp.blob();
    return {
      blobUrl: URL.createObjectURL(blob),
      voiceUsed: resp.headers.get('X-Sparsha-Voice-Used') || payload.voice_id || '',
      fallbackUsed: resp.headers.get('X-Sparsha-TTS-Fallback') === 'true',
      fallbackReason: resp.headers.get('X-Sparsha-TTS-Fallback-Reason'),
      provider: resp.headers.get('X-Sparsha-TTS-Provider') || 'edge',
    };
  },

  getWellnessTasks: (token: string | null, language: Language) =>
    apiRequest<WellnessTasksListResponse>(`/api/tasks?language=${language}`, token),

  getMyInsights: (token: string | null) =>
    apiRequest<InsightsResponse>('/api/me/insights', token),

  getTaskHistory: (token: string | null) =>
    apiRequest<TaskHistoryResponse>('/api/tasks/history', token),

  logTaskAction: (
    token: string | null,
    taskId: string,
    payload: {
      status: TaskLogStatus;
      log_id?: string;
      note?: string;
      duration_spent_seconds?: number;
    }
  ) =>
    apiRequest<UserTaskLogItem>(`/api/tasks/${taskId}/log`, token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSessionGameState: (token: string | null, sessionId: string) =>
    apiRequest<ActiveGameState | null>(`/api/session/${sessionId}/game`, token),

  startSessionGame: (
    token: string | null,
    sessionId: string,
    payload: { game_type?: GameType; language: Language; difficulty?: 'easy' | 'medium' }
  ) =>
    apiRequest<GameActionResponse>(`/api/session/${sessionId}/game/start`, token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  sendGameAction: (
    token: string | null,
    sessionId: string,
    payload: {
      action: 'answer' | 'hint' | 'next' | 'restart' | 'exit' | 'reveal';
      answer?: string;
      language?: Language;
    }
  ) =>
    apiRequest<GameActionResponse>(`/api/session/${sessionId}/game/action`, token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  transcribeSpeech: (
    token: string | null,
    payload: { audio_base64: string; mime_type: string; language: LanguageMode }
  ) =>
    apiRequest<{ transcript: string; provider: string }>('/api/speech/transcribe', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }, 15000),

  checkLlmHealth: async (): Promise<{
    ok: boolean;
    provider: string;
    model: string;
    sample?: string;
  }> => {
    const baseUrl = getApiBaseUrl();
    let resp: Response;
    try {
      resp = await fetch(`${baseUrl}/api/health/llm`);
    } catch {
      throw new ApiError(`Unable to reach the Sparsha server at ${baseUrl}.`, 0, 'network_error');
    }
    if (!resp.ok) {
      let detail = `AI provider check failed (${resp.status})`;
      let errorCode = resp.headers.get('X-Sparsha-Error-Code') || undefined;
      try {
        const body = await resp.json();
        if (body?.detail) detail = String(body.detail);
        if (!errorCode && body?.error_code) errorCode = String(body.error_code);
      } catch {
        // ignore JSON parse failure
      }
      throw new ApiError(detail, resp.status, errorCode);
    }
    return (await resp.json()) as {
      ok: boolean;
      provider: string;
      model: string;
      sample?: string;
    };
  },
};

const PROTECTED_AUTH_ERR = 'Please sign in or create an account to continue.';
