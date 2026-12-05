-- 007_game_state.sql
-- Expand approved game types (adding word_chain & guess_the_word) and optional active_game snapshot

alter table public.games
    drop constraint if exists games_game_type_check;

alter table public.games
    add constraint games_game_type_check
    check (
        game_type in (
            'would_you_rather',
            'emoji_guess',
            'riddle',
            'joke',
            'word_game',
            'word_chain',
            'guess_the_word',
            'memory_challenge',
            'trivia',
            'quick_quiz'
        )
    );

alter table public.session_states
    add column if not exists active_game jsonb null;
