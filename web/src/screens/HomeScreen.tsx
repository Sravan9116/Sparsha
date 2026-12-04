import React from 'react';
import { Keyboard, Settings, Sparkles } from 'lucide-react';
import { GlowingOrb } from '../components/GlowingOrb';
import { UI_STRINGS } from '../i18n/strings';
import type { Language, ModeType } from '../types/api';

interface HomeScreenProps {
  language: Language;
  humorEnabled: boolean;
  isListening: boolean;
  recognitionSupported: boolean;
  speechError: string | null;
  onToggleLanguage: (lang: Language) => void;
  onOrbTap: () => void;
  onTypeInstead: () => void;
  onQuickChip: (prompt: string, mode?: ModeType) => void;
  onOpenSettings: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  language,
  humorEnabled,
  isListening,
  recognitionSupported,
  speechError,
  onToggleLanguage,
  onOrbTap,
  onTypeInstead,
  onQuickChip,
  onOpenSettings,
}) => {
  const t = UI_STRINGS[language];

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-between px-5 py-6">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-lg font-bold tracking-tight text-espresso">
            <Sparkles className="h-4 w-4 text-burgundy" />
            {t.brand}
          </span>
          <p className="text-[11px] font-medium text-espresso/65">{t.aiNotice}</p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Language switch"
            className="glass-panel inline-flex rounded-full p-1"
          >
            {(['en', 'te'] as Language[]).map((lang) => {
              const active = language === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onToggleLanguage(lang)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-burgundy text-ivory shadow-sm'
                      : 'text-espresso/75 hover:text-espresso'
                  }`}
                >
                  {lang === 'en' ? 'English' : 'తెలుగు'}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settingsTitle}
            className="glass-panel flex h-9 w-9 items-center justify-center rounded-full text-espresso transition hover:bg-white"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Center Hero */}
      <main className="my-auto flex flex-col items-center py-8 text-center">
        <h1 className="max-w-md text-2xl font-bold leading-tight text-espresso sm:text-3xl">
          {t.greetingTitle}
        </h1>
        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-espresso/75 sm:text-base">
          {t.greetingSubtitle}
        </p>

        <div className="my-9 flex flex-col items-center">
          <GlowingOrb
            size="lg"
            isListening={isListening}
            onClick={onOrbTap}
            ariaLabel={t.tapOrbSpeak}
          />
          <p className="mt-5 text-sm font-semibold text-burgundy">
            {isListening ? t.listeningHint : t.tapOrbSpeak}
          </p>

          {!recognitionSupported && (
            <p className="mt-2 max-w-sm rounded-2xl bg-mocha/70 px-3.5 py-2 text-xs text-espresso/80">
              {t.speechUnsupported}
            </p>
          )}

          {speechError && (
            <p className="mt-2 max-w-sm rounded-2xl border border-rose bg-white/85 px-3.5 py-2 text-xs font-medium text-burgundy">
              {speechError}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onTypeInstead}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-latte bg-white/80 px-5 py-2.5 text-sm font-semibold text-espresso shadow-sm transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
        >
          <Keyboard className="h-4 w-4 text-burgundy" />
          {t.typeInstead}
        </button>

        {/* Minimal optional conversation starters */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          {t.chips
            .filter((chip) => chip.preferredMode !== 'PLAYFUL' || humorEnabled)
            .map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => onQuickChip(chip.prompt, chip.preferredMode)}
                className="glass-panel min-h-[40px] rounded-full px-4 py-2 text-xs font-semibold text-espresso transition hover:bg-mocha/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
              >
                {chip.label}
              </button>
            ))}
        </div>
      </main>

      <footer className="text-center text-[11px] text-espresso/60">
        {t.tagline}
      </footer>
    </div>
  );
};
