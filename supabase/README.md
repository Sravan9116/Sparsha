# Supabase Setup for Sparsha

## Migrations
Run the SQL files in order inside the **Supabase Dashboard → SQL Editor** (or via `supabase db push`):

1. `migrations/001_schema.sql` — Creates `profiles`, `sessions`, `messages`, `session_states`, `games`, and performance indexes.
2. `migrations/002_rls.sql` — Enables Row Level Security on all tables, enforces per-user isolation, grants read-only access to approved `games`, and attaches the `handle_new_user()` profile trigger.
3. `migrations/003_seed_games.sql` — Seeds 90 pre-approved, culturally appropriate English and Telugu games and jokes (`would_you_rather`, `emoji_guess`, `riddle`, `joke`).

## Authentication Settings
In **Supabase Dashboard → Authentication → Providers**:
- Enable **Anonymous Sign-Ins** so users can start talking with zero sign-up friction.
- Optionally leave **Email** enabled so users can save or upgrade an anonymous session if they choose.

## Security Notes
- Clients (`web` and `android`) use **only** `SUPABASE_ANON_KEY` + the signed-in user JWT.
- `SUPABASE_SERVICE_ROLE_KEY` must remain strictly on the FastAPI backend (`.env`) and never shipped to Web or Android.
