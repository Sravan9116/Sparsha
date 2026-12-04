import React, { useEffect, useState } from 'react';
import { ApiError, sparshaApi } from './api/client';
import { AuthProvider, useAuth } from './auth/supabase';
import { ConversationScreen } from './screens/ConversationScreen';
import { HomeScreen } from './screens/HomeScreen';
import { PlayfulScreen } from './screens/PlayfulScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { useSpeech } from './speech/useSpeech';
import type {
  ChatMessage,
  CrisisResource,
  GamePayload,
  GameType,
  Language,
  ModeType,
} from './types/api';

type ScreenView = 'home' | 'chat' | 'games' | 'settings';

const SparshaShell: React.FC = () => {
  const {
    accessToken,
    isAnonymous,
    loading: authLoading,
    authError,
    ensureGuestSession,
    signInWithEmail,
    resetAnonymousSession,
  } = useAuth();

  const [screen, setScreen] = useState<ScreenView>('home');
  const [language, setLanguage] = useState<Language>('en');
  const [humorEnabled, setHumorEnabled] = useState<boolean>(true);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [mode, setMode] = useState<ModeType>('LISTENING');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftText, setDraftText] = useState<string>('');
  const [voiceDraftPending, setVoiceDraftPending] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [safetyLevel, setSafetyLevel] = useState<'none' | 'moderate' | 'high'>('none');
  const [showHelpCard, setShowHelpCard] = useState<boolean>(false);
  const [crisisResources, setCrisisResources] = useState<CrisisResource[]>([]);

  const [currentGame, setCurrentGame] = useState<GamePayload | null>(null);
  const [loadingGame, setLoadingGame] = useState<boolean>(false);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const speech = useSpeech(language);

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
    if (!accessToken) return;
    sparshaApi
      .getProfile(accessToken)
      .then((profile) => {
        setLanguage(profile.preferred_language);
        setHumorEnabled(profile.humor_enabled);
      })
      .catch(() => {
        // Ignore initial profile sync failure when backend isn't reachable yet
      });
  }, [accessToken]);

  const ensureSession = async (overrideLang?: Language): Promise<{
    token: string;
    sid: string;
  }> => {
    const token = accessToken || (await ensureGuestSession());
    if (!token) {
      throw new Error(
        authError || 'Please configure Supabase in web/.env to start a session.'
      );
    }
    if (sessionId) return { token, sid: sessionId };

    const activeLang = overrideLang || language;
    const created = await sparshaApi.createSession(token, activeLang, humorEnabled);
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
    return { token, sid: created.session_id };
  };

  const submitMessage = async (
    textToSend: string,
    inputType: 'voice' | 'text',
    overrideLang?: Language
  ) => {
    const cleaned = textToSend.trim();
    if (!cleaned) return;
    setErrorBanner(null);
    setSending(true);

    const activeLang = overrideLang || language;
    const optimisticUserMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: cleaned,
      mode,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setDraftText('');
    setVoiceDraftPending(false);

    try {
      const { token, sid } = await ensureSession(activeLang);
      const res = await sparshaApi.sendChat(token, {
        session_id: sid,
        message: cleaned,
        language: activeLang,
        input_type: inputType,
      });
      setMode(res.mode);
      setSafetyLevel(res.safety_level);
      setShowHelpCard(res.show_help_card);
      setCrisisResources(res.crisis_resources || []);
      if (res.game) setCurrentGame(res.game);

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        mode: res.mode,
        game: res.game,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);

      if (!speech.voiceMuted) {
        speech.speakText(res.reply, activeLang);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Something went wrong.';
      setErrorBanner(msg);
    } finally {
      setSending(false);
    }
  };

  const handleToggleListen = () => {
    if (speech.isListening) {
      speech.stopListening();
      return;
    }
    speech.stopSpeaking();
    setScreen('chat');
    void ensureSession().catch((err) => {
      setErrorBanner(err instanceof Error ? err.message : 'Session error');
    });
    speech.startListening((transcript) => {
      setDraftText(transcript);
      setVoiceDraftPending(true);
    });
  };

  const handleTypeInstead = async () => {
    setScreen('chat');
    try {
      await ensureSession();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Session error');
    }
  };

  const handleQuickChip = async (prompt: string) => {
    setScreen('chat');
    await submitMessage(prompt, 'text');
  };

  const handleChangeLanguage = async (nextLang: Language) => {
    setLanguage(nextLang);
    if (!accessToken) return;
    try {
      await sparshaApi.updateProfile(accessToken, {
        preferred_language: nextLang,
      });
      if (sessionId) {
        await sparshaApi.updatePreference(accessToken, sessionId, {
          preferred_language: nextLang,
        });
      }
    } catch {
      // keep UI preference updated locally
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
      if (nextMode === 'PLAYFUL') {
        await handleFetchGame();
        setScreen('games');
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Could not change mode.'
      );
    }
  };

  const handleFetchGame = async (type?: GameType) => {
    setLoadingGame(true);
    try {
      const token = accessToken || (await ensureGuestSession());
      if (!token) return;
      const g = await sparshaApi.getRandomGame(token, language, type);
      setCurrentGame(g);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Could not load mini-game.'
      );
    } finally {
      setLoadingGame(false);
    }
  };

  const handleOpenGames = () => {
    if (safetyLevel === 'high' || mode === 'SAFETY' || !humorEnabled) return;
    setScreen('games');
    if (!currentGame) {
      void handleFetchGame();
    }
  };

  const handleToggleHumor = async () => {
    const next = !humorEnabled;
    setHumorEnabled(next);
    if (!accessToken) return;
    try {
      await sparshaApi.updateProfile(accessToken, { humor_enabled: next });
      if (sessionId) {
        const res = await sparshaApi.updatePreference(accessToken, sessionId, {
          humor_enabled: next,
        });
        setMode(res.current_mode);
      }
    } catch {
      // ignore transient sync error
    }
  };

  const handleDeleteSession = async () => {
    if (accessToken && sessionId) {
      await sparshaApi.deleteSession(accessToken, sessionId);
    }
    speech.stopSpeaking();
    setSessionId(null);
    setMessages([]);
    setMode('LISTENING');
    setSafetyLevel('none');
    setShowHelpCard(false);
    setCrisisResources([]);
    setCurrentGame(null);
    setScreen('home');
  };

  const handleDeleteAllData = async () => {
    if (accessToken) {
      await sparshaApi.deleteAllMyData(accessToken);
    }
    await resetAnonymousSession();
    speech.stopSpeaking();
    setSessionId(null);
    setMessages([]);
    setMode('LISTENING');
    setSafetyLevel('none');
    setShowHelpCard(false);
    setCrisisResources([]);
    setCurrentGame(null);
    setScreen('home');
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-medium text-espresso/75">
        Preparing your private space…
      </div>
    );
  }

  if (screen === 'settings') {
    return (
      <SettingsScreen
        language={language}
        voiceMuted={speech.voiceMuted}
        humorEnabled={humorEnabled}
        hasActiveSession={Boolean(sessionId)}
        isAnonymous={isAnonymous}
        onChangeLanguage={handleChangeLanguage}
        onToggleVoiceMuted={() => {
          if (!speech.voiceMuted) speech.stopSpeaking();
          speech.setVoiceMuted(!speech.voiceMuted);
        }}
        onToggleHumor={handleToggleHumor}
        onDeleteSession={handleDeleteSession}
        onDeleteAllData={handleDeleteAllData}
        onEmailSignIn={signInWithEmail}
        onBack={() => setScreen(sessionId ? 'chat' : 'home')}
      />
    );
  }

  if (screen === 'games') {
    return (
      <PlayfulScreen
        language={language}
        currentGame={currentGame}
        loading={loadingGame}
        onFetchGame={handleFetchGame}
        onBackToChat={() => setScreen('chat')}
      />
    );
  }

  if (screen === 'chat') {
    return (
      <ConversationScreen
        language={language}
        mode={mode}
        humorEnabled={humorEnabled}
        messages={messages}
        draftText={draftText}
        voiceDraftPending={voiceDraftPending}
        isListening={speech.isListening}
        isSpeaking={speech.isSpeaking}
        voiceMuted={speech.voiceMuted}
        recognitionSupported={speech.recognitionSupported}
        speechError={speech.speechError}
        sending={sending}
        errorBanner={errorBanner || authError}
        isOnline={isOnline}
        showHelpCard={showHelpCard}
        safetyLevel={safetyLevel}
        crisisResources={crisisResources}
        onDraftChange={(val) => setDraftText(val)}
        onClearDraft={() => {
          setDraftText('');
          setVoiceDraftPending(false);
        }}
        onSendMessage={() =>
          void submitMessage(
            draftText,
            voiceDraftPending ? 'voice' : 'text'
          )
        }
        onToggleListen={handleToggleListen}
        onToggleMute={() => {
          if (!speech.voiceMuted) speech.stopSpeaking();
          speech.setVoiceMuted(!speech.voiceMuted);
        }}
        onSpeakText={(txt) => speech.speakText(txt)}
        onStopSpeaking={speech.stopSpeaking}
        onSwitchMode={handleSwitchMode}
        onOpenGames={handleOpenGames}
        onOpenSettings={() => setScreen('settings')}
        onBackHome={() => setScreen('home')}
      />
    );
  }

  return (
    <HomeScreen
      language={language}
      humorEnabled={humorEnabled}
      isListening={speech.isListening}
      recognitionSupported={speech.recognitionSupported}
      speechError={speech.speechError || authError}
      onToggleLanguage={handleChangeLanguage}
      onOrbTap={handleToggleListen}
      onTypeInstead={() => void handleTypeInstead()}
      onQuickChip={(prompt) => void handleQuickChip(prompt)}
      onOpenSettings={() => setScreen('settings')}
    />
  );
};

export function App() {
  return (
    <AuthProvider>
      <SparshaShell />
    </AuthProvider>
  );
}

export default App;
