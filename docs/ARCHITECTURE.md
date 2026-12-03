# CareMind AI architecture (Phase 1)

CareMind AI is split into two applications. The Next.js app owns the user interface, and the FastAPI app owns data validation, business rules, and persistence. The browser calls the backend over HTTP; the browser never connects to SQLite directly.

```text
Browser (Next.js / React)
  └── src/lib/api.ts ── HTTP / JSON ──> FastAPI routes (/api/v1)
                                         └── services
                                              └── repositories
                                                   └── SQLAlchemy models ──> SQLite
```

## Backend layers

- `app/api/routes.py` declares HTTP endpoints, status codes, and request/response schemas.
- `app/schemas/` uses Pydantic to validate input and shape output. Invalid ages or missing required fields receive a 422 response.
- `app/services/` holds application operations and translates missing records into clear 404 errors.
- `app/repositories/` contains database query and persistence operations.
- `app/models/` describes the tables and columns SQLAlchemy maps to SQLite.
- `app/data/seed.py` inserts clearly synthetic sample profiles and educational tips when the database is empty. Startup does not duplicate seed data.
- `app/core/` contains settings, database setup, and the request-scoped database session dependency.

The database is created at startup from the model metadata for this learning prototype. A migration tool is not needed for this first phase; schema migrations should be added before evolving a shared or deployed database.

## Frontend

`src/app/page.tsx` contains the interactive dashboard and its six navigation views. `src/lib/api.ts` is the single place where API requests and TypeScript response types live. The API base URL can be configured with `NEXT_PUBLIC_API_BASE_URL`; its local default points to the FastAPI development server.

The recommendation activity view intentionally shows an empty state. Recommendation totals and safety exclusions stay at zero because those features do not exist yet. The patient and care tip counts come from the API's seeded demo data.

## Safety and scope

All included profiles are fabricated. Care tips are short educational demo content, not validated medical guidance. Phase 1 does not call a language model, generate recommendations, rank content, run embeddings, or make clinical decisions. CORS is limited to the configured frontend origin for local development.


---

## Phase 2: Gemini-Powered Patient Profile Intelligence

Phase 2 adds structured patient profile analysis powered by Google's Gemini API (`google-genai` SDK) while keeping all Phase 1 CRUD and dashboard behavior intact.

### AI Data Flow

```text
Next.js (PatientAnalysisPanel)
  │  POST /api/v1/patients/{id}/analyze
  ▼
FastAPI Route (backend/app/api/routes.py)
  │
  ▼
PatientAnalysisService (backend/app/services/patient_analyses.py)
  ├─► PatientRepository.get() ──► 404 if patient missing (Gemini is never called)
  ├─► _snapshot_patient() + build_patient_profile_prompt()
  ├─► GeminiClient.analyze_patient_profile() (backend/app/services/gemini_client.py)
  │     └─► google-genai SDK (response_mime_type="application/json",
  │                         response_schema=PatientAnalysisStructured)
  │     └─► Pydantic validation (PatientAnalysisStructured.model_validate_json)
  └─► PatientAnalysisRepository.create() ──► SQLite (patient_analyses table)
```

### Key Design Decisions
- **Backend-only API key:** `GEMINI_API_KEY` is read exclusively by `Settings` in `backend/app/core/config.py` and never exposed to Next.js or logged in errors.
- **Versioned prompts:** `backend/app/prompts/patient_analysis.py` separates `SYSTEM_INSTRUCTIONS` from `build_patient_profile_prompt()` and tags every saved analysis with `PROMPT_VERSION = "patient_profile_analysis_v1"`.
- **Traceability:** `PatientAnalysis` stores `profile_snapshot`, `prompt_version`, `model_name`, and `created_at` in `patient_analyses` without modifying the `patients` table.


---

## Phase 3: Semantic Search and Embeddings

Phase 3 adds semantic retrieval of educational care tips using Gemini embeddings (`gemini-embedding-001`) and cosine similarity, without implementing final recommendation ranking or clinical eligibility decisions.

### Semantic Retrieval Data Flow

```text
1. Indexing (on-demand via POST /api/v1/care-tips/index-embeddings)
   CareTipIndexingService
     ├─► CareTipRepository.list()
     ├─► Computes SHA-256 content_hash of tip text
     ├─► Skips if model_name, embedding_version, and content_hash match
     └─► GeminiEmbeddingClient.embed_text(task_type="RETRIEVAL_DOCUMENT")
           └─► CareTipEmbeddingRepository.upsert() ──► care_tip_embeddings (SQLite)

2. Retrieval (POST /api/v1/patients/{patient_id}/retrieve-tips)
   SemanticRetrievalService
     ├─► PatientAnalysisRepository.get_latest_by_patient() (404 if missing)
     ├─► build_patient_search_context() (from Phase 2 structured insights)
     ├─► GeminiEmbeddingClient.embed_text(task_type="RETRIEVAL_QUERY")
     ├─► cosine_similarity(query_vector, stored_tip_vector)
     └─► Returns top_k candidates sorted by similarity_score (descending)
```


---

## Phase 4: Deterministic Eligibility and Personalized Ranking

Phase 4 adds deterministic eligibility filtering and transparent, weighted ranking on top of Phase 3 semantic retrieval.

### Pipeline Flow

```text
POST /api/v1/patients/{patient_id}/recommend
  │
  ▼
RecommendationService (backend/app/services/recommendation.py)
  ├─► SemanticRetrievalService.retrieve_tips(candidate_pool_size)
  ├─► EligibilityService.evaluate(patient, tip)
  │     ├─► Language mismatch, contraindication conflict, restriction conflict, content_status
  │     └─► Excluded tips ──► excluded_tips[] (never passed to RankingService)
  └─► RankingService.score(patient, tip, similarity_score)
        └─► Weighted sum: similarity (0.65) + preference_goal (0.20) + condition_match (0.15)
              └─► Sorted descending ──► eligible_tips[:top_k]
```


---

## Phase 5: Evaluation Lab and Recommendation Quality Measurement

Phase 5 adds an offline evaluation framework (`POST /api/v1/evaluation/run`) comparing the CareMind pipeline against a seeded random baseline on the exact same eligible candidate pools.

### Evaluation Flow
- `EVALUATION_CASES` (`backend/app/data/evaluation_dataset.py`, `eval_dataset_v1`) defines 4 synthetic cases with manually authored relevance grades.
- `EvaluationService.run()` (`backend/app/services/evaluation.py`) filters `CareTip`s through `EligibilityService`, scores eligible candidates with `RankingService` + deterministic offline token-overlap similarity, and compares against `random.Random(random_seed)`.
- Computes `Precision@K`, `Recall@K`, `NDCG@K`, `Coverage`, and `Safety Exclusion Violations`.


---

## Phase 6: LLM Evaluation, Guardrails, and Observability

Phase 6 adds deterministic post-LLM guardrails, privacy-safe AI operation observability, and an offline/mockable LLM evaluation suite.

### Components Added
- **Guardrails (`backend/app/services/guardrails.py`):** `GuardrailService.validate()` verifies evidence groundedness against `profile_snapshot` and blocks invented clinical claims (`prescribe`, `dosage`, `diagnosed with`, `allergic to`) before saving to SQLite.
- **Observability (`backend/app/models/ai_operation_log.py`, `backend/app/services/observability.py`):** `AIOperationLog` records `operation_name`, `model_name`, `prompt_version`, `duration_ms`, `status`, `error_category`, `input_tokens`, `output_tokens`, and `guardrail_passed` without storing raw prompts, patient profiles, or API keys.
- **LLM Evaluation (`backend/app/services/llm_evaluation.py`):** `LLMEvaluationService.run()` evaluates `llm_eval_v1` (5 synthetic cases) for schema validity, evidence support, unsupported claims, and guardrail rejections.


---

## Phase 8: Hinglish Voice AI and Conversational Follow-ups

Phase 8 adds a **Push-to-Talk** Hinglish voice and conversational follow-up assistant:
- **STT:** Browser `MediaRecorder` → `POST /api/v1/voice/transcribe` → Gemini multimodal (`types.Part.from_bytes`).
- **Emergency Escalation (`backend/app/services/emergency_escalation.py`):** Deterministic rules run *before* Gemini and immediately escalate urgent symptoms (e.g., chest pain + left-arm numbness, severe breathing difficulty) to **112**.
- **Conversation & Guardrails (`backend/app/services/voice_conversation.py`, `conversation_guardrails.py`):** Uses controlled backend tools (`get_patient_context`, `get_eligible_care_tips`, `get_app_capabilities`), persists `ConversationTurn` per patient, and blocks false human/doctor, WhatsApp, or pricing claims.
- **TTS:** Browser Web Speech API (`window.speechSynthesis`).
