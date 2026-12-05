import React, { useState } from 'react';
import { MessageSquareText, Sparkles, Trophy } from 'lucide-react';
import { MiniGameCard } from '../components/MiniGameCard';
import { UI_STRINGS } from '../i18n/strings';
import type { GamePayload, GameType, Language } from '../types/api';

interface PlayfulScreenProps {
  language: Language;
  humorEnabled: boolean;
  gamesEnabled: boolean;
  safetyLocked: boolean;
  currentGame: GamePayload | null;
  loading: boolean;
  onFetchGame: (type?: GameType) => void;
  onBackToChat: () => void;
  onOpenSettings: () => void;
}

const GAME_TABS: { type?: GameType; labelEn: string; labelTe: string }[] = [
  { labelEn: 'Surprise me', labelTe: 'ఏదైనా' },
  { type: 'riddle', labelEn: 'Riddles', labelTe: 'పొడుపుకథలు' },
  { type: 'would_you_rather', labelEn: 'Would You Rather', labelTe: 'ఏది ఎంచుకుంటారు' },
  { type: 'word_game', labelEn: 'Word Association', labelTe: 'పదాల ఆట' },
  { type: 'word_chain', labelEn: 'Word Chain', labelTe: 'పదాల గొలుసు' },
  { type: 'guess_the_word', labelEn: 'Guess the Word', labelTe: 'పదాన్ని ఊహించండి' },
  { type: 'memory_challenge', labelEn: 'Memory Challenge', labelTe: 'జ్ఞాపకశక్తి ఆట' },
  { type: 'trivia', labelEn: 'Trivia', labelTe: 'ట్రివియా' },
  { type: 'quick_quiz', labelEn: 'Quick Quiz', labelTe: 'చిన్న క్విజ్' },
  { type: 'emoji_guess', labelEn: 'Emoji Guess', labelTe: 'ఎమోజీ గెస్' },
  { type: 'joke', labelEn: 'Light Jokes', labelTe: 'జోక్స్' },
];

export const PlayfulScreen: React.FC<PlayfulScreenProps> = ({
  language,
  humorEnabled,
  gamesEnabled,
  safetyLocked,
  currentGame,
  loading,
  onFetchGame,
  onBackToChat,
  onOpenSettings,
}) => {
  const t = UI_STRINGS[language];
  const [selectedType, setSelectedType] = useState<GameType | undefined>(undefined);
  const [score, setScore] = useState(0);
  const [playedCount, setPlayedCount] = useState(0);

  if (safetyLocked) {
    return (
      <div className="surface-card rounded-2xl p-6 text-center">
        <h2 className="text-base font-bold text-espresso">{t.safetyTitle}</h2>
        <p className="mt-2 text-xs text-taupe">{t.safetyLockedNote}</p>
        <button
          type="button"
          onClick={onBackToChat}
          className="mt-4 rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory hover:bg-taupe"
        >
          {t.returnToChat}
        </button>
      </div>
    );
  }

  if (!gamesEnabled || !humorEnabled) {
    return (
      <div className="surface-card rounded-2xl p-6 text-center">
        <h2 className="text-base font-bold text-espresso">
          Games & Light Humour Are Paused
        </h2>
        <p className="mt-2 text-xs text-taupe">
          You disabled light jokes or interactive mini-games in Settings. Re-enable them anytime when you feel like taking a mental break.
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory hover:bg-taupe"
          >
            Open Settings
          </button>
          <button
            type="button"
            onClick={onBackToChat}
            className="rounded-xl border border-latte bg-white px-4 py-2 text-xs font-semibold text-espresso"
          >
            {t.returnToChat}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Category Filter Toolbar + Score Pill */}
      <section className="surface-card flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex flex-wrap gap-2">
          {GAME_TABS.map((tab) => {
            const active = selectedType === tab.type;
            return (
              <button
                key={tab.labelEn}
                type="button"
                onClick={() => {
                  setSelectedType(tab.type);
                  onFetchGame(tab.type);
                }}
                className={`min-h-[36px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-burgundy bg-burgundy text-ivory shadow-sm'
                    : 'border-latte/60 bg-ivory text-espresso hover:bg-mocha/40'
                }`}
              >
                {language === 'te' ? tab.labelTe : tab.labelEn}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-mocha/75 px-3.5 py-2 text-xs font-bold text-burgundy">
            <Trophy className="h-3.5 w-3.5" />
            Score: {score} / {playedCount}
          </span>
        </div>
      </section>

      {/* Main 2-Column Interactive Stage */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          {currentGame ? (
            <MiniGameCard
              game={currentGame}
              language={language}
              loading={loading}
              onRoundScored={(correct) => {
                setPlayedCount((n) => n + 1);
                if (correct) setScore((s) => s + 1);
              }}
              onAnother={() => onFetchGame(selectedType)}
              onReturnToTopic={onBackToChat}
            />
          ) : (
            <div className="surface-card rounded-2xl p-8 text-center text-sm text-taupe">
              {language === 'te' ? 'సరదా ఆట లోడ్ అవుతోంది…' : 'Loading a light mind breather…'}
            </div>
          )}
        </div>

        <aside className="xl:col-span-4">
          <section className="surface-cream space-y-4 rounded-2xl p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-burgundy" />
              <h2 className="text-sm font-bold text-espresso">How Games Fit In</h2>
            </div>
            <p className="text-xs leading-relaxed text-espresso/80">
              These 6 quick brain breathers are curated in English and Telugu to gently shift focus when you want a distraction—zero timers pushing you and zero unsolicited popups inside serious chats.
            </p>
            <ul className="space-y-1.5 text-xs text-espresso/85">
              <li>• Riddles & Word Games accept typed guesses or quick choices.</li>
              <li>• Memory Challenge reveals calm items before testing recall.</li>
              <li>• Trivia & Quick Quiz track your live session score above.</li>
            </ul>
            <button
              type="button"
              onClick={onBackToChat}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-burgundy/40 bg-white px-4 py-2.5 text-xs font-semibold text-burgundy hover:bg-mocha/40"
            >
              <MessageSquareText className="h-4 w-4" />
              {t.returnToChat}
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
};
