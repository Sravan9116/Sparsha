import type {
  ChatResponse,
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

const API_BASE = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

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
      return {
        message:
          err.message ||
          'Unable to reach the Sparsha server right now. Check that the backend is running and tap Retry.',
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

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...((options.headers as Record<string, string>) || {}),
  };

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch(`${API_BASE}${path}`, {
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
      throw new ApiError(detail, resp.status, errorCode);
    }
    return (await resp.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('The connection timed out. Please try again or use text mode.', 408, 'llm_timeout');
    }
    throw new ApiError('Unable to reach the Sparsha server right now.', 0, 'network_error');
  } finally {
    window.clearTimeout(timer);
  }
}

export interface TTSAudioResult {
  blobUrl: string;
  voiceUsed: string;
  fallbackUsed: boolean;
  fallbackReason: string | null;
  provider: string;
}

export interface StreamHandlers {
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
    try {
      resp = await fetch(`${API_BASE}/api/chat/stream`, {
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
      throw new ApiError('Unable to reach the Sparsha server right now.', 0, 'network_error');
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
      if (eventName === 'meta') {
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
    const resp = await fetch(`${API_BASE}/api/tts/voices`);
    if (!resp.ok) throw new ApiError('Could not load voice catalog.', resp.status);
    return (await resp.json()) as TTSVoiceCatalogResponse;
  },

  previewTtsVoice: async (
    payload: { voice_id: string; language: Language; speed: number },
    signal?: AbortSignal
  ): Promise<TTSAudioResult> => {
    const resp = await fetch(`${API_BASE}/api/tts/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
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
    const resp = await fetch(`${API_BASE}/api/tts/speak`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal,
    });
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

  checkLlmHealth: async (): Promise<{
    ok: boolean;
    provider: string;
    model: string;
    sample?: string;
  }> => {
    let resp: Response;
    try {
      resp = await fetch(`${API_BASE}/api/health/llm`);
    } catch {
      throw new ApiError('Unable to reach the Sparsha server right now.', 0, 'network_error');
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
