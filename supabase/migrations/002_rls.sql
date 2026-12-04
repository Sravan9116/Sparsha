-- 002_rls.sql
-- Row Level Security policies and secure triggers for Sparsha (real authenticated users only)

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.messages enable row level security;
alter table public.session_states enable row level security;
alter table public.games enable row level security;

-- Grants for authenticated Supabase users (no anon access to user data or games)
revoke all on public.profiles, public.sessions, public.messages, public.session_states, public.games from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.sessions to authenticated;
grant select, insert, update, delete on public.messages to authenticated;
grant select, insert, update, delete on public.session_states to authenticated;
grant select on public.games to authenticated;

-- Profiles: non-anonymous authenticated users can read/insert/update/delete ONLY their own profile
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
    on public.profiles for select
    to authenticated
    using (
        (select auth.uid()) = id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
    on public.profiles for insert
    to authenticated
    with check (
        (select auth.uid()) = id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
    on public.profiles for update
    to authenticated
    using (
        (select auth.uid()) = id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    )
    with check (
        (select auth.uid()) = id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
    on public.profiles for delete
    to authenticated
    using (
        (select auth.uid()) = id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

-- Sessions: non-anonymous authenticated users can only access their own sessions
drop policy if exists "sessions_select_own" on public.sessions;
create policy "sessions_select_own"
    on public.sessions for select
    to authenticated
    using (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "sessions_insert_own" on public.sessions;
create policy "sessions_insert_own"
    on public.sessions for insert
    to authenticated
    with check (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "sessions_update_own" on public.sessions;
create policy "sessions_update_own"
    on public.sessions for update
    to authenticated
    using (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    )
    with check (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "sessions_delete_own" on public.sessions;
create policy "sessions_delete_own"
    on public.sessions for delete
    to authenticated
    using (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

-- Messages: scoped via parent session ownership
drop policy if exists "messages_select_own" on public.messages;
create policy "messages_select_own"
    on public.messages for select
    to authenticated
    using (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = (select auth.uid())
        )
    );

drop policy if exists "messages_insert_own" on public.messages;
create policy "messages_insert_own"
    on public.messages for insert
    to authenticated
    with check (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = (select auth.uid())
        )
    );

drop policy if exists "messages_update_own" on public.messages;
create policy "messages_update_own"
    on public.messages for update
    to authenticated
    using (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = (select auth.uid())
        )
    )
    with check (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = (select auth.uid())
        )
    );

drop policy if exists "messages_delete_own" on public.messages;
create policy "messages_delete_own"
    on public.messages for delete
    to authenticated
    using (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = messages.session_id and s.user_id = (select auth.uid())
        )
    );

-- Session States: scoped via parent session ownership
drop policy if exists "session_states_select_own" on public.session_states;
create policy "session_states_select_own"
    on public.session_states for select
    to authenticated
    using (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = (select auth.uid())
        )
    );

drop policy if exists "session_states_insert_own" on public.session_states;
create policy "session_states_insert_own"
    on public.session_states for insert
    to authenticated
    with check (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = (select auth.uid())
        )
    );

drop policy if exists "session_states_update_own" on public.session_states;
create policy "session_states_update_own"
    on public.session_states for update
    to authenticated
    using (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = (select auth.uid())
        )
    )
    with check (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = (select auth.uid())
        )
    );

drop policy if exists "session_states_delete_own" on public.session_states;
create policy "session_states_delete_own"
    on public.session_states for delete
    to authenticated
    using (
        coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
        and exists (
            select 1 from public.sessions s
            where s.id = session_states.session_id and s.user_id = (select auth.uid())
        )
    );

-- Games: read-only for signed-in non-anonymous users (only approved rows)
drop policy if exists "games_select_approved" on public.games;
create policy "games_select_approved"
    on public.games for select
    to authenticated
    using (
        is_approved = true
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

-- Remove legacy public functions if present from earlier migrations
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists trg_touch_session_state_updated_at on public.session_states;
drop function if exists public.handle_new_user();
drop function if exists public.touch_session_state_updated_at();

-- Trigger function inside private schema (not exposed over Data API)
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    -- Do not auto-create profiles for anonymous users
    if coalesce(new.is_anonymous, false) then
        return new;
    end if;

    insert into public.profiles (id, full_name, email, avatar_url)
    values (
        new.id,
        coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), ''),
        new.email,
        nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '')
    )
    on conflict (id) do update
    set
        email = excluded.email,
        full_name = case
            when excluded.full_name <> '' then excluded.full_name
            else public.profiles.full_name
        end,
        updated_at = now();

    return new;
end;
$$;

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function private.handle_new_user();

drop trigger if exists trg_touch_profile_updated_at on public.profiles;
create trigger trg_touch_profile_updated_at
    before update on public.profiles
    for each row execute function private.touch_updated_at();

create trigger trg_touch_session_state_updated_at
    before update on public.session_states
    for each row execute function private.touch_updated_at();
