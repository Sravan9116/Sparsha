# Supabase Setup for Sparsha

## Migrations
Run the SQL files in order inside the **Supabase Dashboard → SQL Editor** (or via Supabase CLI / MCP):

1. `migrations/001_schema.sql` — Creates `profiles` (`full_name`, `email`, `avatar_url`, preferences), `sessions`, `messages`, `session_states`, `games`, and performance indexes.
2. `migrations/002_rls.sql` — Enables Row Level Security on all tables with `(select auth.uid())` ownership checks, blocks anonymous JWTs, grants read-only access on approved `games` to verified authenticated users, and installs the `private.handle_new_user()` profile trigger.
3. `migrations/003_seed_games.sql` — Seeds 90 pre-approved English and Telugu mini-games and jokes (`would_you_rather`, `emoji_guess`, `riddle`, `joke`).
4. `migrations/004_real_auth_profiles.sql` — Incremental upgrade migration if updating an existing database from anonymous guest schema to full user profiles & hardened RLS.
5. `migrations/005_add_engagement_mode.sql` — Adds `ENGAGEMENT` mode to `messages` and `session_states` check constraints.
6. `migrations/006_voice_prefs_and_tasks.sql` — Adds personal voice/speech, language mode (`en`/`te`/`auto`), and response length settings to `profiles`, seeds `word_game`, `memory_challenge`, `trivia`, and `quick_quiz` mini-games, and creates `wellness_tasks` and `user_task_logs` tables with RLS.

## Authentication Settings
In **Supabase Dashboard → Authentication**:
- **Providers → Email:** Enabled with **Confirm email** turned ON (real email verification required).
- **Anonymous Sign-Ins:** **Disabled** (all protected features require a verified authenticated account).
- **URL Configuration:** Set **Site URL** to your deployed web URL (or `http://127.0.0.1:5173` locally) and add `http://127.0.0.1:5173/**` and `http://localhost:5173/**` (plus production domain `/**`) to **Redirect URLs** for email confirmation and password recovery links.

## Security Notes
- Clients (`web` and `android`) use **only** `SUPABASE_ANON_KEY` / publishable key + the signed-in user JWT.
- `SUPABASE_SERVICE_ROLE_KEY` must remain strictly on the FastAPI backend (`.env`) and never shipped to Web or Android.
