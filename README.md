# CareMind AI

CareMind AI is a portfolio and learning prototype for a safety-aware healthcare education system. Phase 1 provides a Next.js dashboard, a FastAPI backend, SQLite persistence, synthetic patient profiles, and educational care tip data. It is not clinically validated and does not provide medical advice.

## Current phase

The dashboard displays API-backed counts and offers patient and care tip browsing. Recommendation generation, safety exclusions, Gemini, embeddings, retrieval, ranking, and evaluation are future phases. Recommendation and exclusion totals are shown as zero because those functions have not been implemented.

## Requirements

- Node.js 20.9 or newer and npm
- Python 3.11 or newer

## Run locally

Open two terminals from the project root.

### 1. Start the backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn app.main:app --reload
```

The API is at `http://localhost:8000`; interactive documentation is at `http://localhost:8000/docs`. The first startup creates `backend/caremind.db` and seeds 3 synthetic patients and 22 synthetic educational tips. The `.env` file is local and ignored by Git.

### 2. Start the frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. If the API uses a different address, set `NEXT_PUBLIC_API_BASE_URL` in `frontend/.env.local`.

## API endpoints

Base path: `/api/v1`

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | API health status |
| GET | `/patients` | List patient profiles |
| POST | `/patients` | Create a patient profile |
| GET | `/patients/{patient_id}` | Read one profile |
| PATCH | `/patients/{patient_id}` | Update selected profile fields |
| DELETE | `/patients/{patient_id}` | Delete a profile |
| GET | `/care-tips` | List care tips; optional `category` filter |
| GET | `/care-tips/{tip_id}` | Read one care tip |

## Verify

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
```

```powershell
cd frontend
npm run lint
npm run build
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the component structure and [docs/LEARNING_NOTES.md](docs/LEARNING_NOTES.md) for beginner-friendly explanations of the data flow and technologies.
