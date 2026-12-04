# Software Requirements Specification (SRS) — Sparsha

## 1. Purpose & Scope
**Sparsha** is an AI Mental Wellness Companion designed to provide basic emotional support, respectful listening, light mood-lifting mini-games, and verified wellness/crisis resources in **English** and **Telugu**.

**Explicit Non-Goals:** Sparsha is **not** a clinical therapist, diagnostic tool, voice emotion detector, long-term memory assistant, or gamified habit/streak engine.

## 2. Functional Requirements

| ID | Requirement | Priority |
| :--- | :--- | :--- |
| **FR-01** | **Verified Email Authentication:** Public landing page is browsable unauthenticated; all chat, history, mini-games, preferences, and profile features require verified Supabase Auth email/password login with email confirmation, strong password enforcement, and password recovery. | Must |
| **FR-02** | **Adaptive Mode Engine:** Every turn passes through `SAFETY` screening, strict-JSON LLM interpretation, deterministic mode selection (`SAFETY > explicit command > QUIET > GUIDANCE > LISTENING > PLAYFUL > COMFORT > NORMAL`), mode-specific generation, and validation. | Must |
| **FR-03** | **Explicit Command Override:** Phrases like `"just listen"`, `"stop joking"`, `"make me laugh"`, `"I need advice"`, `"stop talking"` (and Telugu/Tenglish equivalents) override inferred preferences immediately. | Must |
| **FR-04** | **Bilingual Voice & Text:** Support `en-IN` and `te-IN` STT/TTS on Web and Android, with **transcript editing before send** and an always-visible text composer. | Must |
| **FR-05** | **Curated Mini-Games:** In `PLAYFUL` mode, fetch pre-approved `would_you_rather`, `emoji_guess`, `riddle`, or `joke` entries from Supabase `games`; the LLM never invents games. | Must |
| **FR-06** | **Post-Generation Validation:** Block unsolicited advice (`advice_allowed=false`), humor after rejection, sarcasm, clinical diagnoses, unsafe instructions, and human/emergency-calling claims; regenerate once, then fall back safely. | Must |
| **FR-07** | **Crisis Safety Flow:** Detect immediate self-harm risk in EN, Telugu, and transliterated Telugu prior to LLM inference; display persistent **Get Help Now** card (`112`, Tele-MANAS `14416`), disclose AI limitations, and disable playful UI. | Must |
| **FR-08** | **Privacy Controls:** Provide one-tap `"Delete my session"` and `"Delete all my data"` endpoints and UI buttons. | Must |
| **FR-09** | **Evaluation Comparison Flag:** Support `FIXED_STYLE=true` to toggle Prototype A (fixed style) vs Prototype B (adaptive mode engine) live. | Should |

## 3. Non-Functional Requirements
- **Security:** Supabase JWT verified on every API endpoint; Row Level Security enforced; `SUPABASE_SERVICE_ROLE_KEY` and `LLM_API_KEY` reside exclusively on the backend.
- **Reliability:** Graceful degradation to safe mode-specific templates if the LLM times out or fails; never crashes `/api/chat`.
- **Accessibility & UX:** 360px-to-desktop responsive Web layout, large touch targets, `prefers-reduced-motion` support, text alternatives for all voice features, and non-clinical calm palette.
