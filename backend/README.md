# Sparsha Backend (FastAPI)

Python FastAPI service powering Sparsha's **Adaptive Companion Engine**, bilingual safety screening (English + Telugu + transliterated Telugu), Supabase JWT verification, and curated mini-games library.

## Local Setup

```powershell
cd d:\Sparsha\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env with your SUPABASE_* and LLM_* values
uvicorn app.main:app --reload --port 8000
```

## Running Tests

```powershell
cd d:\Sparsha\backend
.\.venv\Scripts\python.exe -m pytest -v
```

## Live Evaluation Toggle (`FIXED_STYLE`)
Set `FIXED_STYLE=true` in `.env` to run **Prototype A** (fixed uniform advice-giving prompt, still keeping safety screening active) and compare against `FIXED_STYLE=false` (**Prototype B**, full Adaptive Companion Engine).

## API Verification (`curl` Examples)

Set your verified Supabase user JWT (`$TOKEN`) from an email/password sign-in:

```powershell
$TOKEN = "<your-supabase-user-jwt>"
$BASE = "http://127.0.0.1:8000"

# 1. Health Check (public)
curl.exe -s "$BASE/api/health"

# 2. List User Sessions (chat history)
curl.exe -s "$BASE/api/sessions" -H "Authorization: Bearer $TOKEN"

# 3. Create Session
curl.exe -s -X POST "$BASE/api/session" `
  -H "Authorization: Bearer $TOKEN" `
  -H "Content-Type: application/json" `
  -d '{"language":"en","humor_enabled":true}'

# 3. Chat Turn
$SID = "<session_id>"
curl.exe -s -X POST "$BASE/api/chat" `
  -H "Authorization: Bearer $TOKEN" `
  -H "Content-Type: application/json" `
  -d "{\"session_id\":\"$SID\",\"message\":\"I had a terrible day\",\"language\":\"en\",\"input_type\":\"text\"}"

# 4. Manual Mode / Preference Switch
curl.exe -s -X PATCH "$BASE/api/session/$SID/preference" `
  -H "Authorization: Bearer $TOKEN" `
  -H "Content-Type: application/json" `
  -d '{"mode":"PLAYFUL"}'

# 5. Fetch Session History
curl.exe -s "$BASE/api/session/$SID/messages" `
  -H "Authorization: Bearer $TOKEN"

# 6. Random Approved Game / Joke
curl.exe -s "$BASE/api/games/random?type=riddle&language=te" `
  -H "Authorization: Bearer $TOKEN"

# 7. Profile Read & Update
curl.exe -s "$BASE/api/me/profile" -H "Authorization: Bearer $TOKEN"
curl.exe -s -X PATCH "$BASE/api/me/profile" `
  -H "Authorization: Bearer $TOKEN" `
  -H "Content-Type: application/json" `
  -d '{"preferred_language":"te","humor_enabled":true}'

# 8. Delete Session
curl.exe -s -X DELETE "$BASE/api/session/$SID" `
  -H "Authorization: Bearer $TOKEN"

# 9. Delete All User Data
curl.exe -s -X DELETE "$BASE/api/me/data" `
  -H "Authorization: Bearer $TOKEN"
```
