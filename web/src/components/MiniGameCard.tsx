import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lightbulb, RefreshCw, Sparkles } from 'lucide-react';
import { UI_STRINGS } from '../i18n/strings';
import type { GamePayload, Language } from '../types/api';

interface MiniGameCardProps {
  game: GamePayload;
  language: Language;
  onAnother?: () => void;
  onReturnToTopic?: () => void;
  loading?: boolean;
}

export const MiniGameCard: React.FC<MiniGameCardProps> = ({
  game,
  language,
  onAnother,
  onReturnToTopic,
  loading = false,
}) => {
  const t = UI_STRINGS[language];
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setSelectedOption(null);
    setShowHint(false);
    setRevealed(false);
  }, [game.id]);

  const c = game.content;

  return (
    <div className="glass-cream w-full rounded-3xl p-5 shadow-glass">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose/35 px-3 py-1 text-xs font-bold uppercase tracking-wide text-espresso">
          <Sparkles className="h-3.5 w-3.5 text-burgundy" />
          {game.game_type.replace(/_/g, ' ')}
        </span>
        {onAnother && (
          <button
            type="button"
            disabled={loading}
            onClick={onAnother}
            className="inline-flex items-center gap-1 rounded-full border border-latte bg-white/75 px-3 py-1 text-xs font-semibold text-espresso transition hover:bg-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t.anotherGame}
          </button>
        )}
      </div>

      {/* Would You Rather */}
      {game.game_type === 'would_you_rather' && (
        <div className="space-y-3">
          <h3 className="text-lg font-bold text-espresso">{c.prompt}</h3>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              { key: 'A', label: c.option_a },
              { key: 'B', label: c.option_b },
            ].map((choice) => {
              const active = selectedOption === choice.key;
              return (
                <button
                  key={choice.key}
                  type="button"
                  onClick={() => setSelectedOption(choice.key)}
                  className={`flex min-h-[68px] items-center gap-3 rounded-2xl border p-3.5 text-left text-sm font-semibold transition ${
                    active
                      ? 'border-burgundy bg-burgundy text-ivory shadow-md'
                      : 'border-latte bg-white/85 text-espresso hover:bg-white'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      active
                        ? 'bg-ivory text-burgundy'
                        : 'bg-rose/40 text-espresso'
                    }`}
                  >
                    {choice.key}
                  </span>
                  <span>{choice.label}</span>
                </button>
              );
            })}
          </div>
          {selectedOption && c.follow_up && (
            <p className="rounded-2xl bg-white/80 px-4 py-2.5 text-sm font-medium text-espresso">
              {c.follow_up}
            </p>
          )}
        </div>
      )}

      {/* Emoji Guess & Riddle */}
      {(game.game_type === 'emoji_guess' || game.game_type === 'riddle') && (
        <div className="space-y-3">
          {c.emojis && (
            <div className="rounded-2xl bg-white/80 py-4 text-center text-4xl tracking-widest">
              {c.emojis}
            </div>
          )}
          {c.question && (
            <h3 className="text-lg font-bold leading-snug text-espresso">
              {c.question}
            </h3>
          )}

          {c.hint && (
            <div>
              {!showHint ? (
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-burgundy hover:underline"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {t.revealHint}
                </button>
              ) : (
                <p className="rounded-xl bg-white/75 px-3 py-2 text-xs font-medium text-espresso/85">
                  💡 {c.hint}
                </p>
              )}
            </div>
          )}

          {Array.isArray(c.options) && c.options.length > 0 && (
            <div className="grid gap-2">
              {c.options.map((opt) => {
                const isChosen = selectedOption === opt;
                const isCorrect = (revealed || selectedOption !== null) && opt === c.answer;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSelectedOption(opt);
                      setRevealed(true);
                    }}
                    className={`flex min-h-[48px] items-center justify-between rounded-2xl border px-4 py-2.5 text-left text-sm font-semibold transition ${
                      isCorrect
                        ? 'border-sage bg-sage/45 text-espresso'
                        : isChosen
                          ? 'border-rose bg-rose/40 text-espresso'
                          : 'border-latte bg-white/85 text-espresso hover:bg-white'
                    }`}
                  >
                    <span>{opt}</span>
                    {isCorrect && <CheckCircle2 className="h-4 w-4 text-espresso" />}
                  </button>
                );
              })}
            </div>
          )}

          {!revealed && (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory hover:bg-taupe"
            >
              {t.revealAnswer}
            </button>
          )}

          {revealed && (
            <div className="rounded-2xl bg-white/85 p-3 text-sm text-espresso">
              <div className="font-bold">{c.answer}</div>
              {c.explanation && (
                <p className="mt-1 text-xs text-espresso/80">{c.explanation}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Joke */}
      {game.game_type === 'joke' && (
        <div className="space-y-3">
          <p className="text-base font-bold text-espresso">{c.setup}</p>
          {!revealed ? (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="rounded-2xl bg-burgundy px-4 py-2.5 text-sm font-semibold text-ivory transition hover:bg-taupe"
            >
              {t.revealPunchline}
            </button>
          ) : (
            <p className="rounded-2xl bg-white/85 px-4 py-3 text-base font-semibold text-burgundy">
              {c.punchline}
            </p>
          )}
        </div>
      )}

      {onReturnToTopic && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-latte/50 pt-3">
          <span className="text-xs text-espresso/80">{t.returnToTopicPrompt}</span>
          <button
            type="button"
            onClick={onReturnToTopic}
            className="rounded-full border border-burgundy/40 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-burgundy hover:bg-white"
          >
            {t.returnToChat}
          </button>
        </div>
      )}
    </div>
  );
};
