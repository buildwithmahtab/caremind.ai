# Learning notes

These notes describe how the Phase 1 foundation works. The project is a learning prototype, not a clinically validated product.

## Technologies in this project

- **Next.js** is the React framework for the web application. The App Router organizes the application around routes and layouts.
- **React** builds the page from components. State and effects are used for interactive navigation, filters, loading, and API data.
- **TypeScript** checks that frontend code uses expected data shapes, which helps catch mistakes while editing.
- **Tailwind CSS** provides utility classes. The dashboard also uses a small amount of application CSS to control its layout and visual style.
- **shadcn/ui** provides reusable interface components that live in this repository and can be customized.
- **Lucide React** provides consistent interface icons. **Recharts** draws the empty recommendation activity chart area.
- **FastAPI** turns Python functions into HTTP endpoints and provides interactive API documentation.
- **Pydantic** validates incoming JSON and formats outgoing data. For example, a patient age outside the allowed range is rejected before it reaches database code.
- **SQLAlchemy** maps Python model classes to database tables and provides database queries.
- **SQLite** stores local prototype data in one file, so no database server is needed to get started.
- **Pytest** runs small automated checks against the API using a temporary in-memory database.

## How the applications communicate

The browser calls the centralized client in `frontend/src/lib/api.ts`. It sends HTTP requests to FastAPI and receives JSON. The client reads its base URL from `NEXT_PUBLIC_API_BASE_URL`, with a local development default. API keys do not belong in the browser; this phase does not use external AI credentials.

## What is an API endpoint?

An endpoint is a URL and HTTP method that performs one operation. For example, `GET /api/v1/patients` asks the backend for patient profiles. `POST /api/v1/patients` submits a new profile. `PATCH` changes selected fields, and `DELETE` removes a profile. The HTTP status code says what happened: 200 means success, 201 means a record was created, 204 means a delete completed without a response body, 404 means the record was missing, and 422 means the request did not pass validation.

## What is a database model?

A database model is a Python class that describes a database table. `Patient` describes patient profile columns; list and dictionary fields are stored as JSON in SQLite. SQLAlchemy uses the model to create tables and turn Python objects into database rows.

## Request validation

Routes declare Pydantic schemas for their input and output. A schema defines required fields, types, and limits. FastAPI checks request JSON against the input schema before calling the route function. If the data is invalid, FastAPI returns a structured 422 error and skips the service and repository work.

## Data flow through the application

For a patient list request, the browser calls `api.patients.list()`. FastAPI matches the URL to a route. The route gets a short-lived database session and calls the service. The service delegates data access to the repository. The repository asks SQLAlchemy to query the `patients` table. The route returns the model objects, and Pydantic serializes them into JSON for the browser. Startup creates missing tables and seeds the demo records only when each table is empty.

## Why the layers are separate

Each layer has one job. Routes explain the HTTP interface. Schemas define safe data shapes. Services coordinate an operation and its errors. Repositories contain database access. Models describe stored data. This structure makes it easier to learn and change one part without placing SQL queries, validation, and page code in the same file.

## Phase boundary

The recommendation, evaluation, and AI areas are navigable placeholders. The application does not yet use Gemini, embeddings, retrieval, ranking, or patient memory updates. Those components should be implemented only after the data and API foundation is understood and reviewed.


---

## Phase 2 Learning Notes: Gemini & Structured Outputs

### 1. What is an LLM?
A **Large Language Model (LLM)** is a neural network trained on vast amounts of text to understand and generate human language. In CareMind AI, we use it for **information extraction and classification**—turning a patient's profile into structured personalization signals.

### 2. What is Gemini?
**Gemini** is Google's family of multimodal AI models. We access it from Python using the official `google-genai` SDK (`from google import genai`) in `backend/app/services/gemini_client.py`.

### 3. What is an API key?
An **API key** is a secret token (`GEMINI_API_KEY` in `backend/.env`) that authenticates our backend to Google's servers. It must **never** be placed in `frontend/` code because anything in Next.js client code is visible in the user's browser.

### 4. How does our application communicate with Gemini?
`GeminiClient.analyze_patient_profile()` in `backend/app/services/gemini_client.py` creates a `genai.Client(api_key=self.api_key, ...)` and calls `client.models.generate_content(...)` with our model ID (`settings.gemini_model`), system instructions, user prompt, and Pydantic schema.

### 5. What is prompt engineering?
**Prompt engineering** is designing clear, unambiguous instructions so an LLM produces accurate, safe, and consistent outputs. In `backend/app/prompts/patient_analysis.py`, we version our prompt (`PROMPT_VERSION = "patient_profile_analysis_v1"`) so we can track which prompt produced each saved analysis.

### 6. What is a system prompt?
The **system prompt** (`SYSTEM_INSTRUCTIONS` in `backend/app/prompts/patient_analysis.py`) sets the model's role and strict rules—for example: *"Use only information explicitly supported by the profile"*, *"Do not diagnose medical conditions"*, and *"Do not invent patient information"*.

### 7. What is a user prompt?
The **user prompt** (`build_patient_profile_prompt(profile_snapshot)`) contains the actual data for the current request—the JSON snapshot of the synthetic patient's profile.

### 8. What are structured outputs?
Instead of free-form paragraphs, **structured outputs** force the LLM to return valid JSON matching a strict schema. We pass `response_mime_type="application/json"` and `response_schema=PatientAnalysisStructured` to `types.GenerateContentConfig(...)`.

### 9. Why are Pydantic schemas useful with LLMs?
`PatientAnalysisStructured` and `InsightItem` in `backend/app/schemas/patient_analysis.py` define the exact fields we require (`signal_name`, `explanation`, `supporting_evidence`, `category`). Passing this Pydantic class to Gemini tells the model the exact shape to return.

### 10. Why must we validate LLM responses?
Even with structured-output mode, an external API can return empty text or malformed data. In `GeminiClient.analyze_patient_profile()`, we call `PatientAnalysisStructured.model_validate_json(raw_text)` and raise `GeminiInvalidOutputError` if validation fails, so bad data is never saved to SQLite.

### 11. What is hallucination?
**Hallucination** is when an LLM invents facts not present in the input (e.g., guessing a medication or diagnosis). Our system instructions forbid inventing facts, and `InsightItem` requires `supporting_evidence` from the original profile for every signal.

### 12. How do we handle API failures?
In `backend/app/services/gemini_client.py` and `backend/app/services/patient_analyses.py`:
- Missing `GEMINI_API_KEY` → `GeminiConfigurationError` → HTTP `503 Service Unavailable`.
- Timeouts or `genai_errors.APIError` → `GeminiAPIError` → HTTP `502 Bad Gateway`.
- Invalid JSON/schema → `GeminiInvalidOutputError` → HTTP `502 Bad Gateway`.
- The frontend (`PatientAnalysisPanel` in `frontend/src/components/dashboard/patient-analysis-panel.tsx`) catches these errors and renders a clear `<Alert variant="destructive">` without crashing.


---

## Phase 3 Learning Notes: Embeddings & Semantic Search

### 1. What are embeddings and vectors?
An **embedding** converts text into a list of numbers called a **vector** (e.g., `[0.012, -0.045, ...]`). Texts with similar meanings end up with vectors pointing in similar directions.

### 2. Why do we use different retrieval task types?
In `backend/app/services/embedding_client.py`, we pass `task_type="RETRIEVAL_DOCUMENT"` when embedding care tips and `task_type="RETRIEVAL_QUERY"` when embedding a patient's search context. Gemini optimizes document vectors and query vectors differently so asymmetric searches (short patient query vs. educational tip) match more accurately.

### 3. What does cosine similarity calculate?
`cosine_similarity(vec_a, vec_b)` in `backend/app/services/semantic_retrieval.py` measures the angle between two vectors:
- `1.0` = identical direction (very similar topic)
- `0.0` = orthogonal (unrelated)
- `-1.0` = opposite

### 4. What is semantic search?
**Semantic search** finds content by meaning rather than exact keyword matching. For example, a patient profile mentioning *"wants a consistent walking routine"* can match a care tip about *"Build a steady walking habit"* or *"Choose comfortable footwear"* even if exact words differ.

### 5. Why is SQLite sufficient for this prototype?
With ~22 care tips, storing vectors as JSON arrays in `care_tip_embeddings` and computing cosine similarity in Python takes milliseconds—no external vector database is needed yet.

### 6. Why is semantic similarity NOT clinical safety?
**Semantic similarity only measures topic relevance.** A tip about *"Warm up before activity"* might be semantically relevant to someone with *"Osteoarthritis"*, but it still requires deterministic contraindication and eligibility checks (a future phase) before it can be safely recommended.


---

## Phase 4 Learning Notes: Deterministic Eligibility & Ranking

### 1. Eligibility filtering vs. ranking
- **Eligibility filtering** (`EligibilityService` in `backend/app/services/eligibility.py`) is a **hard yes/no gate**. If a tip conflicts with a patient's language, contraindications, or medical restrictions, it is excluded.
- **Ranking** (`RankingService` in `backend/app/services/ranking.py`) only orders **eligible** tips. An excluded tip can never re-enter through a high similarity or ranking score.

### 2. Why safety rules are deterministic
LLMs are probabilistic and can miss constraints. Safety-critical exclusions must be **deterministic** (predictable, testable Python rules) so the exact same input always produces the exact same exclusion decision.

### 3. How score components work
`RankingService.score()` computes a transparent weighted sum:
- `similarity_score` (weight `0.65`)
- `preference_goal_score` (weight `0.20`, overlap with `patient.preferences` and `patient.fitness_goals`)
- `condition_match_score` (weight `0.15`, overlap with `tip.target_conditions`)
No engagement history is invented because no engagement data exists.

### 4. Limitations of synthetic clinical metadata
The seeded profiles and care tips use simplified synthetic labels (e.g., `"Avoid high-impact exercise"`, `"acute injury"`). Empty fields are flagged in `missing_information` rather than assumed safe.


---

## Phase 5 Learning Notes: Offline Evaluation & Metrics

### 1. Ground truth, relevance labels, and offline evaluation
**Offline evaluation** measures recommendation quality on a fixed dataset (`eval_dataset_v1`) with manually authored **relevance labels** before deploying changes. These synthetic labels are demonstration assumptions—they **cannot** establish clinical effectiveness.

### 2. Metrics
- **Precision@K:** Fraction of top-K recommendations that are relevant.
- **Recall@K:** Fraction of all relevant eligible tips retrieved in the top-K.
- **NDCG@K:** Rewards placing higher-relevance tips near the top of the list.
- **Coverage:** Fraction of eligible tips recommended at least once across the dataset.
- **Safety Exclusion Violations:** Count of explicitly excluded tips that appear in recommendations (must be `0`).

### 3. Why compare against a random baseline?
A **random baseline** (with a fixed seed) operating on the exact same eligible pool proves whether CareMind's ranking actually improves relevance over chance.


---

## Phase 6 Learning Notes: Guardrails, LLM Evaluation & Observability

### 1. LLM evaluation vs. ordinary software testing
Ordinary unit tests check deterministic code (`2 + 2 == 4`). **LLM evaluation** checks probabilistic outputs across diverse cases (complete, missing, ambiguous, conflicting) using measurable rates like **schema validity rate** and **evidence support rate**.

### 2. Groundedness, guardrails, and prompts
- **Prompts** ask the model to follow rules; **guardrails** (`GuardrailService` in `backend/app/services/guardrails.py`) deterministically verify the output *after* generation and reject ungrounded or prohibited claims.

### 3. Observability & privacy
**Observability** tracks latency, token usage, error categories (`timeout`, `rate_limit`, `guardrail_rejected`), and model/prompt versions in `ai_operation_logs` **without** logging raw patient profiles, prompts, or API keys.


---

## Phase 8 Learning Notes: Voice AI, Tool Calling & Emergency Escalation

### 1. Push-to-Talk vs. Real-Time Streaming
CareMind AI uses a **Push-to-Talk (request-response)** MVP: the user records audio, sends it to `/api/v1/voice/transcribe`, and plays the reply via browser `speechSynthesis`. This is simpler and easier to guard than full-duplex audio streaming.

### 2. Why deterministic emergency escalation runs BEFORE the LLM
An LLM should never be the sole gatekeeper for emergencies. `EmergencyEscalationService.check()` runs deterministically first and immediately returns **112** instructions without waiting for Gemini.
