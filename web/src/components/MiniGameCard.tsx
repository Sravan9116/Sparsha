import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Lightbulb, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { UI_STRINGS } from '../i18n/strings';
import type { GamePayload, Language } from '../types/api';

interface MiniGameCardProps {
  game: GamePayload;
  language: Language;
  onAnother?: () => void;
  onReturnToTopic?: () => void;
  onRoundScored?: (correct: boolean) => void;
  loading?: boolean;
}

export const MiniGameCard: React.FC<MiniGameCardProps> = ({
  game,
  language,
  onAnother,
  onReturnToTopic,
  onRoundScored,
  loading = false,
}) => {
  const t = UI_STRINGS[language];
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [textGuess, setTextGuess] = useState('');
  const [textFeedback, setTextFeedback] = useState<'correct' | 'close' | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [scoredThisCard, setScoredThisCard] = useState(false);

  // Memory challenge state
  const [memoryPhase, setMemoryPhase] = useState<'memorizing' | 'recall'>('memorizing');
  const [memorySecondsLeft, setMemorySecondsLeft] = useState<number>(5);

  // Quick quiz multi-step state
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizChoice, setQuizChoice] = useState<string | null>(null);

  const c = game.content;
  const quizQuestions = useMemo(() => (Array.isArray(c.questions) ? c.questions : []), [c.questions]);

  const resetLocalState = () => {
    setSelectedOption(null);
    setTextGuess('');
    setTextFeedback(null);
    setShowHint(false);
    setRevealed(false);
    setScoredThisCard(false);
    setMemoryPhase('memorizing');
    setMemorySecondsLeft(c.reveal_seconds || 5);
    setQuizIndex(0);
    setQuizScore(0);
    setQuizChoice(null);
  };

  useEffect(() => {
    resetLocalState();
  }, [game.id]);

  useEffect(() => {
    if (game.game_type !== 'memory_challenge' || memoryPhase !== 'memorizing') return;
    if (memorySecondsLeft <= 0) {
      setMemoryPhase('recall');
      return;
    }
    const timer = window.setTimeout(() => {
      setMemorySecondsLeft((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [game.game_type, memoryPhase, memorySecondsLeft]);

  const markScore = (correct: boolean) => {
    if (scoredThisCard) return;
    setScoredThisCard(true);
    onRoundScored?.(correct);
  };

  const handleOptionSelect = (opt: string) => {
    setSelectedOption(opt);
    setRevealed(true);
    if (c.answer) {
      markScore(opt === c.answer);
    } else if (Array.isArray(c.accepted_words)) {
      markScore(c.accepted_words.includes(opt.toLowerCase()));
    }
  };

  const handleCheckTypedGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = textGuess.trim().toLowerCase();
    if (!clean) return;
    const accepted = (c.accepted_words || []).map((w) => w.toLowerCase());
    const exactAns = (c.answer || '').trim().toLowerCase();
    const isHit =
      (accepted.length > 0 && accepted.some((w) => clean === w || clean.includes(w))) ||
      (Boolean(exactAns) && (exactAns.includes(clean) || clean.includes(exactAns)));
    setTextFeedback(isHit ? 'correct' : 'close');
    if (isHit) {
      setRevealed(true);
      markScore(true);
    }
  };

  const currentQuizItem = quizQuestions[quizIndex];
  const quizComplete = game.game_type === 'quick_quiz' && quizIndex >= quizQuestions.length && quizQuestions.length > 0;

  return (
    <div className="glass-cream w-full rounded-3xl p-5 shadow-glass">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose/35 px-3 py-1 text-xs font-bold uppercase tracking-wide text-espresso">
          <Sparkles className="h-3.5 w-3.5 text-burgundy" />
          {game.game_type.replace(/_/g, ' ')}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetLocalState}
            className="inline-flex items-center gap-1 rounded-full border border-latte bg-white/75 px-3 py-1 text-xs font-semibold text-espresso transition hover:bg-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {language === 'te' ? 'మళ్ళీ ఆడు' : 'Restart'}
          </button>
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
      </div>

      {/* 1. Would You Rather */}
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
                  onClick={() => {
                    setSelectedOption(choice.key);
                    markScore(true);
                  }}
                  className={`flex min-h-[68px] items-center gap-3 rounded-2xl border p-3.5 text-left text-sm font-semibold transition ${
                    active
                      ? 'border-burgundy bg-burgundy text-ivory shadow-md'
                      : 'border-latte bg-white/85 text-espresso hover:bg-white'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      active ? 'bg-ivory text-burgundy' : 'bg-rose/40 text-espresso'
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

      {/* 2. Riddles, Emoji Guess, Word Games, Word Chain, Guess the Word & Trivia */}
      {(game.game_type === 'riddle' ||
        game.game_type === 'emoji_guess' ||
        game.game_type === 'word_game' ||
        game.game_type === 'word_chain' ||
        game.game_type === 'guess_the_word' ||
        game.game_type === 'trivia') && (
        <div className="space-y-3">
          {c.title && (
            <div className="text-xs font-bold uppercase tracking-wide text-burgundy">
              {c.title}
            </div>
          )}
          {c.emojis && (
            <div className="rounded-2xl bg-white/80 py-4 text-center text-4xl tracking-widest">
              {c.emojis}
            </div>
          )}
          {c.seed_word && (
            <div className="inline-flex rounded-2xl border border-burgundy/25 bg-mocha/60 px-4 py-1.5 text-sm font-bold tracking-widest text-burgundy">
              {c.seed_word}
            </div>
          )}
          <h3 className="text-lg font-bold leading-snug text-espresso">
            {c.question || c.prompt}
          </h3>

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
                  {c.hint}
                </p>
              )}
            </div>
          )}

          {/* Typed input for Riddles, Word Games, Word Chain & Guess the Word */}
          {(game.game_type === 'riddle' ||
            game.game_type === 'word_game' ||
            game.game_type === 'word_chain' ||
            game.game_type === 'guess_the_word') &&
            !revealed && (
            <form onSubmit={handleCheckTypedGuess} className="flex gap-2">
              <input
                type="text"
                value={textGuess}
                onChange={(e) => {
                  setTextGuess(e.target.value);
                  setTextFeedback(null);
                }}
                placeholder={
                  language === 'te' ? 'మీ సమాధానం టైప్ చేయండి…' : 'Type your answer or word…'
                }
                className="flex-1 rounded-xl border border-latte bg-white/90 px-3 py-2 text-sm text-espresso focus:border-burgundy focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-burgundy px-3.5 py-2 text-xs font-semibold text-ivory hover:bg-taupe"
              >
                {language === 'te' ? 'చూడు' : 'Check'}
              </button>
            </form>
          )}

          {textFeedback === 'close' && !revealed && (
            <p className="text-xs font-medium text-burgundy">
              {language === 'te'
                ? 'దగ్గరలోనే ఉన్నారు! హింట్ చూడండి లేదా కింద ఎంచుకోండి.'
                : 'Nice try! Feel free to pick an option below or reveal a hint.'}
            </p>
          )}

          {Array.isArray(c.options) && c.options.length > 0 && (
            <div className="grid gap-2">
              {c.options.map((opt) => {
                const isChosen = selectedOption === opt;
                const isAccepted =
                  c.answer === opt ||
                  (Array.isArray(c.accepted_words) &&
                    c.accepted_words.includes(opt.toLowerCase()));
                const isCorrect = (revealed || selectedOption !== null) && isAccepted;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleOptionSelect(opt)}
                    className={`flex min-h-[46px] items-center justify-between rounded-2xl border px-4 py-2 text-left text-sm font-semibold transition ${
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
              {c.answer && <div className="font-bold">{c.answer}</div>}
              {c.explanation && (
                <p className="mt-1 text-xs text-espresso/80">{c.explanation}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. Memory Challenge */}
      {game.game_type === 'memory_challenge' && (
        <div className="space-y-3">
          {c.title && (
            <div className="text-xs font-bold uppercase tracking-wide text-burgundy">
              {c.title}
            </div>
          )}

          {memoryPhase === 'memorizing' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-espresso">{c.prompt}</p>
                <span className="inline-flex items-center gap-1 rounded-full bg-mocha px-3 py-1 text-xs font-bold text-burgundy">
                  <Eye className="h-3.5 w-3.5" />
                  {memorySecondsLeft}s
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {(c.items || []).map((item, idx) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-latte bg-white/90 px-4 py-3 text-sm font-bold text-espresso"
                  >
                    {idx + 1}. {item}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setMemoryPhase('recall')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory hover:bg-taupe"
              >
                <EyeOff className="h-3.5 w-3.5" />
                {language === 'te' ? 'దాచి సమాధానం చెప్పు' : 'Ready — Hide & Recall'}
              </button>
            </>
          ) : (
            <>
              <h3 className="text-lg font-bold text-espresso">{c.question}</h3>
              <div className="grid gap-2">
                {(c.options || []).map((opt) => {
                  const isChosen = selectedOption === opt;
                  const isCorrect = (revealed || selectedOption !== null) && opt === c.answer;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleOptionSelect(opt)}
                      className={`flex min-h-[46px] items-center justify-between rounded-2xl border px-4 py-2 text-left text-sm font-semibold transition ${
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
              {revealed && c.explanation && (
                <p className="rounded-2xl bg-white/85 p-3 text-xs text-espresso/85">
                  {c.explanation}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* 4. Quick Quiz (Multi-question with Score) */}
      {game.game_type === 'quick_quiz' && (
        <div className="space-y-3">
          {c.title && (
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-burgundy">
              <span>{c.title}</span>
              <span>
                Score: {quizScore} / {quizQuestions.length}
              </span>
            </div>
          )}

          {!quizComplete && currentQuizItem ? (
            <>
              <p className="text-xs font-semibold text-espresso/70">
                Question {quizIndex + 1} of {quizQuestions.length}
              </p>
              <h3 className="text-base font-bold text-espresso">{currentQuizItem.q}</h3>
              <div className="grid gap-2">
                {currentQuizItem.options.map((opt) => {
                  const chosen = quizChoice === opt;
                  const isRight = quizChoice !== null && opt === currentQuizItem.answer;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={quizChoice !== null}
                      onClick={() => {
                        setQuizChoice(opt);
                        if (opt === currentQuizItem.answer) {
                          setQuizScore((s) => s + 1);
                        }
                      }}
                      className={`flex min-h-[46px] items-center justify-between rounded-2xl border px-4 py-2 text-left text-sm font-semibold transition ${
                        isRight
                          ? 'border-sage bg-sage/45 text-espresso'
                          : chosen
                            ? 'border-rose bg-rose/40 text-espresso'
                            : 'border-latte bg-white/85 text-espresso hover:bg-white'
                      }`}
                    >
                      <span>{opt}</span>
                      {isRight && <CheckCircle2 className="h-4 w-4 text-espresso" />}
                    </button>
                  );
                })}
              </div>
              {quizChoice !== null && (
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = quizIndex + 1;
                    setQuizIndex(nextIdx);
                    setQuizChoice(null);
                    if (nextIdx >= quizQuestions.length) {
                      markScore(quizScore >= Math.ceil(quizQuestions.length / 2));
                    }
                  }}
                  className="rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory hover:bg-taupe"
                >
                  {quizIndex + 1 >= quizQuestions.length ? 'See Score' : 'Next Question'}
                </button>
              )}
            </>
          ) : (
            <div className="rounded-2xl bg-white/90 p-4 text-center">
              <p className="text-base font-bold text-espresso">
                Quiz Complete — {quizScore} / {quizQuestions.length}
              </p>
              <p className="mt-1 text-xs text-espresso/75">
                Nice quick mental reset! Want another challenge or back to chatting?
              </p>
            </div>
          )}
        </div>
      )}

      {/* 5. Joke */}
      {game.game_type === 'joke' && (
        <div className="space-y-3">
          <p className="text-base font-bold text-espresso">{c.setup}</p>
          {!revealed ? (
            <button
              type="button"
              onClick={() => {
                setRevealed(true);
                markScore(true);
              }}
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
