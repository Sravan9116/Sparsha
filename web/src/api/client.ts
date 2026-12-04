import type {
  ChatResponse,
  GamePayload,
  GameType,
  Language,
  ModeType,
  ProfileResponse,
  SessionCreateResponse,
  SessionPreferenceResponse,
} from '../types/api';

const API_BASE = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(
  path: string,
  token: string | null,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 16000);

  try {
    const resp = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    if (!resp.ok) {
      let detail = `Request failed (${resp.status})`;
      try {
        const errBody = await resp.json();
        if (errBody?.detail) detail = String(errBody.detail);
      } catch {
        // ignore JSON parse error
      }
      throw new ApiError(detail, resp.status);
    }
    return (await resp.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('The connection timed out. Please try again or use text mode.', 408);
    }
    throw new ApiError('Unable to reach the Sparsha server right now.', 0);
  } finally {
    window.clearTimeout(timer);
  }
}

export const sparshaApi = {
  createSession: (token: string, language: Language, humorEnabled: boolean) =>
    apiRequest<SessionCreateResponse>('/api/session', token, {
      method: 'POST',
      body: JSON.stringify({ language, humor_enabled: humorEnabled }),
    }),

  deleteSession: (token: string, sessionId: string) =>
    apiRequest<{ deleted: boolean }>(`/api/session/${sessionId}`, token, {
      method: 'DELETE',
    }),

  updatePreference: (
    token: string,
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
    token: string,
    payload: {
      session_id: string;
      message: string;
      language: Language;
      input_type: 'voice' | 'text';
    }
  ) =>
    apiRequest<ChatResponse>('/api/chat', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getRandomGame: (token: string, language: Language, type?: GameType) => {
    const query = new URLSearchParams({ language });
    if (type) query.set('type', type);
    return apiRequest<GamePayload>(`/api/games/random?${query.toString()}`, token);
  },

  getProfile: (token: string) =>
    apiRequest<ProfileResponse>('/api/me/profile', token),

  updateProfile: (
    token: string,
    patch: Partial<Pick<ProfileResponse, 'preferred_language' | 'humor_enabled' | 'voice_pref'>>
  ) =>
    apiRequest<ProfileResponse>('/api/me/profile', token, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteAllMyData: (token: string) =>
    apiRequest<{ deleted: boolean }>('/api/me/data', token, {
      method: 'DELETE',
    }),
};
