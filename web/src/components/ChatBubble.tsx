import React from 'react';
import { Clock, ListChecks, Volume2, VolumeX } from 'lucide-react';
import { UI_STRINGS } from '../i18n/strings';
import type { ChatMessage, Language } from '../types/api';
import { GlowingOrb } from './GlowingOrb';
import { MiniGameCard } from './MiniGameCard';

interface ChatBubbleProps {
  message: ChatMessage;
  language: Language;
  speakingMessageId: string | null;
  synthesisSupported: boolean;
  onSpeak: (text: string, messageId: string) => void;
  onStopSpeaking: () => void;
  onAnotherGame?: () => void;
  onOpenSuggestedTask?: (taskId: string) => void;
  showGames?: boolean;
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({
  message,
  language,
  speakingMessageId,
  synthesisSupported,
  onSpeak,
  onStopSpeaking,
  onAnotherGame,
  onOpenSuggestedTask,
  showGames = true,
}) => {
  const t = UI_STRINGS[language];
  const isUser = message.role === 'user';
  const isThisSpeaking = speakingMessageId === message.id;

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
          <p className="whitespace-pre-line">{message.content}</p>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-espresso/60">
            <span className="font-medium">{t.modes[message.mode]}</span>
            {synthesisSupported && (
              <button
                type="button"
                onClick={() =>
                  isThisSpeaking ? onStopSpeaking() : onSpeak(message.content, message.id)
                }
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold text-burgundy hover:bg-mocha/50"
              >
                {isThisSpeaking ? (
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
            )}
          </div>
        </div>

        {showGames && message.game && (
          <MiniGameCard
            game={message.game}
            language={language}
            onAnother={onAnotherGame}
          />
        )}

        {showGames && message.suggested_task && onOpenSuggestedTask && (
          <div className="glass-cream flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-espresso">
            <div className="flex-1">
              <div className="flex items-center gap-1.5 font-bold text-burgundy">
                <ListChecks className="h-3.5 w-3.5" />
                <span>{message.suggested_task.title}</span>
              </div>
              <p className="mt-0.5 text-espresso/75">
                {message.suggested_task.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSuggestedTask(message.suggested_task!.id)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-burgundy px-3 py-1.5 text-[11px] font-semibold text-ivory hover:bg-taupe"
            >
              <Clock className="h-3 w-3" />
              {language === 'te' ? 'ప్రారంభించు' : 'Open Activity'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
