import React from 'react';
import { Mic, Square } from 'lucide-react';

interface GlowingOrbProps {
  size?: 'xs' | 'md' | 'lg';
  isListening?: boolean;
  isSpeaking?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

export const GlowingOrb: React.FC<GlowingOrbProps> = ({
  size = 'lg',
  isListening = false,
  isSpeaking = false,
  disabled = false,
  onClick,
  ariaLabel = 'Voice orb',
}) => {
  if (size === 'xs') {
    return (
      <span
        aria-hidden="true"
        className="iridescent-orb inline-block h-7 w-7 shrink-0 rounded-full border border-white/70"
      />
    );
  }

  const dim = size === 'lg' ? 'h-44 w-44 sm:h-52 sm:w-52' : 'h-24 w-24';
  const animClass = isListening || isSpeaking ? 'animate-orb-listen' : 'animate-orb-idle';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={isListening}
      className={`group relative flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-burgundy/40 disabled:cursor-not-allowed disabled:opacity-60 ${dim}`}
    >
      {/* Ambient soft halo */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 -z-10 rounded-full blur-2xl transition-opacity duration-300 ${
          isListening
            ? 'bg-rose/70 opacity-95'
            : 'bg-rose/45 opacity-75 group-hover:opacity-95'
        }`}
      />
      {/* Glass orb sphere */}
      <span
        className={`iridescent-orb relative flex h-full w-full items-center justify-center rounded-full border border-white/80 transition-transform duration-200 group-active:scale-95 ${animClass}`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/55 text-burgundy shadow-sm backdrop-blur-md">
          {isListening ? (
            <Square className="h-6 w-6 fill-burgundy text-burgundy" />
          ) : (
            <Mic className="h-7 w-7 text-burgundy" />
          )}
        </span>
      </span>
    </button>
  );
};
