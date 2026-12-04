# Privacy & Data Handling Notes — Sparsha

## 1. Core Privacy Commitments
- **Verified User Accounts Only:** All chat, game, and profile features require a verified Supabase Auth account. Anonymous guest access and unauthenticated endpoints are disabled.
- **Zero Raw Audio Storage:** Speech recognition runs on-device / in-browser (`Web Speech API` / `android.speech.SpeechRecognizer`). Only the user-reviewed text transcript is sent to the backend.
- **Zero Password or Chat Persistence in Browser Storage:** Passwords are handled strictly by Supabase Auth and never stored in `localStorage` or database tables. Chat messages are never persisted to `localStorage`.
- **No Permanent Emotion Labels:** Inferred emotions (`expressed_emotion`) are used transiently in memory during a single turn's mode selection and are **never** written to `messages` or `session_states`.
- **No Long-Term Profiling or Model Training:** Sparsha does not use user conversations for model training.

## 2. What Data Is Stored
1. **`profiles`**: User UUID, `full_name`, `email`, optional `avatar_url`, `preferred_language` (`en`/`te`), `humor_enabled`, `voice_pref`, `created_at`, `updated_at`.
2. **`sessions`**: Session ID, owner UUID, creation timestamp.
3. **`messages`**: Message role (`user`/`assistant`), text content, conversation mode (`LISTENING`, etc.), timestamp.
4. **`session_states`**: Current mode, interaction preference, and `humor_rejected` flag.

## 3. Access Isolation & Secrets
- **Row Level Security (RLS):** Every table restricts `SELECT`, `INSERT`, `UPDATE`, and `DELETE` strictly to verified, non-anonymous rows owned by `(select auth.uid())`.
- **Key Separation:** Clients receive only `SUPABASE_ANON_KEY` / publishable key + user JWT; `SUPABASE_SERVICE_ROLE_KEY` and `LLM_API_KEY` remain strictly on the backend.

## 4. User Deletion Rights
- **Delete Current Session (`DELETE /api/session/{id}`):** Immediately removes the active session, all its messages, and its state snapshot via cascade delete.
- **Delete All Chat History (`DELETE /api/me/data`):** Deletes every session, message, and state belonging to the authenticated user.

## 5. Crisis Resource Verification Note
Crisis helpline entries (`112`, Tele-MANAS `14416`) live in a single backend config file (`backend/app/config/crisis_resources.py`) and must be verified against official regional directories prior to public launch.
