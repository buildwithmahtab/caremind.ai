# CareMind AI — Project Overview (Phases 1–9)

CareMind AI is an educational Applied AI Systems Engineering prototype demonstrating a safety-aware healthcare care-tip recommendation and follow-up system using synthetic data.

## All 9 Development Phases
1. **Phase 1 — Data Foundation:** Next.js + shadcn/ui dashboard, FastAPI layered backend (`routes → services → repositories → SQLAlchemy`), SQLite, and synthetic seeding.
2. **Phase 2 — Gemini Patient Analysis:** `google-genai` structured outputs (`PatientAnalysisStructured`), versioned prompts (`patient_profile_analysis_v1`), and `patient_analyses` persistence.
3. **Phase 3 — Semantic Search & Embeddings:** `gemini-embedding-001` (`RETRIEVAL_DOCUMENT` & `RETRIEVAL_QUERY`), SHA-256 content-hash indexing, and cosine similarity retrieval.
4. **Phase 4 — Deterministic Eligibility & Personalized Ranking:** Hard deterministic exclusion rules (`EligibilityService`) separated from transparent weighted ranking (`RankingService`).
5. **Phase 5 — Evaluation Lab:** Offline evaluation (`eval_dataset_v1`) comparing CareMind vs. a seeded random baseline using `Precision@K`, `Recall@K`, `NDCG@K`, `Coverage`, and `Safety Exclusion Violations`.
6. **Phase 6 — LLM Evaluation, Guardrails & Observability:** Post-LLM groundedness & prohibited-claim guardrails (`GuardrailService`), `llm_eval_v1`, and privacy-safe `AIOperationLog` metadata.
7. **Phase 7 — End-to-End Integration:** Full 13-step workflow verification, E2E integration tests, and `END_TO_END_TESTING.md`.
8. **Phase 8 — Hinglish Voice AI:** Push-to-talk STT (`MediaRecorder` + Gemini multimodal), deterministic **112** emergency escalation, controlled backend tools, conversation guardrails, and browser TTS.
9. **Phase 9 — Deployment & Security:** Salted `scrypt` password hashing, signed bearer tokens, patient ownership isolation, AI endpoint rate limiting, lint cleanup, and Render + Vercel deployment configuration.
