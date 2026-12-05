import React, { useState } from 'react';
import {
  CheckCircle2,
  Gamepad2,
  Lightbulb,
  LogOut,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { ActiveGameState, Language } from '../types/api';

interface ActiveGameBannerProps {
  activeGame: ActiveGameState;
  language: Language;
  busy: boolean;
  onAction: (
    action: 'answer' | 'hint' | 'next' | 'restart' | 'exit' | 'reveal',
    answer?: string
  ) => void;
}

export const ActiveGameBanner: React.FC<ActiveGameBannerProps> = ({
  activeGame,
  language,
  busy,
  onAction,
}) => {
  const [quickGuess, setQuickGuess] = useState('');

  if (activeGame.status === 'exited') {
    return null;
  }

  const isCompleted = activeGame.status === 'completed';

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickGuess.trim();
    if (!cleaned || busy) return;
    setQuickGuess('');
    onAction('answer', cleaned);
  };

  return (
    <div className="surface-cream mt-2.5 rounded-2xl border border-burgundy/25 p-3.5 text-xs shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-burgundy px-2.5 py-0.5 text-[11px] font-bold text-ivory">
            <Gamepad2 className="h-3 w-3" />
            {activeGame.title}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-semibold text-burgundy border border-latte/45">
            <Trophy className="h-3 w-3" />
            Score: {activeGame.score}
          </span>
          <span className="rounded-full bg-white/85 px-2.5 py-0.5 font-medium text-espresso/85 border border-latte/40">
            Round {Math.min(activeGame.progress_current, activeGame.progress_total)}/
            {activeGame.progress_total} • {activeGame.difficulty}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isCompleted && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction('hint')}
              className="inline-flex items-center gap-1 rounded-lg border border-latte bg-white px-2.5 py-1 text-[11px] font-semibold text-espresso hover:bg-mocha/40 disabled:opacity-50"
            >
              <Lightbulb className="h-3 w-3 text-burgundy" />
              Hint
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction('next')}
            className="inline-flex items-center gap-1 rounded-lg border border-latte bg-white px-2.5 py-1 text-[11px] font-semibold text-espresso hover:bg-mocha/40 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 text-burgundy ${busy ? 'animate-spin' : ''}`} />
            Next
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction('restart')}
            className="inline-flex items-center gap-1 rounded-lg border border-latte bg-white px-2.5 py-1 text-[11px] font-semibold text-espresso hover:bg-mocha/40 disabled:opacity-50"
          >
            <RotateCcw className="h-3 w-3" />
            Restart
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction('exit')}
            className="inline-flex items-center gap-1 rounded-lg bg-burgundy/10 px-2.5 py-1 text-[11px] font-semibold text-burgundy hover:bg-rose/30 disabled:opacity-50"
          >
            <LogOut className="h-3 w-3" />
            Exit Game
          </button>
        </div>
      </div>

      <p className="mt-2 whitespace-pre-line text-sm font-semibold text-espresso">
        {activeGame.current_question}
      </p>

      {activeGame.game_type === 'word_chain' && activeGame.used_words.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <span className="text-[11px] font-semibold text-taupe">Chain:</span>
          {activeGame.used_words.slice(-6).map((word, idx) => (
            <span
              key={`${word}-${idx}`}
              className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold capitalize text-espresso border border-latte/45"
            >
              {word}
            </span>
          ))}
        </div>
      )}

      {activeGame.hint_revealed && activeGame.hint && (
        <div className="mt-2 rounded-xl bg-white/85 px-3 py-1.5 text-[11px] font-medium text-espresso">
          <span className="font-bold text-burgundy">Hint: </span>
          {activeGame.hint}
        </div>
      )}

      {activeGame.last_feedback && (
        <div className="mt-2 flex items-start gap-1.5 rounded-xl border border-sage/60 bg-sage/20 px-3 py-1.5 text-[11px] font-medium text-espresso">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-burgundy" />
          <span>{activeGame.last_feedback}</span>
        </div>
      )}

      {!isCompleted && activeGame.options.length > 0 && !activeGame.revealed && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {activeGame.options.map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={busy}
              onClick={() => onAction('answer', opt)}
              className="inline-flex items-center gap-1 rounded-xl border border-latte bg-white px-3 py-1.5 text-xs font-semibold text-espresso transition hover:border-burgundy hover:bg-mocha/40 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3 w-3 text-burgundy/70" />
              {opt}
            </button>
          ))}
        </div>
      )}

      {!isCompleted && !activeGame.revealed && (
        <form onSubmit={handleSubmitGuess} className="mt-2 flex items-center gap-2">
          <input
            type="text"
            value={quickGuess}
            onChange={(e) => setQuickGuess(e.target.value)}
            placeholder={
              language === 'te'
                ? 'జవాబు ఇక్కడ టైప్ చేయండి లేదా మైక్‌లో చెప్పండి…'
                : 'Type answer here, tap an option, or reply in chat/voice…'
            }
            className="min-w-0 flex-1 rounded-xl border border-latte/70 bg-white px-3 py-1.5 text-xs text-espresso focus:border-burgundy focus:outline-none"
          />
          <button
            type="submit"
            disabled={!quickGuess.trim() || busy}
            className="rounded-xl bg-burgundy px-3 py-1.5 text-xs font-semibold text-ivory hover:bg-taupe disabled:opacity-45"
          >
            Check
          </button>
        </form>
      )}
    </div>
  );
};
