export type Language = 'en' | 'te';

export type ModeType =
  | 'LISTENING'
  | 'COMFORT'
  | 'PLAYFUL'
  | 'GUIDANCE'
  | 'QUIET'
  | 'SAFETY'
  | 'NORMAL';

export type GameType = 'would_you_rather' | 'emoji_guess' | 'riddle' | 'joke';

export interface GamePayload {
  id: string;
  game_type: GameType;
  language: Language;
  content: {
    prompt?: string;
    option_a?: string;
    option_b?: string;
    follow_up?: string;
    emojis?: string;
    hint?: string;
    options?: string[];
    answer?: string;
    explanation?: string;
    question?: string;
    setup?: string;
    punchline?: string;
  };
}

export interface CrisisResource {
  id: string;
  name: string;
  number: string;
  tel_uri: string;
  description: string;
  hours: string;
  alternate_number?: string;
}

export interface ChatResponse {
  reply: string;
  mode: ModeType;
  game?: GamePayload | null;
  safety_level: 'none' | 'moderate' | 'high';
  show_help_card: boolean;
  crisis_resources: CrisisResource[];
}

export interface SessionCreateResponse {
  session_id: string;
  current_mode: ModeType;
  preferred_language: Language;
  humor_enabled: boolean;
  welcome_message: string;
  created_at: string;
}

export interface SessionPreferenceResponse {
  session_id: string;
  current_mode: ModeType;
  interaction_preference: string;
  humor_rejected: boolean;
  humor_enabled: boolean;
  preferred_language: Language;
}

export interface ProfileResponse {
  id: string;
  preferred_language: Language;
  humor_enabled: boolean;
  voice_pref: 'orb' | 'text' | 'muted';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: ModeType;
  game?: GamePayload | null;
  created_at: string;
}
