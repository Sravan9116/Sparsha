# Sparsha Web PWA

Responsive React + Vite + Tailwind CSS progressive web app for **Sparsha**, featuring Supabase Email Authentication (Sign Up with strong password rules/generator, real email verification, Sign In, Forgot/Reset Password, protected routes), bilingual voice & text (`en-IN` and `te-IN`), transcript editing before send, an iridescent glass orb interface, Brain-Out-style mini-games, and a persistent Safety Help Card.

## Local Setup

```powershell
cd d:\Sparsha\web
Copy-Item .env.example .env
# Fill in VITE_API_BASE_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

## Production Build & Vercel Deploy

```powershell
npm run build
```

`vercel.json` is pre-configured for SPA routing and strict security headers. Set `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in Vercel Environment Variables.
