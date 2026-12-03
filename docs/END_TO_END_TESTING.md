# CareMind AI — End-to-End Testing Guide

## 1. Environment Variables
Create `backend/.env` from `backend/.env.example`:
```env
DATABASE_URL=sqlite:///./caremind.db
FRONTEND_ORIGIN=http://localhost:3000
APP_ENV=development
GEMINI_API_KEY=your-real-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_TIMEOUT_SECONDS=30
```
Create `frontend/.env.local` from `frontend/.env.example`:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
```

## 2. Start Backend & Frontend
- **Backend:**
  ```powershell
  cd D:\AI\caremind-ai\backend
  .\.venv\Scripts\Activate.ps1
  python -m uvicorn app.main:app --reload
  ```
- **Frontend:**
  ```powershell
  cd D:\AI\caremind-ai\frontend
  npm run dev
  ```

## 3. Manual End-to-End Checklist
1. Open `http://localhost:3000` and verify **Overview** loads 3 patients and 22 care tips.
2. Go to **Patient Explorer**, click a patient, and click **Analyze Profile** (tests Gemini analysis, Phase 6 guardrails, SQLite persistence, and observability logging).
3. Go to **Recommendation Studio**, click **Index Care Tips** (tests `gemini-embedding-001` document embeddings; clicking again should skip unchanged tips).
4. Click **Retrieve Relevant Tips** (tests `RETRIEVAL_QUERY` embedding + cosine similarity).
5. Click **Generate Recommendations** (tests deterministic eligibility filtering, excluded tips, missing-info warnings, and weighted ranking).
6. Go to **Evaluation Lab**, click **Run Evaluation** (recommendation evaluation), **Run LLM Evaluation** (guardrail/groundedness evaluation), and **Refresh** under **AI Operations Observability**.

## 4. Common Errors & Solutions
- **`503 Service Unavailable`:** `GEMINI_API_KEY` is missing in `backend/.env`.
- **`502 Bad Gateway`:** Invalid API key, unavailable model, or upstream Gemini error.
- **`422 Unprocessable Content`:** Output rejected by deterministic guardrails (ungrounded or prohibited claim).
- **`409 Conflict` on retrieval/recommend:** Care tips have not been indexed yet—click **Index Care Tips** first.

7. Go to **AI Playground** (Voice Assistant), select a patient, click **Start Recording** (or type a Hinglish message like `"Mujhe walking tips chahiye"`), and test **emergency escalation** with `"I have chest pain and left arm numbness"`.
