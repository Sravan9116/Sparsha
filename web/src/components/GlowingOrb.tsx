import React from 'react';
import { Loader2, Mic, Square, Volume2 } from 'lucide-react';

interface GlowingOrbProps {
  size?: 'xs' | 'md' | 'lg';
  isListening?: boolean;
  isSpeaking?: boolean;
  isProcessing?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

export const GlowingOrb: React.FC<GlowingOrbProps> = ({
  size = 'lg',
  isListening = false,
  isSpeaking = false,
  isProcessing = false,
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

  const dim = size === 'lg' ? 'h-32 w-32 sm:h-36 sm:w-36' : 'h-20 w-20';
  const animClass = isListening || isSpeaking ? 'animate-orb-listen' : 'animate-orb-idle';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={isListening}
      className={`group relative flex shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-burgundy/40 disabled:cursor-not-allowed disabled:opacity-60 ${dim}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 -z-10 rounded-full blur-xl transition-opacity duration-300 ${
          isListening
            ? 'bg-rose/75 opacity-95'
            : isSpeaking
              ? 'bg-sage/65 opacity-90'
              : 'bg-rose/40 opacity-65 group-hover:opacity-90'
        }`}
      />
      <span
        className={`iridescent-orb relative flex h-full w-full items-center justify-center rounded-full border border-white/85 transition-transform duration-200 group-active:scale-95 ${animClass}`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/80 text-burgundy shadow-sm">
          {isProcessing ? (
            <Loader2 className="h-6 w-6 animate-spin text-burgundy" />
          ) : isListening ? (
            <Square className="h-5 w-5 fill-burgundy text-burgundy" />
          ) : isSpeaking ? (
            <Volume2 className="h-6 w-6 text-burgundy" />
          ) : (
            <Mic className="h-6 w-6 text-burgundy" />
          )}
        </span>
      </span>
    </button>
  );
};
