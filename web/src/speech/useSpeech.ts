import { useCallback, useEffect, useRef, useState } from 'react';
import { sparshaApi } from '../api/client';
import type { Language, LanguageMode } from '../types/api';

export type VoiceState =
  | 'IDLE'
  | 'REQUESTING_PERMISSION'
  | 'LISTENING'
  | 'PROCESSING_SPEECH'
  | 'TRANSCRIBING'
  | 'SENDING_TO_BACKEND'
  | 'RECEIVING_RESPONSE'
  | 'SPEAKING';

export const VOICE_PAUSE_OPTIONS = [
  { ms: 2000, label: '2s pause' },
  { ms: 3000, label: '3s pause' },
  { ms: 4500, label: '4.5s pause' },
  { ms: 0, label: 'Manual' },
] as const;

export function describeVoiceState(state: VoiceState, language: Language): string {
  if (language === 'te') {
    switch (state) {
      case 'REQUESTING_PERMISSION':
        return 'మైక్ అనుమతి…';
      case 'LISTENING':
        return 'వింటున్నాను…';
      case 'TRANSCRIBING':
        return 'మాటలు రాస్తున్నాను…';
      case 'PROCESSING_SPEECH':
        return 'స్పీచ్ ప్రాసెస్…';
      case 'SENDING_TO_BACKEND':
        return 'పంపుతున్నాను…';
      case 'RECEIVING_RESPONSE':
        return 'సమాధానం వస్తోంది…';
      case 'SPEAKING':
        return 'మాట్లాడుతున్నాను…';
      default:
        return 'సిద్ధంగా ఉంది';
    }
  }
  switch (state) {
    case 'REQUESTING_PERMISSION':
      return 'Mic permission…';
    case 'LISTENING':
      return 'Listening';
    case 'TRANSCRIBING':
      return 'Transcribing…';
    case 'PROCESSING_SPEECH':
      return 'Finalizing speech…';
    case 'SENDING_TO_BACKEND':
      return 'Sending…';
    case 'RECEIVING_RESPONSE':
      return 'Receiving reply…';
    case 'SPEAKING':
      return 'Speaking';
    default:
      return 'Idle — ready';
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives?: number;
  onstart?: (() => void) | null;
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
  silenceTimeoutMs?: number;
  continuousMode?: boolean;
  onTranscriptChange?: (text: string) => void;
  onSilenceAutoSend?: (finalText: string) => void;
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

function mergeTranscriptParts(base: string, addition: string): string {
  const cleanBase = base.trim();
  const cleanAdd = addition.trim();
  if (!cleanBase) return cleanAdd;
  if (!cleanAdd) return cleanBase;
  if (cleanAdd.length >= 4 && cleanBase.toLowerCase().endsWith(cleanAdd.toLowerCase())) {
    return cleanBase;
  }
  return `${cleanBase} ${cleanAdd}`.replace(/\s+/g, ' ').trim();
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed reading recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export function useSpeech(options: UseSpeechOptions) {
  const {
    language,
    languageMode = language,
    voiceId,
    speechRate,
    accessToken,
    initialMuted = false,
    silenceTimeoutMs = 3000,
    continuousMode = true,
    onTranscriptChange,
    onSilenceAutoSend,
  } = options;

  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE');
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [voiceMuted, setVoiceMuted] = useState(initialMuted);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [usingRecorderFallback, setUsingRecorderFallback] = useState<boolean>(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderStreamRef = useRef<MediaStream | null>(null);
  const recorderChunksRef = useRef<Blob[]>([]);
  const recorderIntervalRef = useRef<number | null>(null);
  const recorderAudioCtxRef = useRef<AudioContext | null>(null);
  const recorderAutoSendRef = useRef<boolean>(false);
  const useRecorderFallbackRef = useRef<boolean>(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const abortControllersRef = useRef<Set<AbortController>>(new Set());
  const playbackEpochRef = useRef<number>(0);

  // Voice intent, pause accumulation & loop-guard refs
  const userIntentListeningRef = useRef<boolean>(false);
  const resumeAfterTtsRef = useRef<boolean>(false);
  const stopRequestedRef = useRef<boolean>(false);
  const recognitionActiveRef = useRef<boolean>(false);
  const committedTextRef = useRef<string>('');
  const sessionFinalTextRef = useRef<string>('');
  const interimTextRef = useRef<string>('');
  const lastRecStartAtRef = useRef<number>(0);
  const quickRestartFailuresRef = useRef<number>(0);
  const restartTimerRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<number | null>(null);

  // Callback refs so long-lived recognition listeners always see latest props
  const onTranscriptChangeRef = useRef(onTranscriptChange);
  const onSilenceAutoSendRef = useRef(onSilenceAutoSend);
  const continuousModeRef = useRef(continuousMode);
  const silenceTimeoutMsRef = useRef(silenceTimeoutMs);
  const languageRef = useRef(language);
  const languageModeRef = useRef<LanguageMode>(languageMode);
  const accessTokenRef = useRef<string | null>(accessToken);
  const voiceStateRef = useRef<VoiceState>(voiceState);

  useEffect(() => {
    onTranscriptChangeRef.current = onTranscriptChange;
  }, [onTranscriptChange]);

  useEffect(() => {
    onSilenceAutoSendRef.current = onSilenceAutoSend;
  }, [onSilenceAutoSend]);

  useEffect(() => {
    continuousModeRef.current = continuousMode;
  }, [continuousMode]);

  useEffect(() => {
    silenceTimeoutMsRef.current = silenceTimeoutMs;
  }, [silenceTimeoutMs]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    languageModeRef.current = languageMode;
  }, [languageMode]);

  useEffect(() => {
    accessTokenRef.current = accessToken;
  }, [accessToken]);

  useEffect(() => {
    voiceStateRef.current = voiceState;
  }, [voiceState]);

  // Streaming TTS queue refs
  const streamQueueRef = useRef<{ text: string; lang: LanguageMode }[]>([]);
  const streamBufferRef = useRef<string>('');
  const streamMessageIdRef = useRef<string | null>(null);
  const streamActiveRef = useRef<boolean>(false);
  const streamPumpRunningRef = useRef<boolean>(false);

  const RecognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : undefined;

  const isAndroidWebView =
    typeof navigator !== 'undefined' &&
    /Android/i.test(navigator.userAgent) &&
    /; wv\)/i.test(navigator.userAgent);

  const recorderFallbackAvailable =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const recognitionSupported = Boolean(RecognitionCtor) || recorderFallbackAvailable;
  const continuousSupported = Boolean(RecognitionCtor) && !isAndroidWebView && !usingRecorderFallback;
  const synthesisSupported = true;

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopRecorderStream = useCallback(() => {
    if (recorderIntervalRef.current !== null) {
      window.clearInterval(recorderIntervalRef.current);
      recorderIntervalRef.current = null;
    }
    if (recorderAudioCtxRef.current) {
      void recorderAudioCtxRef.current.close().catch(() => {});
      recorderAudioCtxRef.current = null;
    }
    if (recorderStreamRef.current) {
      recorderStreamRef.current.getTracks().forEach((t) => t.stop());
      recorderStreamRef.current = null;
    }
  }, []);

  const stopRecognitionInstance = useCallback(() => {
    recognitionActiveRef.current = false;
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort();
      } catch {
        // ignore cleanup error
      }
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      } catch {
        // ignore recorder cleanup error
      }
    }
    recorderRef.current = null;
    recorderChunksRef.current = [];
    stopRecorderStream();
  }, [stopRecorderStream]);

  const commitSessionIntoAccumulated = useCallback(() => {
    if (sessionFinalTextRef.current.trim()) {
      committedTextRef.current = mergeTranscriptParts(
        committedTextRef.current,
        sessionFinalTextRef.current
      );
      sessionFinalTextRef.current = '';
    }
  }, []);

  const resetTranscriptBuffers = useCallback(() => {
    committedTextRef.current = '';
    sessionFinalTextRef.current = '';
    interimTextRef.current = '';
    setInterimTranscript('');
  }, []);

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

  const startRecognitionRef = useRef<((preserveBuffers?: boolean) => void) | null>(null);

  const scheduleSilenceCommit = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    const timeout = silenceTimeoutMsRef.current;
    if (!continuousModeRef.current || timeout <= 0 || !onSilenceAutoSendRef.current) {
      return;
    }

    silenceTimerRef.current = window.setTimeout(() => {
      if (!userIntentListeningRef.current || stopRequestedRef.current) return;
      const combined = mergeTranscriptParts(
        mergeTranscriptParts(committedTextRef.current, sessionFinalTextRef.current),
        interimTextRef.current
      );
      if (!combined) return;

      // Complete voice turn smoothly and mark resumeAfterTts so conversation flows hands-free
      userIntentListeningRef.current = false;
      resumeAfterTtsRef.current = continuousModeRef.current;
      clearTimers();
      stopRecognitionInstance();
      setVoiceState('PROCESSING_SPEECH');
      resetTranscriptBuffers();
      onSilenceAutoSendRef.current?.(combined);
    }, timeout);
  }, [clearTimers, resetTranscriptBuffers, stopRecognitionInstance]);

  const startRecorderFallback = useCallback(
    async (preserveBuffers = true) => {
      if (!recorderFallbackAvailable) {
        userIntentListeningRef.current = false;
        setVoiceState('IDLE');
        setSpeechError(
          languageRef.current === 'te'
            ? 'ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు — టెక్స్ట్ ఇన్‌పుట్ ఉపయోగించండి.'
            : 'Speech recognition is unavailable in this browser. Text input works right below.'
        );
        return;
      }
      setUsingRecorderFallback(true);
      if (!preserveBuffers) {
        resetTranscriptBuffers();
      }
      if (stopRequestedRef.current) {
        setVoiceState('IDLE');
        return;
      }
      stopRecognitionInstance();
      setVoiceState('REQUESTING_PERMISSION');

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (stopRequestedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          setVoiceState('IDLE');
          return;
        }
        recorderStreamRef.current = stream;
        recorderChunksRef.current = [];
        recorderAutoSendRef.current = false;

        const mimeCandidate = MediaRecorder.isTypeSupported?.('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported?.('audio/webm')
            ? 'audio/webm'
            : 'audio/mp4';

        const rec = new MediaRecorder(stream, { mimeType: mimeCandidate });
        recorderRef.current = rec;
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recorderChunksRef.current.push(ev.data);
          }
        };

        rec.onstop = async () => {
          const autoSend = recorderAutoSendRef.current;
          const chunks = [...recorderChunksRef.current];
          recorderChunksRef.current = [];
          recorderRef.current = null;
          stopRecorderStream();

          const mime = (chunks[0]?.type || mimeCandidate).split(';')[0];
          const audioBlob = new Blob(chunks, { type: mime });
          if (audioBlob.size < 800) {
            setVoiceState('IDLE');
            return;
          }

          setVoiceState('PROCESSING_SPEECH');
          try {
            const b64 = await blobToBase64(audioBlob);
            const res = await sparshaApi.transcribeSpeech(accessTokenRef.current, {
              audio_base64: b64,
              mime_type: mime,
              language: languageModeRef.current,
            });
            const text = (res.transcript || '').trim();
            if (!text) {
              setVoiceState('IDLE');
              return;
            }
            const merged = mergeTranscriptParts(committedTextRef.current, text);
            committedTextRef.current = merged;
            onTranscriptChangeRef.current?.(merged);
            if (autoSend && onSilenceAutoSendRef.current) {
              userIntentListeningRef.current = false;
              resumeAfterTtsRef.current = continuousModeRef.current;
              resetTranscriptBuffers();
              onSilenceAutoSendRef.current(merged);
            } else {
              setVoiceState('IDLE');
            }
          } catch (err) {
            setVoiceState('IDLE');
            setSpeechError(
              err instanceof Error
                ? err.message
                : 'Audio transcription failed. Your text composer works right below.'
            );
          }
        };

        try {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          recorderAudioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.fftSize);
          let heardVoice = false;
          let silentSince = Date.now();
          const startedAt = Date.now();

          recorderIntervalRef.current = window.setInterval(() => {
            if (!recorderRef.current || recorderRef.current.state !== 'recording') return;
            analyser.getByteTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i += 1) {
              const v = (buf[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / buf.length);
            const now = Date.now();
            if (rms > 0.028) {
              heardVoice = true;
              silentSince = now;
              setVoiceState('TRANSCRIBING');
            } else {
              const pauseMs = silenceTimeoutMsRef.current;
              if (
                heardVoice &&
                pauseMs > 0 &&
                continuousModeRef.current &&
                now - startedAt > 900 &&
                now - silentSince >= pauseMs
              ) {
                recorderAutoSendRef.current = true;
                recorderRef.current.stop();
              }
            }
          }, 150);
        } catch {
          // If AudioContext metering is blocked, manual Stop cleanly finalizes audio
        }

        rec.start(250);
        setVoiceState('LISTENING');
      } catch (err) {
        stopRecorderStream();
        userIntentListeningRef.current = false;
        resumeAfterTtsRef.current = false;
        setVoiceState('IDLE');
        setSpeechError(
          err instanceof DOMException && err.name === 'NotFoundError'
            ? 'No microphone device found. Text chat is ready below.'
            : 'Microphone permission denied. Please allow mic access or type below.'
        );
      }
    },
    [recorderFallbackAvailable, resetTranscriptBuffers, stopRecognitionInstance, stopRecorderStream]
  );

  const startRecognitionInternal = useCallback(
    (preserveBuffers = true) => {
      if (useRecorderFallbackRef.current || !RecognitionCtor) {
        useRecorderFallbackRef.current = true;
        void startRecorderFallback(preserveBuffers);
        return;
      }

      if (!preserveBuffers) {
        resetTranscriptBuffers();
      }
      if (stopRequestedRef.current) {
        setVoiceState('IDLE');
        return;
      }

      stopRecognitionInstance();

      try {
        const rec = new RecognitionCtor();
        rec.lang = languageRef.current === 'te' ? 'te-IN' : 'en-IN';
        rec.interimResults = true;
        rec.continuous = !isAndroidWebView;
        rec.maxAlternatives = 1;

        lastRecStartAtRef.current = Date.now();
        recognitionRef.current = rec;
        recognitionActiveRef.current = true;
        setVoiceState('LISTENING');

        rec.onresult = (event) => {
          if (!userIntentListeningRef.current || stopRequestedRef.current) return;
          quickRestartFailuresRef.current = 0;

          let nextSessionFinal = '';
          let nextSessionInterim = '';
          for (let i = 0; i < event.results.length; i += 1) {
            const item = event.results[i];
            const piece = (item?.[0]?.transcript || '').trim();
            if (!piece) continue;
            if (item.isFinal) {
              nextSessionFinal = mergeTranscriptParts(nextSessionFinal, piece);
            } else {
              nextSessionInterim = mergeTranscriptParts(nextSessionInterim, piece);
            }
          }

          sessionFinalTextRef.current = nextSessionFinal;
          interimTextRef.current = nextSessionInterim;
          setInterimTranscript(nextSessionInterim);

          const fullCombined = mergeTranscriptParts(
            mergeTranscriptParts(committedTextRef.current, nextSessionFinal),
            nextSessionInterim
          );

          if (nextSessionInterim) {
            setVoiceState('TRANSCRIBING');
          } else {
            setVoiceState('LISTENING');
          }

          onTranscriptChangeRef.current?.(fullCombined);
          if (fullCombined) {
            scheduleSilenceCommit();
          }
        };

        rec.onerror = (event) => {
          const code = event.error;
          if (code === 'service-not-allowed' && recorderFallbackAvailable) {
            useRecorderFallbackRef.current = true;
            setUsingRecorderFallback(true);
            stopRecognitionInstance();
            void startRecorderFallback(true);
            return;
          }
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            userIntentListeningRef.current = false;
            resumeAfterTtsRef.current = false;
            clearTimers();
            stopRecognitionInstance();
            setVoiceState('IDLE');
            setSpeechError(
              languageRef.current === 'te'
                ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతి ఇవ్వండి లేదా టైప్ చేయండి.'
                : 'Microphone permission was denied. Enable mic access in browser settings or type below.'
            );
            return;
          }
          if (code === 'audio-capture') {
            userIntentListeningRef.current = false;
            resumeAfterTtsRef.current = false;
            clearTimers();
            stopRecognitionInstance();
            setVoiceState('IDLE');
            setSpeechError('No working microphone was detected on this device. Please type instead.');
            return;
          }
          // 'no-speech', 'network', 'aborted': handled cleanly via onend pause recovery when user intends to keep listening
          if (code === 'network' && userIntentListeningRef.current) {
            setSpeechError('Speech recognition hit a brief network hiccup—reconnecting…');
          }
        };

        rec.onend = () => {
          recognitionActiveRef.current = false;
          commitSessionIntoAccumulated();

          if (!userIntentListeningRef.current || stopRequestedRef.current) {
            if (
              voiceStateRef.current === 'LISTENING' ||
              voiceStateRef.current === 'TRANSCRIBING'
            ) {
              setVoiceState('IDLE');
            }
            return;
          }

          // Unexpected end during pause while user STILL intends to listen -> safe restart preserving transcript
          const ranMs = Date.now() - lastRecStartAtRef.current;
          if (ranMs < 450 && !interimTextRef.current) {
            quickRestartFailuresRef.current += 1;
          } else {
            quickRestartFailuresRef.current = 0;
          }

          if (quickRestartFailuresRef.current >= 5) {
            if (isAndroidWebView && recorderFallbackAvailable && !useRecorderFallbackRef.current) {
              useRecorderFallbackRef.current = true;
              setUsingRecorderFallback(true);
              clearTimers();
              startRecognitionRef.current?.(true);
              return;
            }
            userIntentListeningRef.current = false;
            resumeAfterTtsRef.current = false;
            clearTimers();
            setVoiceState('IDLE');
            setSpeechError(
              'Speech recognition paused repeatedly on this device. Your draft text is preserved below—tap Mic or Send anytime.'
            );
            return;
          }

          const backoff = Math.min(900, 220 + quickRestartFailuresRef.current * 140);
          restartTimerRef.current = window.setTimeout(() => {
            if (userIntentListeningRef.current && !stopRequestedRef.current) {
              startRecognitionRef.current?.(true);
            }
          }, backoff);
        };

        rec.start();
      } catch {
        recognitionActiveRef.current = false;
        userIntentListeningRef.current = false;
        setVoiceState('IDLE');
        setSpeechError('Could not start speech recognition. Please check mic permissions or type below.');
      }
    },
    [
      RecognitionCtor,
      clearTimers,
      commitSessionIntoAccumulated,
      isAndroidWebView,
      recorderFallbackAvailable,
      resetTranscriptBuffers,
      scheduleSilenceCommit,
      startRecorderFallback,
      stopRecognitionInstance,
    ]
  );

  useEffect(() => {
    startRecognitionRef.current = startRecognitionInternal;
  }, [startRecognitionInternal]);

  const stopSpeaking = useCallback(
    (preserveListeningResume = false) => {
      playbackEpochRef.current += 1;
      streamActiveRef.current = false;
      streamQueueRef.current = [];
      streamBufferRef.current = '';
      streamMessageIdRef.current = null;
      streamPumpRunningRef.current = false;
      if (!preserveListeningResume) {
        resumeAfterTtsRef.current = false;
      }
      cleanupCurrentAudio();
      setSpeakingMessageId(null);
      setPreviewingVoiceId(null);
      if (!userIntentListeningRef.current && !preserveListeningResume) {
        setVoiceState((prev) => (prev === 'SPEAKING' ? 'IDLE' : prev));
      }
    },
    [cleanupCurrentAudio]
  );

  const stopAllVoice = useCallback(() => {
    stopRequestedRef.current = true;
    userIntentListeningRef.current = false;
    resumeAfterTtsRef.current = false;
    clearTimers();
    commitSessionIntoAccumulated();
    stopRecognitionInstance();
    stopSpeaking(false);
    setInterimTranscript('');
    setVoiceState('IDLE');
  }, [clearTimers, commitSessionIntoAccumulated, stopRecognitionInstance, stopSpeaking]);

  useEffect(() => {
    return () => {
      stopRequestedRef.current = true;
      userIntentListeningRef.current = false;
      clearTimers();
      stopRecognitionInstance();
      cleanupCurrentAudio();
    };
  }, [clearTimers, cleanupCurrentAudio, stopRecognitionInstance]);

  useEffect(() => {
    setVoiceMuted(initialMuted);
  }, [initialMuted]);

  const maybeResumeListeningAfterTts = useCallback(
    (epoch: number) => {
      if (epoch !== playbackEpochRef.current) return;
      setSpeakingMessageId(null);
      if (
        resumeAfterTtsRef.current &&
        continuousModeRef.current &&
        !stopRequestedRef.current &&
        RecognitionCtor
      ) {
        resumeAfterTtsRef.current = false;
        // Brief acoustic guard delay so speaker audio never leaks into newly opened mic
        restartTimerRef.current = window.setTimeout(() => {
          if (stopRequestedRef.current) return;
          userIntentListeningRef.current = true;
          quickRestartFailuresRef.current = 0;
          resetTranscriptBuffers();
          startRecognitionRef.current?.(false);
        }, 320);
      } else {
        resumeAfterTtsRef.current = false;
        setVoiceState('IDLE');
      }
    },
    [RecognitionCtor, resetTranscriptBuffers]
  );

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
          setTtsNotice('Neural TTS service unavailable — using browser speech fallback.');
        }
      }

      await speakWithBrowserFallback(chunkText, fallbackLang, activeRate, activeVoiceId, epoch);
    },
    [accessToken, playAudioBlob, speakWithBrowserFallback]
  );

  const suspendMicBeforeTts = useCallback(() => {
    userIntentListeningRef.current = false;
    clearTimers();
    stopRecognitionInstance();
  }, [clearTimers, stopRecognitionInstance]);

  const speakText = useCallback(
    (
      text: string,
      messageId?: string,
      langOverride?: LanguageMode,
      voiceOverride?: string,
      rateOverride?: number,
      keepContinuousResume = false
    ) => {
      const cleaned = text.trim();
      if (voiceMuted || !cleaned) {
        if (keepContinuousResume) {
          maybeResumeListeningAfterTts(playbackEpochRef.current);
        } else {
          setVoiceState('IDLE');
        }
        return;
      }

      suspendMicBeforeTts();
      stopSpeaking(keepContinuousResume);
      const epoch = playbackEpochRef.current;
      const targetMsgId = messageId || 'active-tts';
      setSpeakingMessageId(targetMsgId);
      setVoiceState('SPEAKING');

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
        maybeResumeListeningAfterTts(epoch);
      })();
    },
    [
      languageMode,
      maybeResumeListeningAfterTts,
      speechRate,
      stopSpeaking,
      suspendMicBeforeTts,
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
          setVoiceState('SPEAKING');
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
          maybeResumeListeningAfterTts(epoch);
        }
      }
    },
    [maybeResumeListeningAfterTts, speechRate, synthesizeAndPlaySingleChunk, voiceId]
  );

  const beginStreamSpeech = useCallback(
    (messageId: string, langOverride?: LanguageMode) => {
      if (voiceMuted) return;
      const shouldResume = resumeAfterTtsRef.current;
      suspendMicBeforeTts();
      stopSpeaking(shouldResume);
      resumeAfterTtsRef.current = shouldResume;
      const epoch = playbackEpochRef.current;
      streamActiveRef.current = true;
      streamMessageIdRef.current = messageId;
      setSpeakingMessageId(messageId);
      setVoiceState('SPEAKING');
      void pumpStreamSpeech(epoch, langOverride || languageMode);
    },
    [languageMode, pumpStreamSpeech, stopSpeaking, suspendMicBeforeTts, voiceMuted]
  );

  const pushStreamDelta = useCallback(
    (delta: string, langOverride?: LanguageMode) => {
      if (voiceMuted || !streamActiveRef.current || !delta) return;
      streamBufferRef.current += delta;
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
      stopSpeaking(false);
      const epoch = playbackEpochRef.current;
      setPreviewingVoiceId(targetVoiceId);
      setVoiceState('SPEAKING');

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
          setVoiceState(userIntentListeningRef.current ? 'LISTENING' : 'IDLE');
        }
      }
    },
    [playAudioBlob, speakWithBrowserFallback, speechRate, stopSpeaking]
  );

  const startListening = useCallback(
    async (seedDraftText = '') => {
      if (!RecognitionCtor && !recorderFallbackAvailable) {
        setSpeechError(
          languageRef.current === 'te'
            ? 'ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు — దయచేసి టైప్ చేయండి.'
            : 'Speech recognition is unavailable in this browser. Text input works right below.'
        );
        return;
      }

      setSpeechError(null);
      stopRequestedRef.current = false;
      resumeAfterTtsRef.current = continuousModeRef.current;
      stopSpeaking(false);
      resumeAfterTtsRef.current = continuousModeRef.current;
      clearTimers();

      committedTextRef.current = seedDraftText.trim();
      sessionFinalTextRef.current = '';
      interimTextRef.current = '';
      quickRestartFailuresRef.current = 0;

      if (useRecorderFallbackRef.current || !RecognitionCtor) {
        useRecorderFallbackRef.current = true;
        setUsingRecorderFallback(true);
        userIntentListeningRef.current = true;
        void startRecorderFallback(true);
        return;
      }

      // Explicit microphone permission probe so denial surfaces cleanly BEFORE starting SpeechRecognition
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        setVoiceState('REQUESTING_PERMISSION');
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((track) => track.stop());
        } catch (err) {
          userIntentListeningRef.current = false;
          resumeAfterTtsRef.current = false;
          setVoiceState('IDLE');
          const errName = err instanceof DOMException ? err.name : '';
          setSpeechError(
            errName === 'NotFoundError'
              ? 'No microphone device found. Text chat is ready below.'
              : languageRef.current === 'te'
                ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతి ఇవ్వండి లేదా టైప్ చేయండి.'
                : 'Microphone permission denied. Please allow microphone access or type your message below.'
          );
          return;
        }
      }

      if (stopRequestedRef.current) {
        setVoiceState('IDLE');
        return;
      }

      userIntentListeningRef.current = true;
      startRecognitionInternal(true);
    },
    [RecognitionCtor, clearTimers, recorderFallbackAvailable, startRecognitionInternal, startRecorderFallback, stopSpeaking]
  );

  const stopListening = useCallback(() => {
    stopRequestedRef.current = true;
    userIntentListeningRef.current = false;
    resumeAfterTtsRef.current = false;
    clearTimers();
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderAutoSendRef.current = false;
      try {
        recorderRef.current.stop();
        return;
      } catch {
        // fallback to immediate cleanup
      }
    }
    commitSessionIntoAccumulated();
    stopRecognitionInstance();
    setInterimTranscript('');
    setVoiceState('IDLE');
  }, [clearTimers, commitSessionIntoAccumulated, stopRecognitionInstance]);

  const setVoicePhase = useCallback(
    (next: VoiceState) => {
      if (next === 'SENDING_TO_BACKEND' || next === 'RECEIVING_RESPONSE') {
        userIntentListeningRef.current = false;
        clearTimers();
        stopRecognitionInstance();
      }
      setVoiceState(next);
    },
    [clearTimers, stopRecognitionInstance]
  );

  const markAutoResumeAfterTurn = useCallback((shouldResume: boolean) => {
    resumeAfterTtsRef.current = shouldResume;
  }, []);

  const syncCommittedDraft = useCallback((text: string) => {
    committedTextRef.current = text.trim();
    sessionFinalTextRef.current = '';
    interimTextRef.current = '';
    setInterimTranscript('');
  }, []);

  return {
    voiceState,
    setVoicePhase,
    isListening: voiceState === 'LISTENING' || voiceState === 'TRANSCRIBING' || voiceState === 'REQUESTING_PERMISSION',
    isSpeaking: voiceState === 'SPEAKING' || speakingMessageId !== null || previewingVoiceId !== null,
    speakingMessageId,
    previewingVoiceId,
    interimTranscript,
    voiceMuted,
    setVoiceMuted,
    recognitionSupported,
    continuousSupported,
    synthesisSupported,
    speechError,
    setSpeechError,
    ttsNotice,
    setTtsNotice,
    startListening,
    stopListening,
    stopAllVoice,
    speakText,
    stopSpeaking,
    previewVoice,
    beginStreamSpeech,
    pushStreamDelta,
    finishStreamSpeech,
    markAutoResumeAfterTurn,
    syncCommittedDraft,
  };
}
