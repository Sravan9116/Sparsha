-- 004_real_auth_profiles.sql
-- Incremental migration: extends profiles with full_name, email, avatar_url, updated_at;
-- optimizes RLS with (select auth.uid()), blocks anonymous JWTs, and moves triggers to private schema.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter table public.profiles
    add column if not exists full_name text not null default '',
    add column if not exists email text null,
    add column if not exists avatar_url text null,
    add column if not exists updated_at timestamptz not null default now();

revoke all on public.profiles, public.sessions, public.messages, public.session_states, public.games from anon;

-- Refresh RLS policies to use (select auth.uid()) and disallow anonymous tokens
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

drop policy if exists "games_select_approved" on public.games;
create policy "games_select_approved"
    on public.games for select
    to authenticated
    using (
        is_approved = true
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

-- Move trigger functions out of public schema into private schema
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists trg_touch_session_state_updated_at on public.session_states;
drop trigger if exists trg_touch_profile_updated_at on public.profiles;
drop function if exists public.handle_new_user();
drop function if exists public.touch_session_state_updated_at();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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

create trigger trg_touch_profile_updated_at
    before update on public.profiles
    for each row execute function private.touch_updated_at();

create trigger trg_touch_session_state_updated_at
    before update on public.session_states
    for each row execute function private.touch_updated_at();
