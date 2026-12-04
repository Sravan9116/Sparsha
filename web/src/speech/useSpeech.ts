import { useCallback, useEffect, useRef, useState } from 'react';
import { sparshaApi } from '../api/client';
import type { Language, LanguageMode } from '../types/api';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

export interface UseSpeechOptions {
  language: Language;
  languageMode?: LanguageMode;
  voiceId: string;
  speechRate: number;
  accessToken: string | null;
  initialMuted?: boolean;
}

function detectGenderFromVoiceId(voiceId: string): 'female' | 'male' {
  const lower = voiceId.toLowerCase();
  if (
    lower.includes('prabhat') ||
    lower.includes('andrew') ||
    lower.includes('ryan') ||
    lower.includes('mohan') ||
    lower.includes('brian') ||
    lower.includes('christopher') ||
    lower.includes('guy') ||
    lower.includes('ash') ||
    lower.includes('male')
  ) {
    return 'male';
  }
  return 'female';
}

function splitSpeakableSegments(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  // Speak short replies in one single smooth neural pass without inter-chunk gaps
  if (trimmed.length <= 200) return [trimmed];

  const parts = trimmed
    .split(/(?<=[.!?।])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const grouped: string[] = [];
  let buf = '';
  for (const part of parts) {
    if (!buf) {
      buf = part;
    } else if (buf.length + part.length + 1 <= 200) {
      buf = `${buf} ${part}`;
    } else {
      grouped.push(buf);
      buf = part;
    }
  }
  if (buf) grouped.push(buf);
  return grouped;
}

function pickBrowserFallbackVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: Language,
  preferredGender: 'female' | 'male'
): SpeechSynthesisVoice | undefined {
  const langPrefix = targetLang === 'te' ? 'te' : 'en';
  const langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
  const pool = langVoices.length > 0 ? langVoices : voices;
  const femaleHint = /(female|neerja|shruti|aria|ava|sonia|jenny|zira|samantha|heera|kalpana|veena)/i;
  const maleHint = /(male|prabhat|mohan|andrew|ryan|david|mark|ravi|hemant)/i;
  const hint = preferredGender === 'male' ? maleHint : femaleHint;
  return pool.find((v) => hint.test(v.name)) || pool[0];
}

export function useSpeech(optionsOrLanguage: UseSpeechOptions | Language) {
  const opts: UseSpeechOptions =
    typeof optionsOrLanguage === 'string'
      ? {
          language: optionsOrLanguage,
          voiceId: 'en-IN-NeerjaExpressiveNeural',
          speechRate: 1.0,
          accessToken: null,
        }
      : optionsOrLanguage;

  const {
    language,
    languageMode = language,
    voiceId,
    speechRate,
    accessToken,
    initialMuted = false,
  } = opts;

  const [isListening, setIsListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [voiceMuted, setVoiceMuted] = useState(initialMuted);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const abortControllersRef = useRef<Set<AbortController>>(new Set());
  const playbackEpochRef = useRef<number>(0);

  // Streaming speech queue refs
  const streamQueueRef = useRef<{ text: string; lang: LanguageMode }[]>([]);
  const streamBufferRef = useRef<string>('');
  const streamMessageIdRef = useRef<string | null>(null);
  const streamActiveRef = useRef<boolean>(false);
  const streamPumpRunningRef = useRef<boolean>(false);

  const RecognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : undefined;

  const recognitionSupported = Boolean(RecognitionCtor);
  const synthesisSupported = true; // Backend neural TTS + Web Speech fallback

  const cleanupCurrentAudio = useCallback(() => {
    for (const ctrl of abortControllersRef.current) {
      ctrl.abort();
    }
    abortControllersRef.current.clear();

    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.onended = null;
        activeAudioRef.current.onerror = null;
        activeAudioRef.current.pause();
        activeAudioRef.current.src = '';
      } catch {
        // ignore audio reset issues
      }
      activeAudioRef.current = null;
    }

    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    playbackEpochRef.current += 1;
    streamActiveRef.current = false;
    streamQueueRef.current = [];
    streamBufferRef.current = '';
    streamMessageIdRef.current = null;
    streamPumpRunningRef.current = false;
    cleanupCurrentAudio();
    setSpeakingMessageId(null);
    setPreviewingVoiceId(null);
  }, [cleanupCurrentAudio]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, [stopSpeaking]);

  useEffect(() => {
    setVoiceMuted(initialMuted);
  }, [initialMuted]);

  const speakWithBrowserFallback = useCallback(
    (text: string, lang: Language, rate: number, vId: string, epoch: number): Promise<void> => {
      return new Promise((resolve) => {
        if (
          epoch !== playbackEpochRef.current ||
          typeof window === 'undefined' ||
          !('speechSynthesis' in window)
        ) {
          resolve();
          return;
        }
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const resolvedLang: Language = /[\u0C00-\u0C7F]/.test(text) ? 'te' : lang;
        utterance.lang = resolvedLang === 'te' ? 'te-IN' : 'en-IN';
        utterance.rate = Math.max(0.7, Math.min(1.4, rate));
        const voices = window.speechSynthesis.getVoices();
        const picked = pickBrowserFallbackVoice(
          voices,
          resolvedLang,
          detectGenderFromVoiceId(vId)
        );
        if (picked) utterance.voice = picked;
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        window.speechSynthesis.speak(utterance);
      });
    },
    []
  );

  const playAudioBlob = useCallback(
    (blobUrl: string, epoch: number): Promise<void> => {
      return new Promise((resolve, reject) => {
        if (epoch !== playbackEpochRef.current) {
          URL.revokeObjectURL(blobUrl);
          resolve();
          return;
        }
        if (activeBlobUrlRef.current) {
          URL.revokeObjectURL(activeBlobUrlRef.current);
        }
        activeBlobUrlRef.current = blobUrl;

        const audio = new Audio(blobUrl);
        activeAudioRef.current = audio;

        audio.onended = () => {
          if (activeBlobUrlRef.current === blobUrl) {
            URL.revokeObjectURL(blobUrl);
            activeBlobUrlRef.current = null;
          }
          if (activeAudioRef.current === audio) {
            activeAudioRef.current = null;
          }
          resolve();
        };

        audio.onerror = () => {
          if (activeBlobUrlRef.current === blobUrl) {
            URL.revokeObjectURL(blobUrl);
            activeBlobUrlRef.current = null;
          }
          if (activeAudioRef.current === audio) {
            activeAudioRef.current = null;
          }
          reject(new Error('Audio element playback failed.'));
        };

        void audio.play().catch((err) => {
          reject(err);
        });
      });
    },
    []
  );

  const synthesizeAndPlaySingleChunk = useCallback(
    async (
      chunkText: string,
      chunkLang: LanguageMode,
      activeVoiceId: string,
      activeRate: number,
      epoch: number
    ) => {
      if (epoch !== playbackEpochRef.current || !chunkText.trim()) return;
      const fallbackLang: Language =
        /[\u0C00-\u0C7F]/.test(chunkText) || chunkLang === 'te' ? 'te' : 'en';

      if (accessToken) {
        const controller = new AbortController();
        abortControllersRef.current.add(controller);
        try {
          const res = await sparshaApi.speakTts(
            accessToken,
            {
              text: chunkText,
              voice_id: activeVoiceId,
              language: chunkLang,
              speed: activeRate,
            },
            controller.signal
          );
          abortControllersRef.current.delete(controller);
          if (epoch !== playbackEpochRef.current) {
            URL.revokeObjectURL(res.blobUrl);
            return;
          }
          if (res.fallbackUsed && res.fallbackReason) {
            setTtsNotice(res.fallbackReason);
          } else {
            setTtsNotice(null);
          }
          await playAudioBlob(res.blobUrl, epoch);
          return;
        } catch (err) {
          abortControllersRef.current.delete(controller);
          if (err instanceof DOMException && err.name === 'AbortError') return;
          if (epoch !== playbackEpochRef.current) return;
          setTtsNotice('Neural voice service unavailable — using browser speech fallback.');
        }
      }

      await speakWithBrowserFallback(chunkText, fallbackLang, activeRate, activeVoiceId, epoch);
    },
    [accessToken, playAudioBlob, speakWithBrowserFallback]
  );

  const speakText = useCallback(
    (
      text: string,
      messageId?: string,
      langOverride?: LanguageMode,
      voiceOverride?: string,
      rateOverride?: number
    ) => {
      const cleaned = text.trim();
      if (voiceMuted || !cleaned) return;

      stopSpeaking();
      const epoch = playbackEpochRef.current;
      const targetMsgId = messageId || 'active-tts';
      setSpeakingMessageId(targetMsgId);

      const segments = splitSpeakableSegments(cleaned);
      const effectiveVoice = voiceOverride || voiceId;
      const effectiveRate = rateOverride ?? speechRate;
      const effectiveLang = langOverride || languageMode;

      void (async () => {
        for (const segment of segments) {
          if (epoch !== playbackEpochRef.current) break;
          await synthesizeAndPlaySingleChunk(
            segment,
            effectiveLang,
            effectiveVoice,
            effectiveRate,
            epoch
          );
        }
        if (epoch === playbackEpochRef.current) {
          setSpeakingMessageId(null);
        }
      })();
    },
    [
      languageMode,
      speechRate,
      stopSpeaking,
      synthesizeAndPlaySingleChunk,
      voiceId,
      voiceMuted,
    ]
  );

  const pumpStreamSpeech = useCallback(
    async (epoch: number, lang: LanguageMode) => {
      if (streamPumpRunningRef.current) return;
      streamPumpRunningRef.current = true;
      try {
        while (epoch === playbackEpochRef.current) {
          const next = streamQueueRef.current.shift();
          if (!next) {
            if (!streamActiveRef.current) break;
            await new Promise((r) => window.setTimeout(r, 40));
            continue;
          }
          await synthesizeAndPlaySingleChunk(
            next.text,
            next.lang || lang,
            voiceId,
            speechRate,
            epoch
          );
        }
      } finally {
        streamPumpRunningRef.current = false;
        if (epoch === playbackEpochRef.current && !streamActiveRef.current) {
          setSpeakingMessageId(null);
        }
      }
    },
    [speechRate, synthesizeAndPlaySingleChunk, voiceId]
  );

  const beginStreamSpeech = useCallback(
    (messageId: string, langOverride?: LanguageMode) => {
      if (voiceMuted) return;
      stopSpeaking();
      const epoch = playbackEpochRef.current;
      streamActiveRef.current = true;
      streamMessageIdRef.current = messageId;
      setSpeakingMessageId(messageId);
      void pumpStreamSpeech(epoch, langOverride || languageMode);
    },
    [languageMode, pumpStreamSpeech, stopSpeaking, voiceMuted]
  );

  const pushStreamDelta = useCallback(
    (delta: string, langOverride?: LanguageMode) => {
      if (voiceMuted || !streamActiveRef.current || !delta) return;
      streamBufferRef.current += delta;
      // Flush at natural sentence punctuation when enough text has buffered
      const boundary = streamBufferRef.current.search(/[.!?।\n](?:\s+|$)/);
      if (boundary !== -1) {
        const candidate = streamBufferRef.current.slice(0, boundary + 1).trim();
        const rest = streamBufferRef.current.slice(boundary + 1);
        if (candidate.length >= 12) {
          streamQueueRef.current.push({
            text: candidate,
            lang: langOverride || languageMode,
          });
          streamBufferRef.current = rest.trimStart();
        }
      }
    },
    [languageMode, voiceMuted]
  );

  const finishStreamSpeech = useCallback(
    (langOverride?: LanguageMode) => {
      if (!streamActiveRef.current) return;
      const tail = streamBufferRef.current.trim();
      streamBufferRef.current = '';
      if (tail && !voiceMuted) {
        streamQueueRef.current.push({
          text: tail,
          lang: langOverride || languageMode,
        });
      }
      streamActiveRef.current = false;
    },
    [languageMode, voiceMuted]
  );

  const previewVoice = useCallback(
    async (targetVoiceId: string, previewLang: Language, speedVal = speechRate) => {
      stopSpeaking();
      const epoch = playbackEpochRef.current;
      setPreviewingVoiceId(targetVoiceId);

      const controller = new AbortController();
      abortControllersRef.current.add(controller);

      try {
        const res = await sparshaApi.previewTtsVoice(
          { voice_id: targetVoiceId, language: previewLang, speed: speedVal },
          controller.signal
        );
        abortControllersRef.current.delete(controller);
        if (epoch !== playbackEpochRef.current) {
          URL.revokeObjectURL(res.blobUrl);
          return null;
        }
        await playAudioBlob(res.blobUrl, epoch);
        return res;
      } catch (err) {
        abortControllersRef.current.delete(controller);
        if (err instanceof DOMException && err.name === 'AbortError') return null;
        if (epoch === playbackEpochRef.current) {
          const sample =
            previewLang === 'te'
              ? 'నమస్కారం! నేను స్పర్శ.'
              : 'Hey! It is nice to hear from you.';
          await speakWithBrowserFallback(sample, previewLang, speedVal, targetVoiceId, epoch);
        }
        return null;
      } finally {
        if (epoch === playbackEpochRef.current) {
          setPreviewingVoiceId(null);
        }
      }
    },
    [playAudioBlob, speakWithBrowserFallback, speechRate, stopSpeaking]
  );

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (onTranscript: (text: string) => void) => {
      if (!RecognitionCtor) {
        setSpeechError(
          language === 'te'
            ? 'ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు — దయచేసి టైప్ చేయండి.'
            : 'Speech recognition is unavailable in this browser. Please type instead.'
        );
        return;
      }

      setSpeechError(null);
      stopSpeaking();

      try {
        const rec = new RecognitionCtor();
        rec.lang = language === 'te' ? 'te-IN' : 'en-IN';
        rec.interimResults = true;
        rec.continuous = false;

        rec.onresult = (event) => {
          const transcripts: string[] = [];
          for (let i = 0; i < event.results.length; i += 1) {
            transcripts.push(event.results[i][0].transcript);
          }
          const combined = transcripts.join(' ').trim();
          if (combined) {
            onTranscript(combined);
          }
        };

        rec.onerror = (event) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setSpeechError(
              language === 'te'
                ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. టెక్స్ట్ ద్వారా కొనసాగించండి.'
                : 'Microphone permission was blocked. Please type your message below.'
            );
          } else if (event.error !== 'aborted') {
            setSpeechError(
              language === 'te'
                ? 'వాయిస్ వినపడలేదు. మళ్ళీ ప్రయత్నించండి లేదా టైప్ చేయండి.'
                : 'Could not catch speech clearly. Please try again or edit text.'
            );
          }
          setIsListening(false);
        };

        rec.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = rec;
        setIsListening(true);
        rec.start();
      } catch {
        setIsListening(false);
        setSpeechError('Microphone could not start. Please type your message instead.');
      }
    },
    [RecognitionCtor, language, stopSpeaking]
  );

  return {
    isListening,
    speakingMessageId,
    previewingVoiceId,
    isSpeaking: speakingMessageId !== null || previewingVoiceId !== null,
    voiceMuted,
    setVoiceMuted,
    recognitionSupported,
    synthesisSupported,
    speechError,
    setSpeechError,
    ttsNotice,
    setTtsNotice,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
    previewVoice,
    beginStreamSpeech,
    pushStreamDelta,
    finishStreamSpeech,
  };
}
