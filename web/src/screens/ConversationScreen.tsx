import React, { useEffect, useRef, useState } from 'react';
import {
  History,
  Mic,
  Plus,
  RefreshCw,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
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
  SessionSummaryItem,
} from '../types/api';

interface ConversationScreenProps {
  language: Language;
  mode: ModeType;
  humorEnabled: boolean;
  ttsNotice: string | null;
  sessionId: string | null;
  recentSessions: SessionSummaryItem[];
  messages: ChatMessage[];
  draftText: string;
  voiceDraftPending: boolean;
  isListening: boolean;
  speakingMessageId: string | null;
  synthesisSupported: boolean;
  voiceMuted: boolean;
  recognitionSupported: boolean;
  speechError: string | null;
  sending: boolean;
  errorBanner: string | null;
  canRetry: boolean;
  isOnline: boolean;
  showHelpCard: boolean;
  safetyLevel: 'none' | 'moderate' | 'high';
  crisisResources: CrisisResource[];
  onDraftChange: (val: string) => void;
  onClearDraft: () => void;
  onSendMessage: () => void;
  onRetryLast: () => void;
  onToggleListen: () => void;
  onToggleMute: () => void;
  onSpeakText: (text: string, messageId: string) => void;
  onStopSpeaking: () => void;
  onSwitchMode: (nextMode: Exclude<ModeType, 'SAFETY'>) => void;
  onNewConversation: () => void;
  onResumeSession: (sid: string) => void;
  onDeleteSessionById: (sid: string) => Promise<void>;
  onOpenGames: () => void;
  onOpenSuggestedTask: (taskId: string) => void;
}

export const ConversationScreen: React.FC<ConversationScreenProps> = ({
  language,
  mode,
  humorEnabled,
  ttsNotice,
  sessionId,
  recentSessions,
  messages,
  draftText,
  voiceDraftPending,
  isListening,
  speakingMessageId,
  synthesisSupported,
  voiceMuted,
  recognitionSupported,
  speechError,
  sending,
  errorBanner,
  canRetry,
  isOnline,
  showHelpCard,
  safetyLevel,
  crisisResources,
  onDraftChange,
  onClearDraft,
  onSendMessage,
  onRetryLast,
  onToggleListen,
  onToggleMute,
  onSpeakText,
  onStopSpeaking,
  onSwitchMode,
  onNewConversation,
  onResumeSession,
  onDeleteSessionById,
  onOpenGames,
  onOpenSuggestedTask,
}) => {
  const t = UI_STRINGS[language];
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [showMobileHistory, setShowMobileHistory] = useState(false);
  const isHighSafety = safetyLevel === 'high' || mode === 'SAFETY';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, showHelpCard]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim() || sending || !isOnline) return;
    onSendMessage();
  };

  const renderSessionList = (onPicked?: () => void) => (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          onNewConversation();
          onPicked?.();
        }}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy px-4 py-2.5 text-xs font-semibold text-ivory shadow-sm transition hover:bg-taupe"
      >
        <Plus className="h-4 w-4" />
        <span>New Conversation</span>
      </button>

      {recentSessions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-latte/60 bg-ivory/75 p-4 text-center text-xs text-taupe">
          Your past sessions will appear here automatically.
        </div>
      ) : (
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-0.5">
          {recentSessions.map((sess) => {
            const active = sess.session_id === sessionId;
            return (
              <div
                key={sess.session_id}
                className={`group flex items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
                  active
                    ? 'border-burgundy bg-mocha/55'
                    : 'border-latte/45 bg-ivory/80 hover:bg-mocha/35'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onResumeSession(sess.session_id);
                    onPicked?.();
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-xs font-semibold text-espresso">
                    {sess.preview}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[10px]">
                    <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-burgundy">
                      {t.modes[sess.current_mode]}
                    </span>
                    <span className="text-taupe">
                      {sess.created_at ? sess.created_at.slice(0, 10) : ''}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  aria-label="Delete session"
                  onClick={() => void onDeleteSessionById(sess.session_id)}
                  className="rounded-lg p-1.5 text-taupe opacity-75 hover:bg-rose/25 hover:text-burgundy"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Desktop Conversation History Sidebar Card */}
      <aside className="hidden lg:block lg:col-span-4 xl:col-span-3">
        <div className="surface-card sticky top-20 rounded-2xl p-4">
          <div className="mb-3 flex items-center gap-2 border-b border-latte/35 pb-2.5">
            <History className="h-4 w-4 text-burgundy" />
            <h2 className="text-sm font-bold text-espresso">
              {t.recentSessionsTitle}
            </h2>
          </div>
          {renderSessionList()}
        </div>
      </aside>

      {/* Main Conversation Workspace */}
      <section className="flex min-w-0 flex-col lg:col-span-8 xl:col-span-9">
        <div className="surface-card flex h-[calc(100vh-8.5rem)] min-h-[520px] flex-col rounded-2xl p-4 sm:p-5">
          {/* Compact Thread Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-latte/35 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMobileHistory((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-latte/55 bg-ivory px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-mocha/40 lg:hidden"
              >
                <History className="h-3.5 w-3.5 text-burgundy" />
                <span>History</span>
              </button>

              <ModePill
                mode={mode}
                language={language}
                humorEnabled={humorEnabled}
                onSelectMode={onSwitchMode}
              />
            </div>

            <div className="flex items-center gap-2">
              {speakingMessageId && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-3 py-1.5 text-xs font-semibold text-ivory hover:bg-taupe"
                >
                  <Square className="h-3 w-3 fill-ivory" />
                  <span>{t.stopAudio}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={voiceMuted ? t.replayAudio : t.mutedLabel}
                className="inline-flex items-center gap-1.5 rounded-xl border border-latte/55 bg-ivory px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-mocha/40"
              >
                {voiceMuted ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-taupe" />
                    <span className="hidden sm:inline">Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-burgundy" />
                    <span className="hidden sm:inline">Voice On</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onNewConversation}
                className="inline-flex items-center gap-1 rounded-xl border border-latte/55 bg-white px-3 py-1.5 text-xs font-semibold text-burgundy hover:bg-mocha/35 lg:hidden"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New</span>
              </button>
            </div>
          </div>

          {/* Mobile Inline History Drawer */}
          {showMobileHistory && (
            <div className="mt-3 rounded-2xl border border-latte/55 bg-ivory p-3 lg:hidden">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-espresso">
                  {t.recentSessionsTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setShowMobileHistory(false)}
                  className="rounded-lg p-1 text-taupe hover:bg-mocha/50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderSessionList(() => setShowMobileHistory(false))}
            </div>
          )}

          {/* Status Banners */}
          {!isOnline && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-burgundy/40 bg-mocha/80 px-4 py-2 text-xs font-semibold text-burgundy">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>{t.offlineBanner}</span>
            </div>
          )}

          {errorBanner && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-rose bg-rose/15 px-4 py-2 text-xs font-medium text-burgundy">
              <span>{errorBanner}</span>
              {canRetry && (
                <button
                  type="button"
                  disabled={sending || !isOnline}
                  onClick={onRetryLast}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-burgundy px-3 py-1 text-[11px] font-semibold text-ivory hover:bg-taupe disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          {ttsNotice && (
            <div className="mt-2.5 rounded-xl border border-latte/50 bg-ivory px-3.5 py-1.5 text-[11px] font-medium text-espresso/85">
              {ttsNotice}
            </div>
          )}

          {showHelpCard && (
            <div className="mt-3">
              <SafetyCard
                language={language}
                resources={crisisResources}
                highRisk={isHighSafety}
              />
            </div>
          )}

          {/* Scrollable Messages Feed */}
          <div className="mt-3 flex-1 space-y-3.5 overflow-y-auto px-1 pb-3">
            {messages.map((msg) => (
              <ChatBubble
                key={msg.id}
                message={msg}
                language={language}
                speakingMessageId={speakingMessageId}
                synthesisSupported={synthesisSupported}
                onSpeak={onSpeakText}
                onStopSpeaking={onStopSpeaking}
                onAnotherGame={onOpenGames}
                onOpenSuggestedTask={onOpenSuggestedTask}
                showGames={!isHighSafety}
              />
            ))}

            {sending && (
              <div className="flex items-center gap-2.5">
                <GlowingOrb size="xs" />
                <div className="surface-cream rounded-2xl rounded-tl-md px-4 py-2.5 text-xs font-medium text-espresso/80">
                  Thinking…
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Live Voice Listening Bar */}
          {isListening && (
            <div className="surface-cream mb-2.5 flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
              <div className="flex items-center gap-3">
                <GlowingOrb
                  size="md"
                  isListening
                  onClick={onToggleListen}
                  ariaLabel="Stop recording"
                />
                <div>
                  <p className="text-xs font-bold text-burgundy">{t.listeningHint}</p>
                  <div className="mt-1 flex items-center gap-1" aria-hidden="true">
                    <span className="h-3 w-1 animate-pulse rounded-full bg-burgundy/70" />
                    <span className="h-5 w-1 animate-pulse rounded-full bg-rose" />
                    <span className="h-4 w-1 animate-pulse rounded-full bg-burgundy/80" />
                    <span className="h-5 w-1 animate-pulse rounded-full bg-sage" />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleListen}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory"
              >
                <Square className="h-3.5 w-3.5 fill-ivory" />
                Stop
              </button>
            </div>
          )}

          {voiceDraftPending && draftText && !isListening && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-sage/70 bg-sage/20 px-3.5 py-2 text-xs text-espresso">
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
            <p className="mb-2 rounded-xl bg-mocha/75 px-3.5 py-2 text-xs font-medium text-burgundy">
              {speechError}
            </p>
          )}

          {/* Bottom Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 rounded-2xl border border-latte/60 bg-ivory p-2"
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
              placeholder={voiceDraftPending ? t.draftPlaceholder : t.textPlaceholder}
              className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-espresso placeholder:text-taupe/70 focus:outline-none"
            />

            {recognitionSupported && (
              <button
                type="button"
                onClick={onToggleListen}
                aria-label={isListening ? 'Stop mic' : t.tapOrbSpeak}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                  isListening
                    ? 'bg-burgundy text-ivory'
                    : 'bg-white border border-latte/50 text-burgundy hover:bg-mocha/40'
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
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-burgundy text-ivory transition hover:bg-taupe disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
