import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Compass,
  Gamepad2,
  HeartHandshake,
  History,
  ListChecks,
  LogIn,
  MessageSquareText,
  Mic,
  Play,
  RefreshCw,
  Repeat,
  Send,
  ShieldCheck,
  Smile,
  Sparkles,
  Square,
  Timer,
  UserPlus,
  Volume2,
} from 'lucide-react';
import { GlowingOrb } from '../components/GlowingOrb';
import { UI_STRINGS } from '../i18n/strings';
import {
  describeVoiceState,
  VOICE_PAUSE_OPTIONS,
  type VoiceState,
} from '../speech/useSpeech';
import type {
  Language,
  LanguageMode,
  ModeType,
  ProfileResponse,
  SessionSummaryItem,
  UserTaskLogItem,
  VoiceOption,
  WellnessTaskPayload,
} from '../types/api';

interface HomeScreenProps {
  language: Language;
  languageMode: LanguageMode;
  activeMode: ModeType;
  humorEnabled: boolean;
  gamesEnabled: boolean;
  tasksEnabled: boolean;
  isAuthenticated: boolean;
  profile: ProfileResponse | null;
  voices: VoiceOption[];
  selectedVoiceId: string;
  previewingVoiceId: string | null;
  recentSessions: SessionSummaryItem[];
  tasks: WellnessTaskPayload[];
  taskLogs: UserTaskLogItem[];
  draftText: string;
  voiceDraftPending: boolean;
  voiceState: VoiceState;
  interimTranscript: string;
  continuousVoice: boolean;
  continuousSupported: boolean;
  silenceTimeoutMs: number;
  isListening: boolean;
  isSpeaking: boolean;
  sending: boolean;
  recognitionSupported: boolean;
  speechError: string | null;
  errorBanner: string | null;
  errorCode: string | null;
  canRetry: boolean;
  onRetryLast: () => void;
  onDraftChange: (val: string) => void;
  onClearDraft: () => void;
  onSendFromHome: () => void;
  onToggleLanguageMode: (langMode: LanguageMode) => void;
  onToggleContinuousVoice: () => void;
  onChangeSilenceTimeout: (ms: number) => void;
  onStopAllVoice: () => void;
  onSelectVoiceId: (voiceId: string) => void;
  onPreviewVoice: (voiceId: string, lang: Language) => void;
  onStopPreview: () => void;
  onStopSpeaking: () => void;
  onOrbTap: () => void;
  onTypeInstead: () => void;
  onQuickInteraction: (
    targetMode: 'LISTENING' | 'PLAYFUL' | 'GUIDANCE',
    prompt: string
  ) => void;
  onResumeSession: (sessionId: string) => void;
  onOpenTasks: (taskId?: string) => void;
  onOpenGames: () => void;
  onOpenChat: () => void;
  onGoSignIn: () => void;
  onGoSignUp: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  language,
  languageMode,
  activeMode,
  humorEnabled,
  gamesEnabled,
  tasksEnabled,
  isAuthenticated,
  profile,
  voices,
  selectedVoiceId,
  previewingVoiceId,
  recentSessions,
  tasks,
  taskLogs,
  draftText,
  voiceDraftPending,
  voiceState,
  interimTranscript,
  continuousVoice,
  continuousSupported,
  silenceTimeoutMs,
  isListening,
  isSpeaking,
  sending,
  recognitionSupported,
  speechError,
  errorBanner,
  errorCode,
  canRetry,
  onRetryLast,
  onDraftChange,
  onClearDraft,
  onSendFromHome,
  onToggleLanguageMode,
  onToggleContinuousVoice,
  onChangeSilenceTimeout,
  onStopAllVoice,
  onSelectVoiceId,
  onPreviewVoice,
  onStopPreview,
  onOrbTap,
  onTypeInstead,
  onQuickInteraction,
  onResumeSession,
  onOpenTasks,
  onOpenGames,
  onOpenChat,
  onGoSignIn,
  onGoSignUp,
}) => {
  const t = UI_STRINGS[language];
  const [showGuestPrefs, setShowGuestPrefs] = useState(false);

  const displayName = profile?.full_name?.trim() || profile?.email || '';
  const firstName = displayName ? displayName.split(' ')[0] : '';
  const activeVoice = voices.find((v) => v.id === selectedVoiceId);
  const completedIds = new Set(
    taskLogs.filter((l) => l.status === 'completed').map((l) => l.task_id)
  );

  // Public unauthenticated view (strictly no protected dashboard content exposed)
  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-between px-5 py-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-lg font-bold tracking-tight text-espresso">
              <Sparkles className="h-4 w-4 text-burgundy" />
              {t.brand}
            </span>
            <p className="text-[11px] font-medium text-espresso/65">{t.aiNotice}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Language switch"
              className="surface-card inline-flex rounded-full p-1"
            >
              {(['auto', 'en', 'te'] as LanguageMode[]).map((langOpt) => {
                const active = languageMode === langOpt;
                return (
                  <button
                    key={langOpt}
                    type="button"
                    onClick={() => onToggleLanguageMode(langOpt)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-burgundy text-ivory shadow-sm'
                        : 'text-espresso/75 hover:text-espresso'
                    }`}
                  >
                    {langOpt === 'auto' ? 'Auto' : langOpt === 'en' ? 'English' : 'తెలుగు'}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onGoSignIn}
              className="surface-card inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-espresso transition hover:bg-mocha/40"
            >
              <LogIn className="h-3.5 w-3.5 text-burgundy" />
              {t.signInBtn}
            </button>
            <button
              type="button"
              onClick={onGoSignUp}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-burgundy px-3.5 text-xs font-semibold text-ivory shadow-sm transition hover:bg-taupe"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {t.createAccountBtn}
            </button>
          </div>
        </header>

        <main className="my-auto flex flex-col items-center py-8 text-center">
          <h1 className="max-w-md text-2xl font-bold leading-tight text-espresso sm:text-3xl">
            {t.greetingTitle}
          </h1>
          <p className="mt-2.5 max-w-md text-sm leading-relaxed text-espresso/75 sm:text-base">
            {t.greetingSubtitle}
          </p>

          <div className="mt-4 flex flex-col items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-latte/75 bg-mocha/65 px-4 py-1.5 text-xs font-medium text-espresso">
              <ShieldCheck className="h-4 w-4 text-burgundy" />
              <span>{t.publicCtaHint}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowGuestPrefs((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-latte bg-white/90 px-3.5 py-1 text-xs font-semibold text-burgundy hover:bg-white"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {showGuestPrefs ? 'Hide Voice Preview' : 'Preview Voices (Session)'}
            </button>
            {showGuestPrefs && voices.length > 0 && (
              <div className="surface-card mt-1 grid w-full max-w-md gap-2 rounded-2xl p-4 text-left sm:grid-cols-2">
                {voices
                  .slice(0, 4)
                  .concat(voices.filter((v) => v.supports_telugu))
                  .map((v) => {
                    const chosen = v.id === selectedVoiceId;
                    const playing = previewingVoiceId === v.id;
                    return (
                      <div
                        key={v.id}
                        className={`rounded-xl border p-2.5 text-xs ${
                          chosen ? 'border-burgundy bg-mocha/40' : 'border-latte/50 bg-ivory'
                        }`}
                      >
                        <div className="font-bold text-espresso">{v.name}</div>
                        <div className="text-[11px] text-burgundy">
                          {v.voice_type} • {v.language}
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              playing ? onStopPreview() : onPreviewVoice(v.id, v.language_code)
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-latte bg-white px-2.5 py-1 text-[11px] font-semibold text-espresso"
                          >
                            {playing ? (
                              <Square className="h-2.5 w-2.5 fill-burgundy" />
                            ) : (
                              <Play className="h-2.5 w-2.5 text-burgundy" />
                            )}
                            {playing ? 'Stop' : 'Preview'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectVoiceId(v.id)}
                            className={`flex-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              chosen ? 'bg-burgundy text-ivory' : 'bg-mocha text-espresso'
                            }`}
                          >
                            {chosen ? 'Selected' : 'Use'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          <div className="my-8 flex flex-col items-center">
            <GlowingOrb size="lg" isListening={false} onClick={onOrbTap} ariaLabel={t.tapOrbSpeak} />
            <p className="mt-4 text-sm font-semibold text-burgundy">{t.tapOrbSpeak}</p>
          </div>

          <button
            type="button"
            onClick={onTypeInstead}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-latte bg-white px-5 py-2.5 text-sm font-semibold text-espresso shadow-sm transition hover:bg-mocha/40"
          >
            <span>{t.typeInstead}</span>
          </button>
        </main>

        <footer className="text-center text-[11px] text-espresso/60">
          {t.tagline} • Emergency 112 • Tele-MANAS 14416
        </footer>
      </div>
    );
  }

  // Authenticated Full-Width Dashboard Home
  const voiceStatusLabel = describeVoiceState(voiceState, language);

  const quickOptions: {
    mode: 'LISTENING' | 'PLAYFUL' | 'GUIDANCE';
    label: string;
    subtitle: string;
    prompt: string;
    icon: React.ComponentType<{ className?: string }>;
    disabled?: boolean;
  }[] = [
    {
      mode: 'LISTENING',
      label: language === 'te' ? 'వినండి చాలు' : 'Just Listen',
      subtitle:
        language === 'te' ? 'సలహాలు లేకుండా వింటారు' : 'Reflective listening, zero unsolicited advice',
      prompt:
        language === 'te'
          ? 'నా బాధ చెప్పుకోవాలి, దయచేసి సలహా లేకుండా వినండి'
          : 'I just want to vent, please just listen',
      icon: HeartHandshake,
    },
    {
      mode: 'PLAYFUL',
      label: language === 'te' ? 'నవ్వించు' : 'Make Me Laugh',
      subtitle: humorEnabled
        ? language === 'te'
          ? 'తేలికపాటి జోక్ లేదా సరదా మాట'
          : 'Gentle humour to lighten the mood'
        : 'Enable light humour in Settings',
      prompt: language === 'te' ? 'నన్ను నవ్వించు ఒక జోక్ చెప్పు' : 'Tell me something funny',
      icon: Smile,
      disabled: !humorEnabled,
    },
    {
      mode: 'GUIDANCE',
      label: language === 'te' ? 'సలహా కావాలి' : 'I Need Advice',
      subtitle:
        language === 'te'
          ? 'స్పష్టమైన చిన్న సూచనలు'
          : 'Practical, low-pressure ideas & answers',
      prompt: language === 'te' ? 'నాకు ఒక చిన్న సలహా కావాలి' : 'I need practical advice',
      icon: Compass,
    },
  ];

  const handleHomeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim() || sending) return;
    onSendFromHome();
  };

  return (
    <div className="space-y-6">
      {/* Welcome Summary Banner */}
      <section className="surface-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0 space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-mocha/70 px-3 py-0.5 text-[11px] font-semibold text-burgundy">
            <Sparkles className="h-3 w-3" />
            <span>{t.aiNotice}</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-espresso sm:text-2xl">
            {firstName
              ? language === 'te'
                ? `స్వాగతం ${firstName}, ఈ రోజు ఎలా ఉన్నారు?`
                : `Welcome back, ${firstName}.`
              : t.greetingTitle}
          </h2>
          <p className="text-sm text-taupe">
            {language === 'te'
              ? 'మీ ఆలోచనలు పంచుకోండి లేదా ఒక చిన్న విరామ పని ఎంచుకోండి.'
              : 'Share whatever is on your mind — calm listening, light distraction, or thoughtful clarity at your pace.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-latte/45 bg-ivory px-3.5 py-2 text-xs">
            <div className="text-[11px] font-medium text-taupe">Active Mode</div>
            <div className="font-semibold text-espresso">{t.modes[activeMode]}</div>
          </div>
          <div className="rounded-xl border border-latte/45 bg-ivory px-3.5 py-2 text-xs">
            <div className="text-[11px] font-medium text-taupe">Voice</div>
            <div className="max-w-[150px] truncate font-semibold text-espresso">
              {activeVoice?.name || 'Neerja'}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenChat}
            className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-4 py-2.5 text-xs font-semibold text-ivory shadow-sm transition hover:bg-taupe"
          >
            <MessageSquareText className="h-4 w-4" />
            <span>Open Thread</span>
          </button>
        </div>
      </section>

      {/* Main 2-Column Balanced Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Primary Column: Voice + Text Companion Hub + Quick Preferences */}
        <div className="space-y-6 xl:col-span-7">
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-latte/35 pb-4">
              <div>
                <h3 className="text-base font-bold text-espresso">
                  {language === 'te' ? 'సంభాషణ ప్రారంభించండి' : 'Talk or Write to Sparsha'}
                </h3>
                <p className="text-xs text-taupe">
                  Speak freely or type below. Audio stays private on your device.
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  isListening
                    ? 'bg-rose/45 text-burgundy'
                    : sending || voiceState === 'SENDING_TO_BACKEND' || voiceState === 'RECEIVING_RESPONSE'
                      ? 'bg-mocha text-espresso'
                      : isSpeaking
                        ? 'bg-sage/45 text-espresso'
                        : 'bg-ivory text-taupe border border-latte/45'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    voiceState === 'IDLE' && !sending ? 'bg-taupe/60' : 'animate-pulse bg-burgundy'
                  }`}
                />
                {voiceStatusLabel}
              </span>
            </div>

            {errorBanner && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose bg-rose/15 px-3.5 py-2.5 text-xs font-medium text-burgundy">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p>{errorBanner}</p>
                  {(errorCode === 'llm_not_configured' || errorCode === 'llm_auth_failed') && (
                    <p className="text-[11px] text-espresso/80">
                      Set a valid <code className="rounded bg-white/80 px-1 py-0.5 font-mono">LLM_API_KEY</code> in{' '}
                      <code className="rounded bg-white/80 px-1 py-0.5 font-mono">backend/.env</code>, restart the
                      backend, and tap Retry.
                    </p>
                  )}
                </div>
                {canRetry && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={onRetryLast}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-burgundy px-3 py-1.5 text-[11px] font-semibold text-ivory hover:bg-taupe disabled:opacity-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                )}
              </div>
            )}

            {speechError && (
              <div className="mt-4 rounded-xl border border-latte bg-mocha/60 px-3.5 py-2 text-xs font-medium text-burgundy">
                {speechError}
              </div>
            )}

            {/* Large Calm Voice Stage */}
            <div className="my-5 flex flex-col items-center gap-4 rounded-2xl border border-latte/35 bg-ivory/80 p-5 sm:flex-row sm:justify-between">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <GlowingOrb
                  size="lg"
                  isListening={isListening}
                  isSpeaking={isSpeaking}
                  isProcessing={sending}
                  disabled={sending}
                  onClick={onOrbTap}
                  ariaLabel={isListening ? 'Stop microphone' : 'Start microphone'}
                />
                <div className="text-center sm:text-left">
                  <div className="text-sm font-bold text-espresso">{voiceStatusLabel}</div>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-taupe">
                    {recognitionSupported
                      ? isListening
                        ? interimTranscript || draftText || 'Speak naturally — short pauses will not cut off your thought.'
                        : continuousSupported
                          ? 'Tap the orb to talk. Continuous voice waits patiently during natural pauses and resumes after replies.'
                          : 'Tap the orb to talk. Auto-recovery resumes listening smoothly across pauses on this device.'
                      : 'Voice recognition is unavailable in this browser—use the text composer right below.'}
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                    <button
                      type="button"
                      disabled={sending}
                      onClick={onOrbTap}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                        isListening
                          ? 'bg-burgundy text-ivory'
                          : 'border border-burgundy/40 bg-white text-burgundy hover:bg-mocha/40'
                      }`}
                    >
                      {isListening ? (
                        <>
                          <Square className="h-3.5 w-3.5 fill-ivory" />
                          Stop Listening
                        </>
                      ) : (
                        <>
                          <Mic className="h-3.5 w-3.5" />
                          {language === 'te' ? 'మైక్ ప్రారంభించు' : 'Start Voice'}
                        </>
                      )}
                    </button>

                    {(isSpeaking || sending || voiceState !== 'IDLE') && (
                      <button
                        type="button"
                        onClick={onStopAllVoice}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-latte bg-white px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-mocha/50"
                      >
                        <Square className="h-3.5 w-3.5 fill-burgundy text-burgundy" />
                        {isSpeaking ? 'Stop Audio' : 'Stop Voice'}
                      </button>
                    )}

                    {recognitionSupported && (
                      <>
                        <button
                          type="button"
                          aria-pressed={continuousVoice}
                          onClick={onToggleContinuousVoice}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            continuousVoice
                              ? 'border-burgundy/40 bg-mocha/45 text-burgundy'
                              : 'border-latte bg-white text-taupe hover:bg-mocha/30'
                          }`}
                        >
                          <Repeat className="h-3.5 w-3.5" />
                          <span>{continuousVoice ? 'Continuous' : 'One-turn'}</span>
                        </button>

                        <label className="inline-flex items-center gap-1.5 rounded-xl border border-latte bg-white px-3 py-2 text-xs font-medium text-espresso">
                          <Timer className="h-3.5 w-3.5 text-burgundy" />
                          <select
                            aria-label="Silence wait before auto-send"
                            value={silenceTimeoutMs}
                            onChange={(e) => onChangeSilenceTimeout(Number(e.target.value))}
                            className="bg-transparent text-xs font-semibold text-espresso focus:outline-none"
                          >
                            {VOICE_PAUSE_OPTIONS.map((opt) => (
                              <option key={opt.ms} value={opt.ms}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Voice Draft / Text Input Form */}
            <form onSubmit={handleHomeSubmit} className="space-y-2.5">
              {voiceDraftPending && draftText && !isListening && (
                <div className="flex items-center justify-between rounded-xl border border-sage/60 bg-sage/20 px-3 py-1.5 text-xs text-espresso">
                  <span>{t.draftLabel}</span>
                  <button
                    type="button"
                    onClick={onClearDraft}
                    className="font-semibold text-burgundy hover:underline"
                  >
                    {t.clearDraft}
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <textarea
                  rows={2}
                  value={draftText}
                  onChange={(e) => onDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleHomeSubmit(e);
                    }
                  }}
                  placeholder={voiceDraftPending ? t.draftPlaceholder : t.textPlaceholder}
                  className="min-h-[54px] flex-1 resize-none rounded-xl border border-latte/65 bg-white px-3.5 py-2.5 text-sm text-espresso placeholder:text-taupe/70 focus:border-burgundy focus:outline-none"
                />
                <div className="flex items-stretch gap-2">
                  <button
                    type="submit"
                    disabled={!draftText.trim() || sending}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-burgundy px-5 py-2.5 text-xs font-semibold text-ivory shadow-sm transition hover:bg-taupe disabled:opacity-45 sm:flex-initial"
                  >
                    <Send className="h-4 w-4" />
                    <span>{sending ? 'Sending…' : t.send}</span>
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Quick Interaction Options — Actually updates active conversation preference */}
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-espresso">
                  Quick Interaction Modes
                </h3>
                <p className="text-xs text-taupe">
                  Sets your live conversation preference and opens a tailored response.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {quickOptions.map((opt) => {
                const Icon = opt.icon;
                const isSelectedMode = activeMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    disabled={opt.disabled || sending}
                    onClick={() => onQuickInteraction(opt.mode, opt.prompt)}
                    className={`flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      isSelectedMode
                        ? 'border-burgundy bg-mocha/55 shadow-sm'
                        : 'border-latte/45 bg-ivory/75 hover:border-burgundy/40 hover:bg-mocha/35'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          isSelectedMode
                            ? 'bg-burgundy text-ivory'
                            : 'bg-white text-burgundy border border-latte/40'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      {isSelectedMode && (
                        <span className="rounded-full bg-burgundy/15 px-2 py-0.5 text-[10px] font-bold text-burgundy">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-3">
                      <div className="text-sm font-bold text-espresso">{opt.label}</div>
                      <p className="mt-0.5 text-xs leading-snug text-taupe">{opt.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Supporting Column: Recent Conversations, Wellness Tasks & Recommended Activities */}
        <div className="space-y-6 xl:col-span-5">
          {/* Recent Conversations */}
          <section className="surface-card rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-burgundy" />
                <h3 className="text-sm font-bold text-espresso">
                  {t.recentSessionsTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={onOpenChat}
                className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy hover:underline"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {recentSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-latte/60 bg-ivory/70 p-4 text-xs text-taupe">
                No conversations saved yet. Speak or type on the left to begin your first thread.
              </div>
            ) : (
              <div className="space-y-2">
                {recentSessions.slice(0, 4).map((sess) => (
                  <button
                    key={sess.session_id}
                    type="button"
                    onClick={() => onResumeSession(sess.session_id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-latte/40 bg-ivory/75 px-3.5 py-2.5 text-left transition hover:border-burgundy/40 hover:bg-mocha/35"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-espresso">
                        {sess.preview}
                      </div>
                      <div className="mt-0.5 text-[11px] text-taupe">
                        {sess.created_at ? sess.created_at.slice(0, 10) : 'Recent'}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-mocha px-2.5 py-0.5 text-[10px] font-semibold text-burgundy">
                      {t.modes[sess.current_mode]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Available Wellness Tasks */}
          <section className="surface-card rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-burgundy" />
                <h3 className="text-sm font-bold text-espresso">
                  Available Wellness Tasks
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onOpenTasks()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy hover:underline"
              >
                All ({tasks.length || 8})
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {!tasksEnabled ? (
              <p className="rounded-xl bg-ivory p-3 text-xs text-taupe">
                Wellness suggestions are paused in Settings. You can still browse them anytime from the sidebar.
              </p>
            ) : tasks.length === 0 ? (
              <p className="text-xs text-taupe">Loading gentle activities…</p>
            ) : (
              <div className="space-y-2.5">
                {tasks.slice(0, 3).map((task) => {
                  const done = completedIds.has(task.id);
                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-latte/40 bg-ivory/75 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-bold text-espresso">
                            {task.title}
                          </span>
                          {done && (
                            <span className="rounded-full bg-sage/45 px-2 py-0.5 text-[10px] font-semibold text-espresso">
                              Done
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-taupe">
                          <Clock className="h-3 w-3" />
                          <span>
                            {task.duration_seconds >= 60
                              ? `${Math.round(task.duration_seconds / 60)} min`
                              : `${task.duration_seconds}s`}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenTasks(task.id)}
                        className="shrink-0 rounded-lg bg-burgundy px-3 py-1.5 text-[11px] font-semibold text-ivory hover:bg-taupe"
                      >
                        Start
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recommended Activities & Mind Breathers */}
          <section className="surface-cream rounded-2xl p-5">
            <div className="flex items-center gap-2">
              <Gamepad2 className="h-4 w-4 text-burgundy" />
              <h3 className="text-sm font-bold text-espresso">
                Recommended Breaks & Activities
              </h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-espresso/80">
              Need a gentle mental shift without heavy conversation? Try a 1-minute breathing reset or an interactive brain game.
            </p>
            <div className="mt-3.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenTasks('breathing-break')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-3.5 py-2 text-xs font-semibold text-ivory hover:bg-taupe"
              >
                <Clock className="h-3.5 w-3.5" />
                1-Min Breathing
              </button>
              {gamesEnabled && humorEnabled && (
                <button
                  type="button"
                  onClick={onOpenGames}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-latte bg-white px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-mocha/40"
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-burgundy" />
                  Play a Mini-Game
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
