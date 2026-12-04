import React, { useState } from 'react';
import { ChevronDown, ShieldAlert, X } from 'lucide-react';
import { UI_STRINGS } from '../i18n/strings';
import type { Language, ModeType } from '../types/api';

interface ModePillProps {
  mode: ModeType;
  language: Language;
  humorEnabled: boolean;
  onSelectMode: (nextMode: Exclude<ModeType, 'SAFETY'>) => void;
}

const MODE_COLORS: Record<ModeType, string> = {
  LISTENING: 'bg-sage/35 text-espresso border-sage/70',
  COMFORT: 'bg-rose/30 text-espresso border-rose/60',
  PLAYFUL: 'bg-mocha/85 text-espresso border-latte',
  ENGAGEMENT: 'bg-mocha/85 text-espresso border-rose/70',
  GUIDANCE: 'bg-mocha/85 text-espresso border-burgundy/40',
  QUIET: 'bg-white/75 text-espresso border-latte',
  SAFETY: 'bg-burgundy text-ivory border-burgundy',
  NORMAL: 'bg-white/75 text-espresso border-latte',
};

const SWITCHABLE_MODES: Exclude<ModeType, 'SAFETY' | 'NORMAL' | 'COMFORT'>[] = [
  'LISTENING',
  'PLAYFUL',
  'ENGAGEMENT',
  'GUIDANCE',
  'QUIET',
];

export const ModePill: React.FC<ModePillProps> = ({
  mode,
  language,
  humorEnabled,
  onSelectMode,
}) => {
  const [open, setOpen] = useState(false);
  const t = UI_STRINGS[language];
  const isSafety = mode === 'SAFETY';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-sm backdrop-blur-md transition hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy ${MODE_COLORS[mode]}`}
      >
        {isSafety && <ShieldAlert className="h-3.5 w-3.5" />}
        <span>{t.modes[mode]}</span>
        {!isSafety && <ChevronDown className="h-3.5 w-3.5 opacity-75" />}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-espresso/35 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel w-full max-w-md rounded-3xl bg-ivory/95 p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold text-espresso">
                {t.switchModeTitle}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-espresso/70 hover:bg-mocha/60"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isSafety ? (
              <p className="rounded-2xl border border-burgundy/30 bg-rose/20 p-4 text-sm text-espresso">
                {t.safetyLockedNote}
              </p>
            ) : (
              <div className="space-y-2.5">
                {SWITCHABLE_MODES.filter(
                  (m) => (m !== 'PLAYFUL' && m !== 'ENGAGEMENT') || humorEnabled
                ).map((candidate) => {
                  const active = candidate === mode;
                  return (
                    <button
                      key={candidate}
                      type="button"
                      onClick={() => {
                        onSelectMode(candidate);
                        setOpen(false);
                      }}
                      className={`w-full rounded-2xl border p-3.5 text-left transition ${
                        active
                          ? 'border-burgundy bg-mocha/75'
                          : 'border-latte/60 bg-white/70 hover:bg-mocha/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-espresso">
                          {t.modes[candidate]}
                        </span>
                        {active && (
                          <span className="rounded-full bg-burgundy px-2.5 py-0.5 text-[11px] font-medium text-ivory">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-espresso/75">
                        {t.modeDescriptions[candidate]}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
