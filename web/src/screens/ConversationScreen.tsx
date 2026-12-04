import React, { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Gamepad2,
  Mic,
  Send,
  Settings,
  Square,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { ChatBubble } from '../components/ChatBubble';
import { GlowingOrb } from '../components/GlowingOrb';
import { ModePill } from '../components/ModePill';
import { SafetyCard } from '../components/SafetyCard';
import { UI_STRINGS } from '../i18n/strings';
import type {
  ChatMessage,
  CrisisResource,
  Language,
  ModeType,
} from '../types/api';

interface ConversationScreenProps {
  language: Language;
  mode: ModeType;
  humorEnabled: boolean;
  messages: ChatMessage[];
  draftText: string;
  voiceDraftPending: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  voiceMuted: boolean;
  recognitionSupported: boolean;
  speechError: string | null;
  sending: boolean;
  errorBanner: string | null;
  isOnline: boolean;
  showHelpCard: boolean;
  safetyLevel: 'none' | 'moderate' | 'high';
  crisisResources: CrisisResource[];
  onDraftChange: (val: string) => void;
  onClearDraft: () => void;
  onSendMessage: () => void;
  onToggleListen: () => void;
  onToggleMute: () => void;
  onSpeakText: (text: string) => void;
  onStopSpeaking: () => void;
  onSwitchMode: (nextMode: Exclude<ModeType, 'SAFETY'>) => void;
  onOpenGames: () => void;
  onOpenSettings: () => void;
  onBackHome: () => void;
}

export const ConversationScreen: React.FC<ConversationScreenProps> = ({
  language,
  mode,
  humorEnabled,
  messages,
  draftText,
  voiceDraftPending,
  isListening,
  isSpeaking,
  voiceMuted,
  recognitionSupported,
  speechError,
  sending,
  errorBanner,
  isOnline,
  showHelpCard,
  safetyLevel,
  crisisResources,
  onDraftChange,
  onClearDraft,
  onSendMessage,
  onToggleListen,
  onToggleMute,
  onSpeakText,
  onStopSpeaking,
  onSwitchMode,
  onOpenGames,
  onOpenSettings,
  onBackHome,
}) => {
  const t = UI_STRINGS[language];
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isHighSafety = safetyLevel === 'high' || mode === 'SAFETY';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, showHelpCard]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim() || sending || !isOnline) return;
    onSendMessage();
  };

  return (
    <div className="mx-auto flex h-screen w-full max-w-3xl flex-col px-3 py-3 sm:px-5 sm:py-5">
      {/* Header */}
      <header className="glass-panel flex items-center justify-between gap-2 rounded-3xl px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackHome}
            aria-label={t.backHome}
            className="flex h-9 w-9 items-center justify-center rounded-full text-espresso hover:bg-mocha/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <ModePill
            mode={mode}
            language={language}
            humorEnabled={humorEnabled}
            onSelectMode={onSwitchMode}
          />
        </div>

        <div className="flex items-center gap-1.5">
          {!isHighSafety && humorEnabled && (
            <button
              type="button"
              onClick={onOpenGames}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-latte bg-mocha/75 px-3 py-1 text-xs font-semibold text-espresso hover:bg-mocha"
            >
              <Gamepad2 className="h-3.5 w-3.5 text-burgundy" />
              <span className="hidden sm:inline">{t.playGamesBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={voiceMuted ? t.replayAudio : t.mutedLabel}
            className="flex h-9 w-9 items-center justify-center rounded-full text-espresso hover:bg-mocha/60"
          >
            {voiceMuted ? (
              <VolumeX className="h-4 w-4 text-espresso/60" />
            ) : (
              <Volume2 className="h-4 w-4 text-burgundy" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settingsTitle}
            className="flex h-9 w-9 items-center justify-center rounded-full text-espresso hover:bg-mocha/60"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Banners */}
      {!isOnline && (
        <div className="mt-2.5 flex items-center gap-2 rounded-2xl border border-burgundy/40 bg-mocha/90 px-4 py-2.5 text-xs font-semibold text-burgundy">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>{t.offlineBanner}</span>
        </div>
      )}

      {errorBanner && (
        <div className="mt-2.5 rounded-2xl border border-rose bg-white/90 px-4 py-2.5 text-xs font-medium text-burgundy">
          {errorBanner}
        </div>
      )}

      {/* Persistent Safety Card when triggered */}
      {showHelpCard && (
        <div className="mt-3">
          <SafetyCard
            language={language}
            resources={crisisResources}
            highRisk={isHighSafety}
          />
        </div>
      )}

      {/* Messages Feed */}
      <main className="mt-3 flex-1 space-y-3.5 overflow-y-auto px-1 pb-4">
        {messages.map((msg) => (
          <ChatBubble
            key={msg.id}
            message={msg}
            language={language}
            isSpeaking={isSpeaking}
            onSpeak={onSpeakText}
            onStopSpeaking={onStopSpeaking}
            onAnotherGame={onOpenGames}
            showGames={!isHighSafety}
          />
        ))}

        {sending && (
          <div className="flex items-center gap-2.5">
            <GlowingOrb size="xs" />
            <div className="glass-panel rounded-3xl rounded-tl-md px-4 py-3 text-xs font-medium text-espresso/75">
              •••
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </main>

      {/* Live Voice Listening Overlay */}
      {isListening && (
        <div className="glass-cream mb-2.5 flex items-center justify-between gap-3 rounded-3xl px-4 py-3">
          <div className="flex items-center gap-3">
            <GlowingOrb
              size="md"
              isListening
              onClick={onToggleListen}
              ariaLabel="Stop recording"
            />
            <div>
              <p className="text-xs font-bold text-burgundy">{t.listeningHint}</p>
              <div className="mt-1.5 flex items-center gap-1" aria-hidden="true">
                <span className="h-3 w-1 animate-pulse rounded-full bg-burgundy/70" />
                <span className="h-5 w-1 animate-pulse rounded-full bg-rose" />
                <span className="h-4 w-1 animate-pulse rounded-full bg-burgundy/80" />
                <span className="h-6 w-1 animate-pulse rounded-full bg-sage" />
                <span className="h-3 w-1 animate-pulse rounded-full bg-burgundy/70" />
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleListen}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-burgundy px-4 py-2 text-xs font-semibold text-ivory"
          >
            <Square className="h-3.5 w-3.5 fill-ivory" />
            Stop
          </button>
        </div>
      )}

      {/* Editable Transcript Preview Notice */}
      {voiceDraftPending && draftText && !isListening && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border border-sage/70 bg-sage/20 px-3.5 py-2 text-xs text-espresso">
          <span className="font-medium">{t.draftLabel}</span>
          <button
            type="button"
            onClick={onClearDraft}
            className="font-semibold text-burgundy hover:underline"
          >
            {t.clearDraft}
          </button>
        </div>
      )}

      {speechError && (
        <p className="mb-2 rounded-2xl bg-mocha/85 px-3.5 py-2 text-xs font-medium text-burgundy">
          {speechError}
        </p>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="glass-panel flex items-end gap-2 rounded-3xl p-2"
      >
        <textarea
          rows={1}
          value={draftText}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          placeholder={
            voiceDraftPending ? t.draftPlaceholder : t.textPlaceholder
          }
          className="max-h-28 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-espresso placeholder:text-espresso/45 focus:outline-none"
        />

        {recognitionSupported && (
          <button
            type="button"
            onClick={onToggleListen}
            aria-label={isListening ? 'Stop mic' : t.tapOrbSpeak}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${
              isListening
                ? 'bg-burgundy text-ivory'
                : 'bg-mocha/80 text-burgundy hover:bg-rose/40'
            }`}
          >
            {isListening ? (
              <Square className="h-4 w-4 fill-ivory" />
            ) : (
              <Mic className="h-5 w-5" />
            )}
          </button>
        )}

        <button
          type="submit"
          disabled={!draftText.trim() || sending || !isOnline}
          aria-label={t.send}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-burgundy text-ivory transition hover:bg-taupe disabled:opacity-45"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
