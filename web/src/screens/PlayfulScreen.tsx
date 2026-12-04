import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { MiniGameCard } from '../components/MiniGameCard';
import { UI_STRINGS } from '../i18n/strings';
import type { GamePayload, GameType, Language } from '../types/api';

interface PlayfulScreenProps {
  language: Language;
  currentGame: GamePayload | null;
  loading: boolean;
  onFetchGame: (type?: GameType) => void;
  onBackToChat: () => void;
}

const GAME_TABS: { type?: GameType; labelEn: string; labelTe: string }[] = [
  { labelEn: 'Surprise me', labelTe: 'ఏదైనా' },
  { type: 'would_you_rather', labelEn: 'Would You Rather', labelTe: 'ఏది ఎంచుకుంటారు' },
  { type: 'emoji_guess', labelEn: 'Emoji Guess', labelTe: 'ఎమోజీ గెస్' },
  { type: 'riddle', labelEn: 'Quick Riddle', labelTe: 'పొడుపుకథ' },
  { type: 'joke', labelEn: 'Quick Joke', labelTe: 'జోక్' },
];

export const PlayfulScreen: React.FC<PlayfulScreenProps> = ({
  language,
  currentGame,
  loading,
  onFetchGame,
  onBackToChat,
}) => {
  const t = UI_STRINGS[language];
  const [selectedType, setSelectedType] = useState<GameType | undefined>(undefined);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-5">
      <header className="glass-panel flex items-center justify-between rounded-3xl px-4 py-3">
        <button
          type="button"
          onClick={onBackToChat}
          className="inline-flex items-center gap-2 text-sm font-semibold text-espresso hover:text-burgundy"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.returnToChat}
        </button>
        <h1 className="text-sm font-bold text-espresso">{t.gamesTitle}</h1>
      </header>

      {/* Category Filter Pills */}
      <div className="mt-4 flex flex-wrap gap-2">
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
              className={`min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-burgundy bg-burgundy text-ivory'
                  : 'border-latte bg-white/75 text-espresso hover:bg-white'
              }`}
            >
              {language === 'te' ? tab.labelTe : tab.labelEn}
            </button>
          );
        })}
      </div>

      <main className="my-6 flex flex-1 flex-col items-center justify-center">
        {currentGame ? (
          <MiniGameCard
            game={currentGame}
            language={language}
            loading={loading}
            onAnother={() => onFetchGame(selectedType)}
            onReturnToTopic={onBackToChat}
          />
        ) : (
          <div className="glass-panel rounded-3xl p-8 text-center text-sm text-espresso/75">
            Loading a light puzzle…
          </div>
        )}
      </main>
    </div>
  );
};
