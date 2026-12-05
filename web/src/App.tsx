import React, { useEffect, useRef, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  ApiError,
  friendlyApiError,
  probeAndAutoSelectBaseUrl,
  registerUnauthorizedHandler,
  sparshaApi,
} from './api/client';
import { AuthProvider, useAuth } from './auth/supabase';
import { DashboardShell } from './components/DashboardShell';
import {
  ForgotPasswordScreen,
  ResetPasswordScreen,
  SignInScreen,
  SignUpScreen,
  VerifyEmailScreen,
} from './screens/AuthScreens';
import {
  ConversationScreen,
  type ChatLifecycleStage,
} from './screens/ConversationScreen';
import { HomeScreen } from './screens/HomeScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { PlayfulScreen } from './screens/PlayfulScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TasksScreen } from './screens/TasksScreen';
import { useSpeech, type VoiceState } from './speech/useSpeech';
import type {
  ActiveGameState,
  ChatMessage,
  CrisisResource,
  GamePayload,
  GameType,
  Language,
  LanguageMode,
  ModeType,
  ProfileResponse,
  ResponseLength,
  SessionSummaryItem,
  UserTaskLogItem,
  VoiceOption,
  WellnessTaskPayload,
} from './types/api';

const PROTECTED_NOTICE = 'Please sign in or create an account to continue.';
const GUEST_PREF_KEY = 'sparsha_guest_prefs_v1';
const VOICE_FLOW_KEY = 'sparsha_voice_flow_v1';

interface VoiceFlowPrefs {
  continuousVoice: boolean;
  silenceTimeoutMs: number;
}

function loadVoiceFlowPrefs(): VoiceFlowPrefs {
  try {
    const raw = window.sessionStorage.getItem(VOICE_FLOW_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const silence = Number(parsed.silenceTimeoutMs);
      return {
        continuousVoice: parsed.continuousVoice !== false,
        silenceTimeoutMs: [0, 2000, 3000, 4500].includes(silence) ? silence : 3000,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { continuousVoice: true, silenceTimeoutMs: 3000 };
}

interface GuestPrefs {
  languageMode: LanguageMode;
  preferredVoiceId: string;
  speechRate: number;
  responseLength: ResponseLength;
}

function loadGuestPrefs(): GuestPrefs {
  try {
    const raw = window.sessionStorage.getItem(GUEST_PREF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        languageMode:
          parsed.languageMode === 'en' ||
          parsed.languageMode === 'te' ||
          parsed.languageMode === 'auto'
            ? parsed.languageMode
            : 'auto',
        preferredVoiceId: String(
          parsed.preferredVoiceId || 'en-IN-NeerjaExpressiveNeural'
        ),
        speechRate: Number(parsed.speechRate || 1.0),
        responseLength:
          parsed.responseLength === 'balanced' || parsed.responseLength === 'detailed'
            ? parsed.responseLength
            : 'short',
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    languageMode: 'auto',
    preferredVoiceId: 'en-IN-NeerjaExpressiveNeural',
    speechRate: 1.0,
    responseLength: 'short',
  };
}

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-medium text-espresso/75">
        Checking your session…
      </div>
    );
  }

  if (!session) {
    return (
      <Navigate
        to="/signin"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          authNotice: PROTECTED_NOTICE,
          ...(location.state as Record<string, unknown> | null),
        }}
      />
    );
  }

  return <>{children}</>;
};

const SparshaRoutes: React.FC = () => {
  const {
    session,
    user,
    accessToken,
    loading: authLoading,
    isPasswordRecovery,
    signOut,
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();
  const initialGuest = useRef<GuestPrefs>(loadGuestPrefs()).current;
  const initialVoiceFlow = useRef<VoiceFlowPrefs>(loadVoiceFlowPrefs()).current;

  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [language, setLanguage] = useState<Language>(
    initialGuest.languageMode === 'te' ? 'te' : 'en'
  );
  const [languageMode, setLanguageMode] = useState<LanguageMode>(initialGuest.languageMode);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(initialGuest.preferredVoiceId);
  const [speechRate, setSpeechRate] = useState<number>(initialGuest.speechRate);
  const [responseLength, setResponseLength] = useState<ResponseLength>(
    initialGuest.responseLength
  );
  const [continuousVoice, setContinuousVoice] = useState<boolean>(
    initialVoiceFlow.continuousVoice
  );
  const [silenceTimeoutMs, setSilenceTimeoutMs] = useState<number>(
    initialVoiceFlow.silenceTimeoutMs
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [humorEnabled, setHumorEnabled] = useState<boolean>(true);
  const [gamesEnabled, setGamesEnabled] = useState<boolean>(true);
  const [tasksEnabled, setTasksEnabled] = useState<boolean>(true);

  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [recentSessions, setRecentSessions] = useState<SessionSummaryItem[]>([]);
  const [dashboardTasks, setDashboardTasks] = useState<WellnessTaskPayload[]>([]);
  const [dashboardTaskLogs, setDashboardTaskLogs] = useState<UserTaskLogItem[]>([]);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [mode, setMode] = useState<ModeType>('LISTENING');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftText, setDraftText] = useState<string>('');
  const [voiceDraftPending, setVoiceDraftPending] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);
  const [chatStage, setChatStage] = useState<ChatLifecycleStage>('idle');
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [activeGame, setActiveGame] = useState<ActiveGameState | null>(null);
  const [gameBusy, setGameBusy] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [failedPayload, setFailedPayload] = useState<{
    text: string;
    inputType: 'voice' | 'text';
    langMode: LanguageMode;
  } | null>(null);
  const inFlightMessageRef = useRef<string | null>(null);

  const [safetyLevel, setSafetyLevel] = useState<'none' | 'moderate' | 'high'>('none');
  const [showHelpCard, setShowHelpCard] = useState<boolean>(false);
  const [crisisResources, setCrisisResources] = useState<CrisisResource[]>([]);

  const [currentGame, setCurrentGame] = useState<GamePayload | null>(null);
  const [loadingGame, setLoadingGame] = useState<boolean>(false);
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const submitMessageRef = useRef<
    ((
      textToSend: string,
      inputType: 'voice' | 'text',
      overrideLangMode?: LanguageMode,
      forcedSessionId?: string
    ) => Promise<void>) | null
  >(null);
  const locationPathRef = useRef<string>(location.pathname);
  locationPathRef.current = location.pathname;
  const languageModeRef = useRef<LanguageMode>(languageMode);
  languageModeRef.current = languageMode;
  const accessTokenRef = useRef<string | null>(accessToken);
  accessTokenRef.current = accessToken;

  const speech = useSpeech({
    language,
    languageMode,
    voiceId: selectedVoiceId,
    speechRate,
    accessToken,
    initialMuted: !soundEnabled,
    silenceTimeoutMs,
    continuousMode: continuousVoice,
    onTranscriptChange: (transcript) => {
      setDraftText(transcript);
      setVoiceDraftPending(transcript.trim().length > 0);
    },
    onSilenceAutoSend: (finalText) => {
      const cleaned = finalText.trim();
      if (!cleaned) return;
      if (!accessTokenRef.current) {
        navigate('/signin', {
          state: { from: '/chat', authNotice: PROTECTED_NOTICE, pendingPrompt: cleaned },
        });
        return;
      }
      if (locationPathRef.current !== '/chat') {
        navigate('/chat');
      }
      void submitMessageRef.current?.(cleaned, 'voice', languageModeRef.current);
    },
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        VOICE_FLOW_KEY,
        JSON.stringify({ continuousVoice, silenceTimeoutMs })
      );
    } catch {
      // ignore storage errors
    }
  }, [continuousVoice, silenceTimeoutMs]);

  const consumedPromptRef = useRef<string | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void probeAndAutoSelectBaseUrl().finally(() => {
      sparshaApi
        .listTtsVoices()
        .then((res) => setVoices(res.voices))
        .catch(() => {});
    });
  }, []);

  useEffect(() => {
    if (accessToken) return;
    try {
      window.sessionStorage.setItem(
        GUEST_PREF_KEY,
        JSON.stringify({
          languageMode,
          preferredVoiceId: selectedVoiceId,
          speechRate,
          responseLength,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [accessToken, languageMode, selectedVoiceId, speechRate, responseLength]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (isPasswordRecovery && location.pathname !== '/reset-password') {
      navigate('/reset-password', { replace: true });
    }
  }, [isPasswordRecovery, location.pathname, navigate]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      void signOut().then(() => {
        navigate('/signin', {
          replace: true,
          state: { authNotice: PROTECTED_NOTICE, from: location.pathname },
        });
      });
    });
  }, [signOut, navigate, location.pathname]);

  useEffect(() => {
    if (!accessToken) {
      setProfile(null);
      setRecentSessions([]);
      setDashboardTasks([]);
      setDashboardTaskLogs([]);
      setSessionId(null);
      setMessages([]);
      return;
    }

    sparshaApi
      .getProfile(accessToken)
      .then((prof) => {
        setProfile(prof);
        const prefLang = prof.preferred_language || 'en';
        setLanguage(prefLang);
        setLanguageMode(prof.language_mode || 'auto');
        setSelectedVoiceId(prof.preferred_voice_id || 'en-IN-NeerjaExpressiveNeural');
        setSpeechRate(Number(prof.speech_rate || 1.0));
        setResponseLength(prof.response_length || 'short');
        setSoundEnabled(prof.sound_enabled ?? true);
        setHumorEnabled(prof.humor_enabled ?? true);
        setGamesEnabled(prof.games_enabled ?? true);
        setTasksEnabled(prof.tasks_enabled ?? true);

        sparshaApi
          .getWellnessTasks(accessToken, prefLang)
          .then((tRes) => {
            setDashboardTasks(tRes.tasks);
            setDashboardTaskLogs(tRes.recent_logs);
          })
          .catch(() => {});
      })
      .catch(() => {
        // handled cleanly by unauthorizedHandler on 401
      });

    sparshaApi
      .listSessions(accessToken)
      .then((res) => setRecentSessions(res.sessions))
      .catch(() => {});
  }, [accessToken]);

  const applyProfileState = (prof: ProfileResponse) => {
    setProfile(prof);
    setLanguage(prof.preferred_language);
    setLanguageMode(prof.language_mode);
    setSelectedVoiceId(prof.preferred_voice_id);
    setSpeechRate(Number(prof.speech_rate || 1.0));
    setResponseLength(prof.response_length);
    setSoundEnabled(prof.sound_enabled);
    setHumorEnabled(prof.humor_enabled);
    setGamesEnabled(prof.games_enabled);
    setTasksEnabled(prof.tasks_enabled);
  };

  const handleUpdateProfile = async (
    patch: Parameters<typeof sparshaApi.updateProfile>[1]
  ) => {
    if (patch.preferred_voice_id) setSelectedVoiceId(patch.preferred_voice_id);
    if (patch.speech_rate !== undefined) setSpeechRate(patch.speech_rate);
    if (patch.language_mode) {
      setLanguageMode(patch.language_mode);
      if (patch.language_mode === 'en' || patch.language_mode === 'te') {
        setLanguage(patch.language_mode);
      }
    }
    if (patch.preferred_language) setLanguage(patch.preferred_language);
    if (patch.response_length) setResponseLength(patch.response_length);
    if (patch.sound_enabled !== undefined) {
      setSoundEnabled(patch.sound_enabled);
      speech.setVoiceMuted(!patch.sound_enabled);
    }
    if (patch.humor_enabled !== undefined) setHumorEnabled(patch.humor_enabled);
    if (patch.games_enabled !== undefined) setGamesEnabled(patch.games_enabled);
    if (patch.tasks_enabled !== undefined) setTasksEnabled(patch.tasks_enabled);

    if (!accessToken) return;
    const updated = await sparshaApi.updateProfile(accessToken, patch);
    applyProfileState(updated);
    if (sessionId && (patch.humor_enabled !== undefined || patch.preferred_language)) {
      await sparshaApi.updatePreference(accessToken, sessionId, {
        ...(patch.humor_enabled !== undefined ? { humor_enabled: patch.humor_enabled } : {}),
        ...(patch.preferred_language ? { preferred_language: patch.preferred_language } : {}),
      });
    }
  };

  const createFreshSession = async (overrideLang?: Language): Promise<{
    token: string;
    sid: string;
  }> => {
    if (!accessToken) {
      throw new ApiError(PROTECTED_NOTICE, 401, 'auth_required');
    }
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    speech.stopAllVoice();
    speech.syncCommittedDraft('');
    setSending(false);
    setChatStage('idle');
    setLastLatencyMs(null);
    setActiveGame(null);
    setDraftText('');
    setVoiceDraftPending(false);
    setErrorBanner(null);
    setErrorCode(null);
    setFailedPayload(null);
    setCurrentGame(null);

    const activeLang = overrideLang || (languageMode === 'te' ? 'te' : language);
    const created = await sparshaApi.createSession(accessToken, activeLang, humorEnabled);
    setSessionId(created.session_id);
    setMode(created.current_mode);
    setSafetyLevel('none');
    setShowHelpCard(false);
    setCrisisResources([]);
    setMessages([
      {
        id: `welcome-${created.session_id}`,
        role: 'assistant',
        content: created.welcome_message,
        mode: created.current_mode,
        created_at: created.created_at,
      },
    ]);
    sparshaApi
      .listSessions(accessToken)
      .then((res) => setRecentSessions(res.sessions))
      .catch(() => {});
    return { token: accessToken, sid: created.session_id };
  };

  const ensureSession = async (overrideLang?: Language): Promise<{
    token: string;
    sid: string;
  }> => {
    if (!accessToken) {
      throw new ApiError(PROTECTED_NOTICE, 401, 'auth_required');
    }
    if (sessionId) return { token: accessToken, sid: sessionId };
    return createFreshSession(overrideLang);
  };

  const submitMessage = async (
    textToSend: string,
    inputType: 'voice' | 'text',
    overrideLangMode?: LanguageMode,
    forcedSessionId?: string
  ) => {
    const cleaned = textToSend.trim();
    if (!cleaned) return;
    if (chatAbortRef.current && inFlightMessageRef.current === cleaned) {
      return;
    }

    const reqStartedAt = performance.now();
    inFlightMessageRef.current = cleaned;
    chatAbortRef.current?.abort();
    const shouldResumeVoice = inputType === 'voice' && continuousVoice && !speech.voiceMuted;
    speech.stopSpeaking(false);
    speech.markAutoResumeAfterTurn(shouldResumeVoice);
    speech.setVoicePhase('SENDING_TO_BACKEND');
    speech.syncCommittedDraft('');

    const controller = new AbortController();
    chatAbortRef.current = controller;

    setErrorBanner(null);
    setErrorCode(null);
    setFailedPayload(null);
    setSending(true);
    setChatStage('sending');

    const activeLangMode = overrideLangMode || languageMode;
    const hasTeluguScript = /[\u0C00-\u0C7F]/.test(cleaned);
    const sessionInitLang: Language = hasTeluguScript
      ? 'te'
      : activeLangMode === 'te'
        ? 'te'
        : language;

    const optimisticId = `user-${Date.now()}`;
    const streamBotId = `bot-${Date.now()}`;

    const optimisticUserMsg: ChatMessage = {
      id: optimisticId,
      role: 'user',
      content: cleaned,
      mode,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setDraftText('');
    setVoiceDraftPending(false);

    let botBubbleCreated = false;
    let streamMutedForQuiet = false;
    let streamStartedSpeech = false;

    const appendOrUpdateBotBubble = (textChunk: string, replaceAll = false) => {
      if (!botBubbleCreated) {
        botBubbleCreated = true;
        setSending(false);
        setMessages((prev) => [
          ...prev,
          {
            id: streamBotId,
            role: 'assistant',
            content: textChunk,
            mode,
            created_at: new Date().toISOString(),
          },
        ]);
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamBotId
              ? { ...m, content: replaceAll ? textChunk : `${m.content}${textChunk}` }
              : m
          )
        );
      }
    };

    try {
      const target =
        forcedSessionId && accessToken
          ? { token: accessToken, sid: forcedSessionId }
          : await ensureSession(sessionInitLang);

      await sparshaApi.sendChatStream(
        target.token,
        {
          session_id: target.sid,
          message: cleaned,
          language: activeLangMode,
          input_type: inputType,
          response_length: responseLength,
        },
        {
          signal: controller.signal,
          onStatus: ({ stage }) => {
            setChatStage(stage);
          },
          onMeta: (meta) => {
            setMode(meta.mode);
            if (meta.stop_voice || meta.mode === 'QUIET') {
              streamMutedForQuiet = true;
              speech.stopAllVoice();
            } else {
              speech.setVoicePhase('RECEIVING_RESPONSE');
              if (!speech.voiceMuted) {
                streamStartedSpeech = true;
                speech.beginStreamSpeech(streamBotId, meta.language_used || activeLangMode);
              }
            }
          },
          onDelta: (delta) => {
            appendOrUpdateBotBubble(delta, false);
            if (!streamMutedForQuiet && !speech.voiceMuted) {
              if (!streamStartedSpeech) {
                streamStartedSpeech = true;
                speech.beginStreamSpeech(streamBotId, activeLangMode);
              }
              speech.pushStreamDelta(delta, activeLangMode);
            }
          },
          onReplace: (fullText) => {
            appendOrUpdateBotBubble(fullText, true);
            speech.stopSpeaking(shouldResumeVoice && !streamMutedForQuiet);
            streamStartedSpeech = false;
          },
          onDone: (res) => {
            setMode(res.mode);
            setSafetyLevel(res.safety_level);
            setShowHelpCard(res.show_help_card);
            setCrisisResources(res.crisis_resources || []);
            if (res.game) setCurrentGame(res.game);
            setActiveGame(res.active_game ?? null);
            setLastLatencyMs(
              res.timings?.total_ms ?? Math.round(performance.now() - reqStartedAt)
            );
            setChatStage('completed');
            if (res.language_used && activeLangMode === 'auto') {
              setLanguage(res.language_used);
            }

            if (!botBubbleCreated) {
              botBubbleCreated = true;
              setMessages((prev) => [
                ...prev,
                {
                  id: streamBotId,
                  role: 'assistant',
                  content: res.reply,
                  mode: res.mode,
                  language_used: res.language_used,
                  game: res.game,
                  suggested_task: res.suggested_task,
                  created_at: new Date().toISOString(),
                },
              ]);
            } else {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === streamBotId
                    ? {
                        ...m,
                        content: res.reply,
                        mode: res.mode,
                        language_used: res.language_used,
                        game: res.game,
                        suggested_task: res.suggested_task,
                      }
                    : m
                )
              );
            }

            sparshaApi
              .listSessions(target.token)
              .then((listRes) => setRecentSessions(listRes.sessions))
              .catch(() => {});

            if (res.stop_voice || res.mode === 'QUIET') {
              speech.stopAllVoice();
            } else if (streamStartedSpeech) {
              speech.finishStreamSpeech(res.language_used || activeLangMode);
            } else if (!speech.voiceMuted) {
              speech.speakText(
                res.reply,
                streamBotId,
                res.language_used || activeLangMode,
                undefined,
                undefined,
                shouldResumeVoice
              );
            } else {
              speech.setVoicePhase('IDLE');
            }
          },
        }
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      speech.stopAllVoice();
      setChatStage('failed');
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId && m.id !== streamBotId));
      setDraftText(cleaned);
      speech.syncCommittedDraft(cleaned);
      setVoiceDraftPending(inputType === 'voice');
      setFailedPayload({ text: cleaned, inputType, langMode: activeLangMode });
      const friendly = friendlyApiError(err);
      setErrorBanner(friendly.message);
      setErrorCode(friendly.errorCode || null);
    } finally {
      if (chatAbortRef.current === controller) {
        chatAbortRef.current = null;
        inFlightMessageRef.current = null;
      }
      setSending(false);
    }
  };
  submitMessageRef.current = submitMessage;

  useEffect(() => {
    const navState = location.state as { pendingPrompt?: string } | null;
    if (
      location.pathname === '/chat' &&
      accessToken &&
      navState?.pendingPrompt &&
      consumedPromptRef.current !== navState.pendingPrompt
    ) {
      consumedPromptRef.current = navState.pendingPrompt;
      const prompt = navState.pendingPrompt;
      navigate('/chat', { replace: true, state: null });
      void submitMessage(prompt, 'text');
    }
  }, [location.pathname, location.state, accessToken]);

  const requireLoginRedirect = (targetPath: string, pendingPrompt?: string) => {
    navigate('/signin', {
      state: {
        from: targetPath,
        authNotice: PROTECTED_NOTICE,
        pendingPrompt,
      },
    });
  };

  const handleToggleListen = (stayOnCurrentRoute = false) => {
    if (!session || !accessToken) {
      requireLoginRedirect('/chat');
      return;
    }
    if (speech.isListening) {
      speech.stopListening();
      return;
    }
    if (speech.isSpeaking) {
      // Immediate barge-in stops Sparsha's audio before opening mic
      speech.stopSpeaking(false);
    }
    setErrorBanner(null);
    setErrorCode(null);
    if (!stayOnCurrentRoute) {
      navigate('/chat');
    }
    void ensureSession().catch((err) => {
      const friendly = friendlyApiError(err);
      setErrorBanner(friendly.message);
      setErrorCode(friendly.errorCode || null);
    });
    void speech.startListening(draftText);
  };

  const handleTypeInstead = async () => {
    if (!session || !accessToken) {
      requireLoginRedirect('/chat');
      return;
    }
    navigate('/chat');
    try {
      await ensureSession();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Session error');
    }
  };

  const handleQuickInteraction = async (
    targetMode: 'LISTENING' | 'PLAYFUL' | 'GUIDANCE',
    prompt: string
  ) => {
    if (!session || !accessToken) {
      requireLoginRedirect('/chat', prompt);
      return;
    }
    try {
      const { token, sid } = await ensureSession();
      const updated = await sparshaApi.updatePreference(token, sid, { mode: targetMode });
      setMode(updated.current_mode);
      navigate('/chat');
      await submitMessage(prompt, 'text', languageMode, sid);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Could not update conversation preference.'
      );
    }
  };

  const handleSendFromHome = async () => {
    if (!session || !accessToken) {
      requireLoginRedirect('/chat', draftText);
      return;
    }
    const toSend = draftText;
    const isVoice = voiceDraftPending;
    navigate('/chat');
    await submitMessage(toSend, isVoice ? 'voice' : 'text');
  };

  const handleResumeSession = async (targetSessionId: string) => {
    if (!accessToken) {
      requireLoginRedirect('/chat');
      return;
    }
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    speech.stopAllVoice();
    speech.syncCommittedDraft('');
    setSending(false);
    setChatStage('idle');
    setLastLatencyMs(null);
    setActiveGame(null);
    setDraftText('');
    setVoiceDraftPending(false);
    setErrorBanner(null);
    setErrorCode(null);
    setFailedPayload(null);
    setCurrentGame(null);

    try {
      const [history, resumedGame] = await Promise.all([
        sparshaApi.getSessionMessages(accessToken, targetSessionId),
        sparshaApi.getSessionGameState(accessToken, targetSessionId).catch(() => null),
      ]);
      setSessionId(history.session_id);
      setMode(history.current_mode);
      setSafetyLevel(history.current_mode === 'SAFETY' ? 'high' : 'none');
      setShowHelpCard(history.current_mode === 'SAFETY');
      setActiveGame(resumedGame && resumedGame.status !== 'exited' ? resumedGame : null);
      setMessages(
        history.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          mode: m.mode,
          created_at: m.created_at,
        }))
      );
      navigate('/chat');
    } catch (err) {
      const friendly = friendlyApiError(err);
      setErrorBanner(friendly.message);
      setErrorCode(friendly.errorCode || null);
    }
  };

  const handleChangeLanguageMode = async (nextMode: LanguageMode) => {
    setLanguageMode(nextMode);
    if (nextMode === 'en' || nextMode === 'te') {
      setLanguage(nextMode);
    }
    if (!accessToken) return;
    try {
      await handleUpdateProfile({
        language_mode: nextMode,
        ...(nextMode === 'en' || nextMode === 'te' ? { preferred_language: nextMode } : {}),
      });
    } catch {
      // keep local choice
    }
  };

  const handleSwitchMode = async (nextMode: Exclude<ModeType, 'SAFETY'>) => {
    if (!accessToken || !sessionId) {
      setMode(nextMode);
      return;
    }
    try {
      const res = await sparshaApi.updatePreference(accessToken, sessionId, {
        mode: nextMode,
      });
      setMode(res.current_mode);
      if ((nextMode === 'PLAYFUL' || nextMode === 'ENGAGEMENT') && gamesEnabled) {
        await handleFetchGame();
        navigate('/games');
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not change mode.');
    }
  };

  const handleFetchGame = async (type?: GameType) => {
    if (!accessToken) {
      requireLoginRedirect('/games');
      return;
    }
    setLoadingGame(true);
    try {
      const g = await sparshaApi.getRandomGame(accessToken, language, type);
      setCurrentGame(g);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not load mini-game.');
    } finally {
      setLoadingGame(false);
    }
  };

  const handleOpenGames = () => {
    if (!session || !accessToken) {
      requireLoginRedirect('/games');
      return;
    }
    navigate('/games');
    if (safetyLevel !== 'high' && mode !== 'SAFETY' && humorEnabled && gamesEnabled && !currentGame) {
      void handleFetchGame();
    }
  };

  const handleOpenTasks = (taskId?: string) => {
    if (!session || !accessToken) {
      requireLoginRedirect('/tasks');
      return;
    }
    setFocusedTaskId(taskId || null);
    navigate('/tasks');
  };

  const handleDeleteSessionById = async (targetSid: string) => {
    if (!accessToken) return;
    await sparshaApi.deleteSession(accessToken, targetSid);
    const list = await sparshaApi.listSessions(accessToken).catch(() => null);
    if (list) setRecentSessions(list.sessions);
    if (sessionId === targetSid) {
      chatAbortRef.current?.abort();
      chatAbortRef.current = null;
      speech.stopAllVoice();
      speech.syncCommittedDraft('');
      setDraftText('');
      setVoiceDraftPending(false);
      setErrorBanner(null);
      setErrorCode(null);
      setFailedPayload(null);
      setSessionId(null);
      setMessages([]);
      setMode('LISTENING');
      setSafetyLevel('none');
      setShowHelpCard(false);
      setCrisisResources([]);
      setCurrentGame(null);
      setActiveGame(null);
      setChatStage('idle');
      setLastLatencyMs(null);
    }
  };

  const handleDeleteAllData = async () => {
    if (accessToken) {
      await sparshaApi.deleteAllMyData(accessToken);
    }
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    speech.stopAllVoice();
    speech.syncCommittedDraft('');
    setDraftText('');
    setVoiceDraftPending(false);
    setErrorBanner(null);
    setErrorCode(null);
    setFailedPayload(null);
    setSessionId(null);
    setMessages([]);
    setRecentSessions([]);
    setDashboardTaskLogs([]);
    setMode('LISTENING');
    setSafetyLevel('none');
    setShowHelpCard(false);
    setCrisisResources([]);
    setCurrentGame(null);
    setActiveGame(null);
    setChatStage('idle');
    setLastLatencyMs(null);
  };

  const handleStartInChatGame = async (gameType?: GameType) => {
    if (!accessToken) {
      requireLoginRedirect('/chat');
      return;
    }
    setGameBusy(true);
    setErrorBanner(null);
    try {
      const { token, sid } = await ensureSession();
      const res = await sparshaApi.startSessionGame(token, sid, {
        game_type: gameType,
        language,
      });
      setMode(res.mode);
      setActiveGame(res.active_game);
      if (res.active_game.game) setCurrentGame(res.active_game.game);
      const botId = `game-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: botId,
          role: 'assistant',
          content: res.reply,
          mode: res.mode,
          created_at: new Date().toISOString(),
        },
      ]);
      if (!speech.voiceMuted) {
        speech.speakText(res.reply, botId, languageMode);
      }
    } catch (err) {
      const friendly = friendlyApiError(err);
      setErrorBanner(friendly.message);
      setErrorCode(friendly.errorCode || null);
    } finally {
      setGameBusy(false);
    }
  };

  const handleGameAction = async (
    action: 'answer' | 'hint' | 'next' | 'restart' | 'exit' | 'reveal',
    answer?: string
  ) => {
    if (!accessToken || !sessionId) return;
    setGameBusy(true);
    try {
      const res = await sparshaApi.sendGameAction(accessToken, sessionId, {
        action,
        answer,
        language,
      });
      setMode(res.mode);
      setActiveGame(res.active_game.status === 'exited' ? null : res.active_game);
      const nowIso = new Date().toISOString();
      const botId = `game-bot-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        ...(action === 'answer' && answer
          ? [
              {
                id: `game-u-${Date.now()}`,
                role: 'user' as const,
                content: answer,
                mode: res.mode,
                created_at: nowIso,
              },
            ]
          : []),
        {
          id: botId,
          role: 'assistant' as const,
          content: res.reply,
          mode: res.mode,
          created_at: nowIso,
        },
      ]);
      if (!speech.voiceMuted) {
        speech.speakText(res.reply, botId, languageMode);
      }
    } catch (err) {
      const friendly = friendlyApiError(err);
      setErrorBanner(friendly.message);
      setErrorCode(friendly.errorCode || null);
    } finally {
      setGameBusy(false);
    }
  };

  const handleSignOut = async () => {
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    speech.stopAllVoice();
    speech.syncCommittedDraft('');
    setDraftText('');
    setVoiceDraftPending(false);
    setErrorBanner(null);
    setErrorCode(null);
    setFailedPayload(null);
    setActiveGame(null);
    setChatStage('idle');
    setLastLatencyMs(null);
    await signOut();
    setSessionId(null);
    setMessages([]);
    setRecentSessions([]);
    setProfile(null);
    navigate('/');
  };

  const renderWithShell = (
    activeNav: 'home' | 'conversations' | 'tasks' | 'games' | 'insights' | 'settings',
    pageTitle: string,
    breadcrumb: string,
    content: React.ReactNode
  ) => (
    <DashboardShell
      activeNav={activeNav}
      pageTitle={pageTitle}
      breadcrumb={breadcrumb}
      language={language}
      languageMode={languageMode}
      profile={profile}
      userEmail={user?.email ?? null}
      isOnline={isOnline}
      onNavigate={(path) => {
        if (path === '/games') {
          handleOpenGames();
        } else if (path === '/chat' && !sessionId && accessToken) {
          void ensureSession().catch(() => {});
          navigate('/chat');
        } else {
          navigate(path);
        }
      }}
      onChangeLanguageMode={(lm) => void handleChangeLanguageMode(lm)}
      onSignOut={handleSignOut}
    >
      {content}
    </DashboardShell>
  );

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-medium text-espresso/75">
        Loading Sparsha…
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/"
        element={
          session ? (
            renderWithShell(
              'home',
              language === 'te' ? 'హోమ్ డ్యాష్‌బోర్డ్' : 'Home Dashboard',
              'Home',
              <HomeScreen
                language={language}
                languageMode={languageMode}
                activeMode={mode}
                humorEnabled={humorEnabled}
                gamesEnabled={gamesEnabled}
                tasksEnabled={tasksEnabled}
                isAuthenticated
                profile={profile}
                voices={voices}
                selectedVoiceId={selectedVoiceId}
                previewingVoiceId={speech.previewingVoiceId}
                recentSessions={recentSessions}
                tasks={dashboardTasks}
                taskLogs={dashboardTaskLogs}
                draftText={draftText}
                voiceDraftPending={voiceDraftPending}
                voiceState={speech.voiceState as VoiceState}
                interimTranscript={speech.interimTranscript}
                continuousVoice={continuousVoice}
                continuousSupported={speech.continuousSupported}
                silenceTimeoutMs={silenceTimeoutMs}
                isListening={speech.isListening}
                isSpeaking={speech.isSpeaking}
                sending={sending}
                recognitionSupported={speech.recognitionSupported}
                speechError={speech.speechError}
                errorBanner={errorBanner}
                errorCode={errorCode}
                canRetry={Boolean(failedPayload)}
                onRetryLast={() => {
                  if (failedPayload) {
                    void submitMessage(
                      failedPayload.text,
                      failedPayload.inputType,
                      failedPayload.langMode
                    );
                  }
                }}
                onDraftChange={(val) => {
                  setDraftText(val);
                  speech.syncCommittedDraft(val);
                  if (!val.trim()) setVoiceDraftPending(false);
                }}
                onClearDraft={() => {
                  setDraftText('');
                  setVoiceDraftPending(false);
                  speech.syncCommittedDraft('');
                }}
                onSendFromHome={() => void handleSendFromHome()}
                onToggleLanguageMode={(lm) => void handleChangeLanguageMode(lm)}
                onToggleContinuousVoice={() => setContinuousVoice((v) => !v)}
                onChangeSilenceTimeout={(ms) => setSilenceTimeoutMs(ms)}
                onStopAllVoice={speech.stopAllVoice}
                onSelectVoiceId={(vid) => setSelectedVoiceId(vid)}
                onPreviewVoice={(vid, lang) => void speech.previewVoice(vid, lang)}
                onStopPreview={speech.stopSpeaking}
                onStopSpeaking={speech.stopSpeaking}
                onOrbTap={() => handleToggleListen(true)}
                onTypeInstead={() => void handleTypeInstead()}
                onQuickInteraction={(m, p) => void handleQuickInteraction(m, p)}
                onResumeSession={(sid) => void handleResumeSession(sid)}
                onOpenTasks={handleOpenTasks}
                onOpenGames={handleOpenGames}
                onOpenChat={() => {
                  if (!sessionId && accessToken) void ensureSession().catch(() => {});
                  navigate('/chat');
                }}
                onGoSignIn={() => navigate('/signin')}
                onGoSignUp={() => navigate('/signup')}
              />
            )
          ) : (
            <HomeScreen
              language={language}
              languageMode={languageMode}
              activeMode={mode}
              humorEnabled={humorEnabled}
              gamesEnabled={gamesEnabled}
              tasksEnabled={tasksEnabled}
              isAuthenticated={false}
              profile={null}
              voices={voices}
              selectedVoiceId={selectedVoiceId}
              previewingVoiceId={speech.previewingVoiceId}
              recentSessions={[]}
              tasks={[]}
              taskLogs={[]}
              draftText=""
              voiceDraftPending={false}
              voiceState="IDLE"
              interimTranscript=""
              continuousVoice={continuousVoice}
              continuousSupported={speech.continuousSupported}
              silenceTimeoutMs={silenceTimeoutMs}
              isListening={false}
              isSpeaking={false}
              sending={false}
              recognitionSupported={speech.recognitionSupported}
              speechError={null}
              errorBanner={null}
              errorCode={null}
              canRetry={false}
              onRetryLast={() => {}}
              onDraftChange={() => {}}
              onClearDraft={() => {}}
              onSendFromHome={() => {}}
              onToggleLanguageMode={(lm) => void handleChangeLanguageMode(lm)}
              onToggleContinuousVoice={() => setContinuousVoice((v) => !v)}
              onChangeSilenceTimeout={(ms) => setSilenceTimeoutMs(ms)}
              onStopAllVoice={() => {}}
              onSelectVoiceId={(vid) => setSelectedVoiceId(vid)}
              onPreviewVoice={(vid, lang) => void speech.previewVoice(vid, lang)}
              onStopPreview={speech.stopSpeaking}
              onStopSpeaking={speech.stopSpeaking}
              onOrbTap={() => handleToggleListen(false)}
              onTypeInstead={() => void handleTypeInstead()}
              onQuickInteraction={(m, p) => void handleQuickInteraction(m, p)}
              onResumeSession={(sid) => void handleResumeSession(sid)}
              onOpenTasks={handleOpenTasks}
              onOpenGames={handleOpenGames}
              onOpenChat={() => navigate('/chat')}
              onGoSignIn={() => navigate('/signin')}
              onGoSignUp={() => navigate('/signup')}
            />
          )
        }
      />

      <Route path="/signin" element={<SignInScreen />} />
      <Route path="/signup" element={<SignUpScreen />} />
      <Route path="/verify-email" element={<VerifyEmailScreen />} />
      <Route path="/forgot-password" element={<ForgotPasswordScreen />} />
      <Route path="/reset-password" element={<ResetPasswordScreen />} />

      <Route
        path="/chat"
        element={
          <RequireAuth>
            {renderWithShell(
              'conversations',
              language === 'te' ? 'సంభాషణలు' : 'Conversations',
              'Conversations',
              <ConversationScreen
                language={language}
                mode={mode}
                humorEnabled={humorEnabled}
                ttsNotice={speech.ttsNotice}
                sessionId={sessionId}
                recentSessions={recentSessions}
                messages={messages}
                draftText={draftText}
                voiceDraftPending={voiceDraftPending}
                voiceState={speech.voiceState as VoiceState}
                interimTranscript={speech.interimTranscript}
                continuousVoice={continuousVoice}
                continuousSupported={speech.continuousSupported}
                silenceTimeoutMs={silenceTimeoutMs}
                isListening={speech.isListening}
                speakingMessageId={speech.speakingMessageId}
                synthesisSupported={speech.synthesisSupported}
                voiceMuted={speech.voiceMuted}
                recognitionSupported={speech.recognitionSupported}
                speechError={speech.speechError}
                sending={sending}
                chatStage={chatStage}
                lastLatencyMs={lastLatencyMs}
                activeGame={activeGame}
                gameBusy={gameBusy}
                errorBanner={errorBanner}
                errorCode={errorCode}
                canRetry={Boolean(failedPayload)}
                isOnline={isOnline}
                showHelpCard={showHelpCard}
                safetyLevel={safetyLevel}
                crisisResources={crisisResources}
                onDraftChange={(val) => {
                  setDraftText(val);
                  speech.syncCommittedDraft(val);
                  if (!val.trim()) setVoiceDraftPending(false);
                }}
                onClearDraft={() => {
                  setDraftText('');
                  setVoiceDraftPending(false);
                  speech.syncCommittedDraft('');
                }}
                onSendMessage={() =>
                  void submitMessage(draftText, voiceDraftPending ? 'voice' : 'text')
                }
                onRetryLast={() => {
                  if (failedPayload) {
                    void submitMessage(
                      failedPayload.text,
                      failedPayload.inputType,
                      failedPayload.langMode
                    );
                  }
                }}
                onToggleListen={() => handleToggleListen(true)}
                onToggleContinuousVoice={() => setContinuousVoice((v) => !v)}
                onChangeSilenceTimeout={(ms) => setSilenceTimeoutMs(ms)}
                onStopAllVoice={speech.stopAllVoice}
                onToggleMute={() => {
                  const nextMuted = !speech.voiceMuted;
                  if (nextMuted) speech.stopSpeaking();
                  speech.setVoiceMuted(nextMuted);
                  setSoundEnabled(!nextMuted);
                  if (accessToken) {
                    void sparshaApi
                      .updateProfile(accessToken, { sound_enabled: !nextMuted })
                      .then(applyProfileState)
                      .catch(() => {});
                  }
                }}
                onSpeakText={(txt, msgId) => speech.speakText(txt, msgId, languageMode)}
                onStopSpeaking={speech.stopSpeaking}
                onSwitchMode={(m) => void handleSwitchMode(m)}
                onNewConversation={() => void createFreshSession()}
                onResumeSession={(sid) => void handleResumeSession(sid)}
                onDeleteSessionById={handleDeleteSessionById}
                onOpenGames={handleOpenGames}
                onStartInChatGame={(gt) => void handleStartInChatGame(gt)}
                onGameAction={(act, ans) => void handleGameAction(act, ans)}
                onOpenSuggestedTask={(tid) => handleOpenTasks(tid)}
              />
            )}
          </RequireAuth>
        }
      />

      <Route
        path="/tasks"
        element={
          <RequireAuth>
            {renderWithShell(
              'tasks',
              language === 'te' ? 'చిన్న పనులు' : 'Wellness Tasks',
              'Wellness Tasks',
              <TasksScreen
                language={language}
                accessToken={accessToken}
                focusedTaskId={focusedTaskId}
                onTasksSynced={(tList, lList) => {
                  setDashboardTasks(tList);
                  setDashboardTaskLogs(lList);
                }}
              />
            )}
          </RequireAuth>
        }
      />

      <Route
        path="/games"
        element={
          <RequireAuth>
            {renderWithShell(
              'games',
              language === 'te' ? 'ఆటలు & విరామం' : 'Games & Activities',
              'Games & Activities',
              <PlayfulScreen
                language={language}
                humorEnabled={humorEnabled}
                gamesEnabled={gamesEnabled}
                safetyLocked={safetyLevel === 'high' || mode === 'SAFETY'}
                currentGame={currentGame}
                loading={loadingGame}
                onFetchGame={(type) => void handleFetchGame(type)}
                onBackToChat={() => navigate('/chat')}
                onOpenSettings={() => navigate('/settings')}
              />
            )}
          </RequireAuth>
        }
      />

      <Route
        path="/insights"
        element={
          <RequireAuth>
            {renderWithShell(
              'insights',
              language === 'te' ? 'అవలోకనం' : 'Mood Insights',
              'Mood Insights',
              <InsightsScreen
                language={language}
                accessToken={accessToken}
                onOpenChat={() => {
                  if (!sessionId && accessToken) void ensureSession().catch(() => {});
                  navigate('/chat');
                }}
                onOpenTasks={() => navigate('/tasks')}
              />
            )}
          </RequireAuth>
        }
      />

      <Route
        path="/settings"
        element={
          <RequireAuth>
            {renderWithShell(
              'settings',
              language === 'te' ? 'సెట్టింగ్స్' : 'Settings & Voice Preferences',
              'Settings',
              <SettingsScreen
                language={language}
                languageMode={languageMode}
                responseLength={responseLength}
                selectedVoiceId={selectedVoiceId}
                speechRate={speechRate}
                voices={voices}
                previewingVoiceId={speech.previewingVoiceId}
                ttsNotice={speech.ttsNotice}
                voiceMuted={speech.voiceMuted}
                humorEnabled={humorEnabled}
                gamesEnabled={gamesEnabled}
                tasksEnabled={tasksEnabled}
                hasActiveSession={Boolean(sessionId)}
                profile={profile}
                userEmail={user?.email ?? null}
                onUpdateProfile={handleUpdateProfile}
                onPreviewVoice={(vid, lang, rate) =>
                  void speech.previewVoice(vid, lang, rate)
                }
                onStopPreview={speech.stopSpeaking}
                onToggleVoiceMuted={() => {
                  if (!speech.voiceMuted) speech.stopSpeaking();
                  speech.setVoiceMuted(!speech.voiceMuted);
                }}
                onDeleteSession={async () => {
                  if (sessionId) await handleDeleteSessionById(sessionId);
                }}
                onDeleteAllData={handleDeleteAllData}
                onSignOut={handleSignOut}
              />
            )}
          </RequireAuth>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SparshaRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
