# Sparsha — AI Mental Wellness Companion

**Sparsha** (స్పర్శ) is a bilingual (**English & Telugu**) AI Mental Wellness Companion built around **Adaptive Conversational Intelligence**: instead of giving uniform motivational replies or unsolicited advice, it determines *how* to respond (`LISTENING`, `COMFORT`, `PLAYFUL`, `GUIDANCE`, `QUIET`, `SAFETY`) before deciding *what* to say.

## Repository Structure

- [`/supabase`](file:///d:/Sparsha/supabase/README.md) — PostgreSQL schema, Row Level Security policies, profile triggers, and 90 curated EN + TE mini-games & jokes.
- [`/backend`](file:///d:/Sparsha/backend/README.md) — Python FastAPI service (Adaptive Companion Engine, bilingual safety screening, JWT verification, provider-agnostic LLM adapter, `pytest` suite, and 30 JSON evaluation scenarios).
- [`/web`](file:///d:/Sparsha/web/README.md) — React + Vite + Tailwind responsive PWA (Web Speech API `en-IN` / `te-IN`, transcript editing before send, glowing voice orb, interactive mini-games, Safety card).
- [`/android`](file:///d:/Sparsha/android/README.md) — Native Kotlin + Jetpack Compose app (`minSdk 26`, MVVM, Hilt, Retrofit/OkHttp, Android `SpeechRecognizer` + `TextToSpeech`, `ACTION_DIAL` crisis card).
- [`/docs`](file:///d:/Sparsha/docs/README.md) — SRS, System Architecture, Test Plan (`TC-01`–`TC-10`), and Privacy Notes.

## Key Innovations & Safeguards
1. **Safety First:** Deterministic English, Telugu, and transliterated Telugu rules + LLM safety classifier screen every message prior to interpretation. Crisis mode (`112`, Tele-MANAS `14416`) is terminal and disables playful UI.
2. **Respects User Boundaries:** Explicit commands (`"just listen"`, `"stop joking"`, `"I need advice"`, `"stop talking"` and Telugu equivalents) deterministically override inferred preferences.
3. **Zero Unsolicited Advice & No Clinical Claims:** Post-generation validator checks every response, triggers 1x regeneration on violations, and falls back to vetted templates.
4. **Live Evaluation Toggle (`FIXED_STYLE=true`):** Easily demo Prototype A (fixed advice style) vs Prototype B (adaptive mode engine).
