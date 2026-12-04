-- 001_schema.sql
-- Sparsha: AI Mental Wellness Companion database schema
-- Privacy guarantee: No raw audio stored; no permanently stored inferred emotion labels.

create extension if not exists pgcrypto;

-- 1. User profiles (1:1 with auth.users for registered Supabase Auth users)
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text not null default '',
    email text null,
    avatar_url text null,
    preferred_language text not null default 'en' check (preferred_language in ('en', 'te')),
    humor_enabled boolean not null default true,
    voice_pref text not null default 'orb' check (voice_pref in ('orb', 'text', 'muted')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. Conversation sessions
create table if not exists public.sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    created_at timestamptz not null default now(),
    ended_at timestamptz null
);

-- 3. Conversation messages (stores only text content + conversation mode, never emotion labels)
create table if not exists public.messages (
    id uuid primary key default gen_random_uuid(),
    session_id uuid not null references public.sessions(id) on delete cascade,
    role text not null check (role in ('user', 'assistant', 'system')),
    content text not null,
    mode text not null default 'LISTENING' check (
        mode in ('LISTENING', 'COMFORT', 'PLAYFUL', 'ENGAGEMENT', 'GUIDANCE', 'QUIET', 'SAFETY', 'NORMAL')
    ),
    created_at timestamptz not null default now()
);

-- 4. Per-session adaptive state machine snapshot
create table if not exists public.session_states (
    session_id uuid primary key references public.sessions(id) on delete cascade,
    current_mode text not null default 'LISTENING' check (
        current_mode in ('LISTENING', 'COMFORT', 'PLAYFUL', 'ENGAGEMENT', 'GUIDANCE', 'QUIET', 'SAFETY', 'NORMAL')
    ),
    interaction_preference text not null default 'none' check (
        interaction_preference in ('wants_space', 'wants_advice', 'wants_to_vent', 'welcomes_humor', 'none')
    ),
    humor_rejected boolean not null default false,
    updated_at timestamptz not null default now()
);

-- 5. Curated, pre-approved mini-games & gentle jokes (EN & TE)
create table if not exists public.games (
    id uuid primary key default gen_random_uuid(),
    game_type text not null check (game_type in ('would_you_rather', 'emoji_guess', 'riddle', 'joke')),
    language text not null check (language in ('en', 'te')),
    content jsonb not null,
    is_approved boolean not null default true,
    created_at timestamptz not null default now()
);

-- Performance indexes
create index if not exists idx_sessions_user_created
    on public.sessions(user_id, created_at desc);

create index if not exists idx_messages_session_created
    on public.messages(session_id, created_at desc);

create index if not exists idx_games_type_lang_approved
    on public.games(game_type, language)
    where is_approved = true;
