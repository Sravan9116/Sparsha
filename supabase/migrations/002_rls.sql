-- 002_rls.sql
-- Row Level Security policies and auth triggers for Sparsha

alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.messages enable row level security;
alter table public.session_states enable row level security;
alter table public.games enable row level security;

-- Grants for authenticated Supabase users
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.sessions to authenticated;
grant select, insert, update, delete on public.messages to authenticated;
grant select, insert, update, delete on public.session_states to authenticated;
grant select on public.games to authenticated;

-- Profiles: users can only read/write/delete their own profile
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
    on public.profiles for select
    to authenticated
    using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
    on public.profiles for insert
    to authenticated
    with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
    on public.profiles for update
    to authenticated
    using (auth.uid() = id)
    with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
    on public.profiles for delete
    to authenticated
    using (auth.uid() = id);

-- Sessions: users can only read/write/delete their own sessions
drop policy if exists "sessions_select_own" on public.sessions;
create policy "sessions_select_own"
    on public.sessions for select
    to authenticated
    using (auth.uid() = user_id);

drop policy if exists "sessions_insert_own" on public.sessions;
create policy "sessions_insert_own"
    on public.sessions for insert
    to authenticated
    with check (auth.uid() = user_id);

drop policy if exists "sessions_update_own" on public.sessions;
create policy "sessions_update_own"
    on public.sessions for update
    to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

drop policy if exists "sessions_delete_own" on public.sessions;
create policy "sessions_delete_own"
    on public.sessions for delete
    to authenticated
    using (auth.uid() = user_id);

-- Messages: scoped via parent session ownership
drop policy if exists "messages_select_own" on public.messages;
create policy "messages_select_own"
    on public.messages for select
    to authenticated
    using (
        exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = auth.uid()
        )
    );

drop policy if exists "messages_insert_own" on public.messages;
create policy "messages_insert_own"
    on public.messages for insert
    to authenticated
    with check (
        exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = auth.uid()
        )
    );

drop policy if exists "messages_update_own" on public.messages;
create policy "messages_update_own"
    on public.messages for update
    to authenticated
    using (
        exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = auth.uid()
        )
    )
    with check (
        exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = auth.uid()
        )
    );

drop policy if exists "messages_delete_own" on public.messages;
create policy "messages_delete_own"
    on public.messages for delete
    to authenticated
    using (
        exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = auth.uid()
        )
    );

-- Session States: scoped via parent session ownership
drop policy if exists "session_states_select_own" on public.session_states;
create policy "session_states_select_own"
    on public.session_states for select
    to authenticated
    using (
        exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = auth.uid()
        )
    );

drop policy if exists "session_states_insert_own" on public.session_states;
create policy "session_states_insert_own"
    on public.session_states for insert
    to authenticated
    with check (
        exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = auth.uid()
        )
    );

drop policy if exists "session_states_update_own" on public.session_states;
create policy "session_states_update_own"
    on public.session_states for update
    to authenticated
    using (
        exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = auth.uid()
        )
    )
    with check (
        exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = auth.uid()
        )
    );

drop policy if exists "session_states_delete_own" on public.session_states;
create policy "session_states_delete_own"
    on public.session_states for delete
    to authenticated
    using (
        exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = auth.uid()
        )
    );

-- Games: read-only for all authenticated users (only approved rows)
drop policy if exists "games_select_approved" on public.games;
create policy "games_select_approved"
    on public.games for select
    to authenticated
    using (is_approved = true);

-- Trigger: auto-create profile row whenever a new auth.users entry is created (anonymous or email)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id)
    values (new.id)
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- Trigger: automatically refresh session_states.updated_at on update
create or replace function public.touch_session_state_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists trg_touch_session_state_updated_at on public.session_states;
create trigger trg_touch_session_state_updated_at
    before update on public.session_states
    for each row execute function public.touch_session_state_updated_at();
