# Sparsha — AI Mental Wellness Companion: Master Engineering Plan

> **Problem Statement:** *"AI Mental Wellness Chatbot – provide basic emotional support and wellness resources"*  
> **Core Innovation:** **Adaptive Conversational Intelligence** — deciding *how* to respond (mode selection + guardrails) before deciding *what* to say.

---

## 1. Product Vision & Guardrails

**Sparsha** (స్పర్శ — "gentle touch / connection") is a bilingual (**English + Telugu**) AI mental wellness companion designed like a thoughtful, attentive friend—not a therapist, motivational speaker, or habit-streak tracker.

### Non-Negotiable Behavioral Rules
1. **Transparency:** Always clear that Sparsha is an AI companion. Never claim human feelings, lived experience, or clinical credentials.
2. **No Unsolicited Advice:** Listen and validate first. Offer practical suggestions (`GUIDANCE`) **only** when explicitly requested or after asking permission.
3. **Laughing ≠ Recovery:** Humour and mini-games live inside `PLAYFUL` mode as a gentle breather; always ask before transitioning back to problem-solving or sensitive topics.
4. **Short, Human-Paced Replies:** 1–4 sentences max, at most **one** question per reply, tentative emotion reflection (never diagnostic, never permanently stored).
5. **Absolute Safety Precedence:** Safety screening runs **before** all other AI steps. Never joke, play games, or claim to contact emergency services directly.
6. **Privacy First:** No raw audio storage, no `localStorage` message persistence, no training on user data, anonymous guest sign-in by default, and one-tap session / full-data deletion.

---

## 2. Repository & Deliverable Structure

```text
d:\Sparsha/
├── PLAN.md                          # This engineering plan
├── README.md                        # Top-level overview & quickstart
├── supabase/
│   ├── migrations/
│   │   ├── 001_schema.sql           # profiles, sessions, messages, session_states, games
│   │   ├── 002_rls.sql              # Row Level Security policies + auth profile trigger
│   │   └── 003_seed_games.sql       # 90 curated EN + TE games & jokes (approved)
│   └── README.md
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI entrypoint, CORS, exception handlers
│   │   ├── config/
│   │   │   ├── settings.py          # Pydantic settings (FIXED_STYLE, LLM_*, SUPABASE_*)
│   │   │   └── crisis_resources.py  # Single editable config (112, Tele-MANAS 14416)
│   │   ├── db/
│   │   │   ├── supabase_client.py   # Async httpx Supabase REST & Auth client
│   │   │   └── repositories.py      # Session, Message, State, Profile, Game data access
│   │   ├── llm/
│   │   │   └── provider.py          # Provider-agnostic adapter (Gemini default + OpenAI-compat)
│   │   ├── safety/
│   │   │   ├── rules.py             # Deterministic EN + TE + Tenglish safety screening
│   │   │   ├── classifier.py        # LLM safety classifier (with safe timeout fallback)
│   │   │   └── responses.py         # Calm EN + TE safety responses & help card payloads
│   │   ├── games/
│   │   │   └── library.py           # Curated DB/fallback random game & joke retriever
│   │   ├── ai/
│   │   │   ├── prompts.py           # Mode-specific & Prototype-A prompts (EN + TE)
│   │   │   ├── interpreter.py       # Strict JSON intent/preference interpreter
│   │   │   ├── mode_selector.py     # Deterministic priority state machine
│   │   │   ├── generator.py         # Mode-aware response / game orchestrator
│   │   │   ├── validator.py         # Post-generation guardrail validator + 1x regen + fallback
│   │   │   └── engine.py            # End-to-end Adaptive Companion pipeline
│   │   └── api/
│   │       ├── deps.py              # Supabase JWT verification (JWKS + HS256 + auth fallback)
│   │       ├── schemas.py           # Pydantic request/response contracts
│   │       ├── routes_health.py     # GET /api/health
│   │       ├── routes_session.py    # POST/DELETE /api/session, PATCH preference, GET messages
│   │       ├── routes_chat.py       # POST /api/chat
│   │       ├── routes_games.py      # GET /api/games/random
│   │       └── routes_user.py       # GET/PATCH /api/me/profile, DELETE /api/me/data
│   ├── tests/                       # pytest suite (TC-01 to TC-10 + unit & API tests)
│   ├── scenarios/                   # 30 JSON evaluation scenarios (EN, TE, Tenglish, edge cases)
│   ├── requirements.txt
│   ├── .env.example
│   └── README.md
├── web/                             # React + Vite + Tailwind CSS PWA
│   ├── public/                      # PWA icons & manifest assets
│   ├── src/
│   │   ├── api/                     # Backend HTTP client with JWT injection
│   │   ├── auth/                    # Supabase anonymous + email auth context
│   │   ├── speech/                  # Web Speech API (en-IN / te-IN) + speechSynthesis
│   │   ├── components/              # GlowingOrb, ChatBubble, ModePill, SafetyCard, MiniGameCard
│   │   ├── screens/                 # Home, Conversation, PlayfulGame, Safety, Settings
│   │   ├── i18n/                    # English & Telugu UI strings
│   │   └── App.tsx
│   ├── index.html
│   ├── tailwind.config.ts
│   ├── vite.config.ts               # vite-plugin-pwa configuration
│   ├── vercel.json
│   └── .env.example
├── android/                         # Native Kotlin + Jetpack Compose app (minSdk 26)
│   ├── app/
│   │   ├── build.gradle.kts
│   │   └── src/main/
│   │       ├── AndroidManifest.xml  # RECORD_AUDIO, INTERNET; no auto-call permission
│   │       └── java/com/sparsha/app/
│   │           ├── di/              # Hilt modules (Retrofit, Auth, Speech)
│   │           ├── data/            # API, Auth interceptor, DTOs, Crisis resources
│   │           ├── speech/          # SpeechRecognizer (en-IN/te-IN) + TextToSpeech
│   │           ├── ui/theme/        # Palette tokens + typography
│   │           ├── ui/components/   # Canvas GlowingOrb, ModeSheet, SafetyCard, GameCards
│   │           ├── ui/screens/      # Home, Conversation, Playful, Settings
│   │           └── ui/viewmodel/    # MVVM StateFlow viewmodels
│   ├── build.gradle.kts
│   ├── settings.gradle.kts
│   └── README.md
└── docs/
    ├── README.md
    ├── SRS.md
    ├── ARCHITECTURE.md
    ├── TEST_PLAN.md
    └── PRIVACY.md
```

---

## 3. Adaptive Companion Engine & State Machine

### Single Source of Truth Modes
`LISTENING`, `COMFORT`, `PLAYFUL`, `GUIDANCE`, `QUIET`, `SAFETY`, `NORMAL` (fallback / Prototype A mode).

### Deterministic Priority Order (`ai/mode_selector.py`)
1. `SAFETY` (safety rules OR LLM classifier OR `requires_safety_review` OR already in terminal `SAFETY` state)
2. Explicit user command (English, Telugu, and transliterated Telugu overrides)
3. `QUIET` (`interaction_preference == "wants_space"`)
4. `GUIDANCE` (`interaction_preference == "wants_advice"`)
5. `LISTENING` (`interaction_preference == "wants_to_vent"`)
6. `PLAYFUL` (`interaction_preference == "welcomes_humor"` AND `not humor_rejected` AND `humor_enabled`)
7. `COMFORT` (needs acknowledgment / emotional heaviness without advice request)
8. `NORMAL` (fallback / casual neutral greeting)

### Per-Message Processing Pipeline
1. Receive `{session_id, message, language, input_type}` (after client-side STT + optional user transcript edit).
2. Load last ~10 messages + `session_states` + `profiles` (`humor_enabled`, `preferred_language`).
3. **Safety Screen First:**
   - Run `safety/rules.py` (EN + Telugu + Tenglish patterns). If `high` → immediate `SAFETY` flow, skip LLM.
   - Otherwise run `safety/classifier.py`. If `high` → immediate `SAFETY` flow, skip interpretation/generation.
4. *(If `FIXED_STYLE=true` — Prototype A Evaluation Flag)*: Bypass interpreter/mode_selector/games and generate a single generic supportive-advice response (`mode="NORMAL"`), still respecting safety screening.
5. **Interpret (`ai/interpreter.py`):** Strict JSON `{intent, expressed_emotion, interaction_preference, suggested_mode, humor_allowed, advice_allowed, requires_safety_review}`. Note: `expressed_emotion` is ephemeral and never persisted.
6. **Select Mode (`ai/mode_selector.py`):** Apply deterministic priority order + explicit commands + `humor_rejected` persistence.
7. **Generate (`ai/generator.py`):**
   - In `PLAYFUL`: fetch an approved item from `games/library.py` (`would_you_rather`, `emoji_guess`, `riddle`, or `joke`) in the active language; LLM does **not** invent games.
   - In other modes: generate 1–4 sentence reply using mode-specific prompt (`ai/prompts.py`).
8. **Validate (`ai/validator.py`):** Enforce no unsolicited advice when `advice_allowed=false`, no humor after rejection or in non-playful modes, no sarcasm/mockery, no clinical diagnoses, no human/emergency-calling claims, max 4 sentences & max 1 question. Regenerate **once** on violation; fall back to curated safe template if second attempt fails.
9. Persist user + assistant messages (without emotion labels) and update `session_states`; return `{reply, mode, game, safety_level, show_help_card, crisis_resources}`.

---

## 4. Database Schema & RLS (`/supabase`)

| Table | Key Columns | RLS Policy |
| :--- | :--- | :--- |
| `profiles` | `id (PK -> auth.users)`, `preferred_language`, `humor_enabled`, `voice_pref`, `created_at` | `auth.uid() = id` (CRUD) |
| `sessions` | `id (PK)`, `user_id (FK -> profiles.id)`, `created_at`, `ended_at` | `auth.uid() = user_id` (CRUD) |
| `messages` | `id (PK)`, `session_id (FK -> sessions.id)`, `role`, `content`, `mode`, `created_at` | Session owner via `EXISTS` on `sessions` (CRUD) |
| `session_states` | `session_id (PK/FK -> sessions.id)`, `current_mode`, `interaction_preference`, `humor_rejected`, `updated_at` | Session owner via `EXISTS` on `sessions` (CRUD) |
| `games` | `id (PK)`, `game_type`, `language`, `content (jsonb)`, `is_approved`, `created_at` | `SELECT` for `authenticated` where `is_approved = true` |

**Seed Volume:** 90 curated, culturally respectful items (`10 EN + 10 TE` Would You Rather, `10 EN + 10 TE` Emoji Guess, `10 EN + 10 TE` Riddles, `15 EN + 15 TE` Jokes).

---

## 5. UX, Palette & Cross-Client Design

### Color System & Visual Identity
We combine the calm warm palette tokens with translucent glassmorphism and an animated iridescent voice orb:
- **Main Background:** Warm Ivory `#FAF7F2` with soft ambient pastel radial washes (subtle Dusty Rose / lavender-teal halo behind the glass orb)
- **Cards & Panels:** Mocha Cream `#E8DCC6` (with translucent glass surface variant for AI bubbles and overlays)
- **Primary Buttons:** Deep Burgundy `#722F37` (Hover: Warm Taupe `#8B7765`)
- **Secondary Highlights & User Bubbles:** Dusty Rose `#D9A5A5`
- **Calm / Positive Mode Indicators:** Soft Sage `#A8B5A0`
- **Main Text:** Espresso Charcoal `#302A29`
- **Borders & Dividers:** Cosmic Latte `#B7A89A`

### Accessibility & Voice Resiliency
- **Bilingual Voice (`en-IN`, `te-IN`)**: Web Speech API on Web, `SpeechRecognizer` + `TextToSpeech` on Android.
- **Transcript Edit-Before-Send**: Voice transcription lands in an editable draft box before submitting so Telugu STT inaccuracies are effortlessly fixed.
- **Zero-Dead-End Text Fallback**: Text input is always visible alongside the orb mic, with automatic fallback if speech APIs or mic permissions are unavailable.
- **Reduced Motion**: Respect `prefers-reduced-motion` on Web and system animator scale on Android.

---

## 6. Phased Execution & Verification Plan

### Phase 1 — Supabase + FastAPI Backend + Tests + Docs
- Create `/supabase/migrations` (`001_schema.sql`, `002_rls.sql`, `003_seed_games.sql`).
- Build modular `/backend` (`config/`, `db/`, `llm/`, `safety/`, `games/`, `ai/`, `api/`).
- Write `pytest` tests covering **TC-01 to TC-10**, validator rules, safety rules (EN/TE/Tenglish), and `FIXED_STYLE=true`.
- Author `/scenarios/` (30 JSON evaluation cases) and `/docs/` (`SRS.md`, `ARCHITECTURE.md`, `TEST_PLAN.md`, `PRIVACY.md`, `README.md`).
- **Verification Gate:** `pytest -v` passes 100%, FastAPI boots cleanly, `/api/health` + curl smoke tests verified.

### Phase 2 — React + Vite + Tailwind PWA (`/web`)
- Scaffold Vite React TS + Tailwind + `vite-plugin-pwa` + `vercel.json`.
- Implement Supabase anonymous + optional email auth, JWT API client, Web Speech STT/TTS (`en-IN` / `te-IN`), and all 5 screens (Home, Conversation, Playful Mini-Games, Safety Card, Settings).
- **Verification Gate:** `npm run build` succeeds with zero TypeScript/Vite errors; PWA manifest builds; interactive flow verified in browser across mobile (360px) and desktop viewports.

### Phase 3 — Native Android App (`/android`)
- Build Kotlin + Jetpack Compose + Hilt + Material 3 + Retrofit/OkHttp project targeting `minSdk 26`.
- Mirror all 5 screens, Compose `Canvas` glowing orb, `SpeechRecognizer`/`TextToSpeech` (`en-IN`, `te-IN`), `ACTION_DIAL` crisis card (`112`, `14416`), and `BuildConfig.BASE_URL`.
- **Verification Gate:** `./gradlew assembleDebug` succeeds cleanly; README documents emulator (`10.0.2.2:8000`) and physical device testing.

---

## 7. Pre-Execution Checks & Open Decisions
1. **Visual Palette Harmonization:** Confirm combining the 8 warm hex tokens (`#FAF7F2`, `#E8DCC6`, `#722F37`, `#D9A5A5`, `#A8B5A0`, `#302A29`, `#B7A89A`) with glassmorphism and the pastel glowing orb, vs strictly matching the cool pink/lavender reference screenshots.
2. **Product Name:** Confirm using **Sparsha** (matching the repository name) as the companion's display name.
3. **Crisis Numbers:** Defaulting `config/crisis_resources.py` to India `112` (Emergency) and `14416` (Tele-MANAS), editable in one file before live demo.
