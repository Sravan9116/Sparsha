# Privacy & Data Handling Notes — Sparsha

## 1. Core Privacy Commitments
- **Zero Raw Audio Storage:** Speech recognition runs on-device / in-browser (`Web Speech API` / `android.speech.SpeechRecognizer`). Only the user-reviewed text transcript is sent to the backend.
- **No Permanent Emotion Labels:** Inferred emotions (e.g., `expressed_emotion`) are used transiently in memory during a single turn's mode selection and are **never** written to `messages` or `session_states`.
- **No Long-Term Profiling or Model Training:** Sparsha does not build cross-session user memory profiles or use user conversations for training.
- **Zero Client-Side Message Persistence:** Neither the Web app (`localStorage` / `sessionStorage`) nor the Android app persists conversation transcripts locally; messages live only in authenticated Supabase tables protected by RLS.

## 2. What Data Is Stored
1. **`profiles`**: User UUID, `preferred_language` (`en`/`te`), `humor_enabled`, `voice_pref`.
2. **`sessions`**: Session ID, owner UUID, creation timestamp.
3. **`messages`**: Message role (`user`/`assistant`), text content, conversation mode (`LISTENING`, etc.), timestamp.
4. **`session_states`**: Current mode, interaction preference, and `humor_rejected` flag.

## 3. Access Isolation & Secrets
- **Row Level Security (RLS):** Every table restricts `SELECT`, `INSERT`, `UPDATE`, and `DELETE` strictly to rows owned by `auth.uid()`.
- **Guest / Anonymous Mode:** Users authenticate via Supabase anonymous sign-in so no email, phone number, or personal identity is required.
- **Key Separation:** Clients receive only `SUPABASE_ANON_KEY` + user JWT; `SUPABASE_SERVICE_ROLE_KEY` and `LLM_API_KEY` remain strictly on the backend.

## 4. User Deletion Rights
- **Delete My Session (`DELETE /api/session/{id}`):** Immediately removes the active session, all its messages, and its state snapshot via cascade delete.
- **Delete All My Data (`DELETE /api/me/data`):** Deletes every session, message, state, and profile record belonging to the user.

## 5. Crisis Resource Verification Note
Crisis helpline entries (`112`, Tele-MANAS `14416`) live in a single backend config file (`backend/app/config/crisis_resources.py`) and must be verified against official regional directories prior to public launch.
