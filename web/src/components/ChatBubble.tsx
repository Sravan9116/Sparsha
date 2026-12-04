import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { UI_STRINGS } from '../i18n/strings';
import type { ChatMessage, Language } from '../types/api';
import { GlowingOrb } from './GlowingOrb';
import { MiniGameCard } from './MiniGameCard';

interface ChatBubbleProps {
  message: ChatMessage;
  language: Language;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
  onAnotherGame?: () => void;
  showGames?: boolean;
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({
  message,
  language,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
  onAnotherGame,
  showGames = true,
}) => {
  const t = UI_STRINGS[language];
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="user-bubble max-w-[84%] rounded-3xl rounded-br-md px-4 py-3 text-sm leading-relaxed shadow-sm sm:max-w-[72%]">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5">
      <div className="mt-1">
        <GlowingOrb size="xs" />
      </div>
      <div className="max-w-[86%] space-y-2.5 sm:max-w-[78%]">
        <div className="glass-panel rounded-3xl rounded-tl-md px-4 py-3 text-sm leading-relaxed text-espresso">
          <p>{message.content}</p>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-espresso/60">
            <span className="font-medium">{t.modes[message.mode]}</span>
            <button
              type="button"
              onClick={() =>
                isSpeaking ? onStopSpeaking() : onSpeak(message.content)
              }
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold text-burgundy hover:bg-mocha/50"
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  {t.stopAudio}
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  {t.replayAudio}
                </>
              )}
            </button>
          </div>
        </div>

        {showGames && message.game && (
          <MiniGameCard
            game={message.game}
            language={language}
            onAnother={onAnotherGame}
          />
        )}
      </div>
    </div>
  );
};
