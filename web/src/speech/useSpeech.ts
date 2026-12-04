import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../types/api';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function useSpeech(language: Language) {
  const recognitionSupported = Boolean(getSpeechRecognitionCtor());
  const synthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (onTranscriptUpdate: (text: string, isFinal: boolean) => void) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setSpeechError(
          language === 'te'
            ? 'ఈ బ్రౌజర్‌లో వాయిస్ సపోర్ట్ లేదు. దయచేసి టెక్స్ట్ వాడండి.'
            : 'Voice recognition is not supported in this browser. Please use text input.'
        );
        return;
      }

      setSpeechError(null);
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }

      const rec = new Ctor();
      rec.lang = language === 'te' ? 'te-IN' : 'en-IN';
      rec.continuous = false;
      rec.interimResults = true;

      let committedText = '';

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            committedText = `${committedText} ${piece}`.trim();
          } else {
            interim = `${interim} ${piece}`.trim();
          }
        }
        const combined = `${committedText} ${interim}`.trim();
        onTranscriptUpdate(combined, Boolean(committedText && !interim));
      };

      rec.onerror = (ev) => {
        setIsListening(false);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setSpeechError(
            language === 'te'
              ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి టైప్ చేయండి.'
              : 'Microphone permission was denied. You can type your message anytime.'
          );
        } else if (ev.error !== 'aborted') {
          setSpeechError(
            language === 'te'
              ? 'వాయిస్ సరిగా వినిపించలేదు. మీరు కింద ఎడిట్ లేదా టైప్ చేయవచ్చు.'
              : 'Voice capture stumbled—you can edit or type your message below.'
          );
        }
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      try {
        rec.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
        setSpeechError('Could not start microphone. Text input is ready below.');
      }
    },
    [language]
  );

  const stopSpeaking = useCallback(() => {
    if (!synthesisSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [synthesisSupported]);

  const speakText = useCallback(
    (text: string, overrideLang?: Language) => {
      if (!synthesisSupported || voiceMuted || !text.trim()) return;
      window.speechSynthesis.cancel();
      const targetLang = overrideLang || language;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang === 'te' ? 'te-IN' : 'en-IN';
      utterance.rate = 0.96;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang)) ||
        voices.find((v) => v.lang.toLowerCase().includes('in'));
      if (preferred) utterance.voice = preferred;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [language, synthesisSupported, voiceMuted]
  );

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      if (synthesisSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [synthesisSupported]);

  return {
    recognitionSupported,
    synthesisSupported,
    isListening,
    isSpeaking,
    voiceMuted,
    setVoiceMuted,
    speechError,
    setSpeechError,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
