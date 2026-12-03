from unittest.mock import patch
from app.schemas.patient_analysis import InsightItem, PatientAnalysisStructured


def test_full_end_to_end_pipeline_mocked(client):
    # 1. Load patient list
    patients = client.get("/api/v1/patients").json()
    assert len(patients) >= 3
    patient = patients[0]
    pid = patient["id"]

    # 2. Analyze profile (Phase 2 + Phase 6 guardrails + observability)
    grounded = PatientAnalysisStructured(
        primary_concerns=[
            InsightItem(
                signal_name="Type 2 diabetes",
                explanation="Profile lists Type 2 diabetes.",
                supporting_evidence="conditions: ['Type 2 diabetes', 'Hypertension']",
                category="condition",
            )
        ],
        preferences=[
            InsightItem(
                signal_name="Walking",
                explanation="Patient prefers walking.",
                supporting_evidence="preferences: ['Short practical guidance', 'Walking']",
                category="preference",
            )
        ],
    )
    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        return_value=grounded,
    ):
        a_res = client.post(f"/api/v1/patients/{pid}/analyze")
    assert a_res.status_code == 200
    assert client.get(f"/api/v1/patients/{pid}/analysis").status_code == 200

    # 3. Index care tips & retrieve tips (Phase 3)
    with patch(
        "app.services.embedding_client.GeminiEmbeddingClient.embed_text",
        return_value=[1.0, 0.0],
    ):
        idx_res = client.post("/api/v1/care-tips/index-embeddings")
        assert idx_res.status_code == 200
        assert idx_res.json()["indexed_count"] >= 20

        ret_res = client.post(f"/api/v1/patients/{pid}/retrieve-tips", json={"top_k": 5})
        assert ret_res.status_code == 200
        assert len(ret_res.json()["results"]) == 5

        # 4. Recommend (Phase 4 eligibility + ranking)
        rec_res = client.post(
            f"/api/v1/patients/{pid}/recommend",
            json={"top_k": 5, "candidate_pool_size": 10},
        )
        assert rec_res.status_code == 200
        assert len(rec_res.json()["eligible_tips"]) > 0

    # 5. Evaluations & observability (Phase 5 & 6)
    assert client.post("/api/v1/evaluation/run", json={"k": 5, "random_seed": 42}).status_code == 200
    obs = client.get("/api/v1/observability/summary").json()
    assert obs["total_requests"] >= 1
    assert obs["success_count"] >= 1

    # 6. Original patient profile unchanged
    assert client.get(f"/api/v1/patients/{pid}").json() == patient
