export type Language = 'en' | 'te';
export type LanguageMode = 'en' | 'te' | 'auto';
export type ResponseLength = 'short' | 'balanced' | 'detailed';

export type ModeType =
  | 'LISTENING'
  | 'COMFORT'
  | 'PLAYFUL'
  | 'ENGAGEMENT'
  | 'GUIDANCE'
  | 'QUIET'
  | 'SAFETY'
  | 'NORMAL';

export type GameType =
  | 'would_you_rather'
  | 'emoji_guess'
  | 'riddle'
  | 'joke'
  | 'word_game'
  | 'word_chain'
  | 'guess_the_word'
  | 'memory_challenge'
  | 'trivia'
  | 'quick_quiz';

export interface ActiveGameState {
  game_id: string;
  session_id: string;
  game_type: GameType | string;
  title: string;
  current_question: string;
  options: string[];
  hint?: string | null;
  hint_revealed: boolean;
  revealed: boolean;
  expected_answer_revealed?: string | null;
  explanation?: string | null;
  score: number;
  attempts: number;
  difficulty: 'easy' | 'medium';
  progress_current: number;
  progress_total: number;
  status: 'active' | 'completed' | 'exited';
  used_words: string[];
  last_feedback?: string | null;
  game?: GamePayload | null;
}

export interface GameActionResponse {
  reply: string;
  mode: ModeType;
  active_game: ActiveGameState;
}

export interface ResponseTimings {
  db_read_ms: number;
  nlu_safety_ms: number;
  llm_ttfb_ms: number;
  llm_generate_ms: number;
  db_write_ms: number;
  total_ms: number;
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: string;
}

export interface GamePayload {
  id: string;
  game_type: GameType;
  language: Language;
  content: {
    title?: string;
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
    seed_word?: string;
    accepted_words?: string[];
    items?: string[];
    reveal_seconds?: number;
    questions?: QuizQuestion[];
  };
}

export interface WellnessTaskPayload {
  id: string;
  category: string;
  duration_seconds: number;
  title: string;
  title_en: string;
  title_te: string;
  description: string;
  description_en: string;
  description_te: string;
  steps: string[];
  steps_en: string[];
  steps_te: string[];
  sort_order: number;
}

export type TaskLogStatus = 'started' | 'completed' | 'skipped' | 'cancelled';

export interface UserTaskLogItem {
  id: string;
  user_id: string;
  task_id: string;
  status: TaskLogStatus;
  note?: string | null;
  duration_spent_seconds?: number | null;
  started_at: string;
  completed_at?: string | null;
  updated_at: string;
}

export interface WellnessTasksListResponse {
  tasks: WellnessTaskPayload[];
  recent_logs: UserTaskLogItem[];
}

export interface TaskHistoryResponse {
  logs: UserTaskLogItem[];
}

export interface InsightNoteItem {
  id: string;
  task_id: string;
  note: string;
  created_at: string;
}

export interface InsightsResponse {
  total_sessions: number;
  total_user_messages: number;
  total_assistant_messages: number;
  mode_counts: Record<string, number>;
  tasks_completed: number;
  tasks_skipped: number;
  tasks_started: number;
  completed_by_category: Record<string, number>;
  recent_activity_days: string[];
  recent_notes: InsightNoteItem[];
}

export interface VoiceOption {
  id: string;
  name: string;
  gender: 'female' | 'male';
  voice_type: string;
  language: string;
  language_code: Language;
  locale: string;
  provider: string;
  supports_telugu: boolean;
  paired_telugu_voice_id: string;
  limitation_note?: string | null;
  description: string;
}

export interface TTSVoiceCatalogResponse {
  voices: VoiceOption[];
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
  language_used?: Language;
  response_length?: ResponseLength;
  game?: GamePayload | null;
  active_game?: ActiveGameState | null;
  suggested_task?: WellnessTaskPayload | null;
  safety_level: 'none' | 'moderate' | 'high';
  show_help_card: boolean;
  crisis_resources: CrisisResource[];
  stop_voice?: boolean;
  timings?: ResponseTimings | null;
}

export interface SessionCreateResponse {
  session_id: string;
  current_mode: ModeType;
  preferred_language: Language;
  humor_enabled: boolean;
  welcome_message: string;
  created_at: string;
}

export interface SessionSummaryItem {
  session_id: string;
  current_mode: ModeType;
  preview: string;
  created_at: string;
}

export interface SessionListResponse {
  sessions: SessionSummaryItem[];
}

export interface SessionHistoryResponse {
  session_id: string;
  current_mode: ModeType;
  interaction_preference: string;
  humor_rejected: boolean;
  messages: {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    mode: ModeType;
    created_at: string;
  }[];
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
  full_name: string;
  email: string | null;
  avatar_url: string | null;
  preferred_language: Language;
  humor_enabled: boolean;
  voice_pref: 'orb' | 'text' | 'muted';
  preferred_voice_id: string;
  speech_rate: number;
  language_mode: LanguageMode;
  response_length: ResponseLength;
  sound_enabled: boolean;
  games_enabled: boolean;
  tasks_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: ModeType;
  language_used?: Language;
  game?: GamePayload | null;
  suggested_task?: WellnessTaskPayload | null;
  timings?: ResponseTimings | null;
  created_at: string;
}
