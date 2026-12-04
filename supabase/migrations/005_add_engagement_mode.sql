-- 005_add_engagement_mode.sql
-- Add ENGAGEMENT interaction mode to messages and session_states check constraints

alter table public.messages
    drop constraint if exists messages_mode_check;

alter table public.messages
    add constraint messages_mode_check check (
        mode in ('LISTENING', 'COMFORT', 'PLAYFUL', 'ENGAGEMENT', 'GUIDANCE', 'QUIET', 'SAFETY', 'NORMAL')
    );

alter table public.session_states
    drop constraint if exists session_states_current_mode_check;

alter table public.session_states
    add constraint session_states_current_mode_check check (
        current_mode in ('LISTENING', 'COMFORT', 'PLAYFUL', 'ENGAGEMENT', 'GUIDANCE', 'QUIET', 'SAFETY', 'NORMAL')
    );
