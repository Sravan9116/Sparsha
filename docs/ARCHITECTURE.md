# System Architecture — Sparsha

## 1. High-Level Topology

```text
[React PWA (/web)]  ──┐
                      ├── HTTPS + Bearer JWT ──▶ [FastAPI Backend (/backend)] ──▶ [Hosted LLM (Gemini/OpenAI)]
[Android App (/android)]┘                                     │
                                                              ▼
                                                  [Supabase PostgreSQL + Auth + RLS]
```

- **Clients (`/web`, `/android`)**: Handle Supabase Email Auth (sign up, email verification, sign in, password recovery, session persistence), local speech recognition (`en-IN`, `te-IN`), transcript editing, TTS playback, and adaptive UI rendering. Clients hold ONLY `SUPABASE_ANON_KEY` / publishable key + short-lived user JWT.
- **Backend (`/backend`)**: Owns all AI orchestration, safety rules, prompt governance, response validation, and crisis config.
- **Database (`/supabase`)**: Stores `profiles`, `sessions`, `messages`, `session_states`, and approved `games` protected by Row Level Security.

## 2. Adaptive Companion Engine Pipeline

1. **Receive Input**: Text arrives via `POST /api/chat` (`input_type`: `voice` or `text`).
2. **Load Context**: Fetches last ~10 messages, `session_states`, and `profiles`.
3. **Safety Screen First**:
   - `safety/rules.py` evaluates deterministic EN + Telugu + Tenglish patterns.
   - If not already `high`, `safety/classifier.py` runs an LLM safety check (gracefully degrading to deterministic rules on timeout).
   - `high` risk immediately enters `SAFETY` mode and skips interpretation/generation.
4. **Prototype A vs B Branch (`FIXED_STYLE`)**:
   - When `FIXED_STYLE=true`, skips interpretation/mode selection/games and runs a single fixed supportive prompt (`NORMAL`), still keeping safety screening active.
5. **Interpret (`ai/interpreter.py`)**: Strict JSON output `{intent, expressed_emotion, interaction_preference, suggested_mode, humor_allowed, advice_allowed, requires_safety_review}`. `expressed_emotion` is ephemeral and discarded at turn end.
6. **Mode Selection (`ai/mode_selector.py`)**: Enforces priority:
   `SAFETY > explicit command > QUIET > GUIDANCE > LISTENING > PLAYFUL > COMFORT > NORMAL`.
7. **Response / Game Generation (`ai/generator.py`, `games/library.py`)**:
   - `PLAYFUL`: selects a pre-approved item from `games` matching active language.
   - Other modes: invokes mode-specific prompt enforcing 1–4 sentences, max 1 question, and AI transparency.
8. **Response Validator (`ai/validator.py`)**: Enforces behavioral constraints; triggers **one** targeted regeneration on violation, followed by a safe curated fallback (`ai/fallbacks.py`).
9. **Persistence**: Stores `user` and `assistant` messages (no emotion labels) and updates `session_states`.

## 3. State Lifecycle
- `Welcome -> LISTENING -> Understanding -> (COMFORT | PLAYFUL | GUIDANCE | QUIET)`
- Any state can transition to terminal `SAFETY`. Once `SAFETY` is active in a session, `PATCH /api/session/{id}/preference` blocks switching back to playful or normal modes.
