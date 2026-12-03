from types import SimpleNamespace
from unittest.mock import MagicMock, patch
import pytest
from google.genai import errors as genai_errors

from app.schemas.patient_analysis import InsightItem, PatientAnalysisStructured
from app.services.embedding_client import GeminiEmbeddingClient, TASK_TYPE_DOCUMENT
from app.services.gemini_client import (
    GeminiAPIError,
    GeminiConfigurationError,
    GeminiInvalidOutputError,
)
from app.services.semantic_retrieval import cosine_similarity


def test_embedding_client_success_mocked_sdk():
    fake_response = SimpleNamespace(embeddings=[SimpleNamespace(values=[0.1, 0.2, 0.3])])
    mock_client = MagicMock()
    mock_client.models.embed_content.return_value = fake_response

    with patch("app.services.embedding_client.genai.Client", return_value=mock_client):
        client = GeminiEmbeddingClient(api_key="test-key", model_name="gemini-embedding-001")
        vec = client.embed_text("Walk 10 minutes daily", task_type=TASK_TYPE_DOCUMENT)

    assert vec == [0.1, 0.2, 0.3]


def test_embedding_client_missing_api_key():
    client = GeminiEmbeddingClient(api_key="")
    with pytest.raises(GeminiConfigurationError):
        client.embed_text("Walk 10 minutes daily", task_type=TASK_TYPE_DOCUMENT)


def test_embedding_client_api_failure():
    mock_client = MagicMock()
    mock_client.models.embed_content.side_effect = genai_errors.APIError(500, {"error": {"message": "boom"}})

    with patch("app.services.embedding_client.genai.Client", return_value=mock_client):
        client = GeminiEmbeddingClient(api_key="test-key")
        with pytest.raises(GeminiAPIError):
            client.embed_text("Walk 10 minutes daily", task_type=TASK_TYPE_DOCUMENT)


def test_embedding_client_invalid_or_empty_response():
    mock_client = MagicMock()
    mock_client.models.embed_content.return_value = SimpleNamespace(embeddings=[])

    with patch("app.services.embedding_client.genai.Client", return_value=mock_client):
        client = GeminiEmbeddingClient(api_key="test-key")
        with pytest.raises(GeminiInvalidOutputError):
            client.embed_text("Walk 10 minutes daily", task_type=TASK_TYPE_DOCUMENT)

    mock_client.models.embed_content.return_value = SimpleNamespace(
        embeddings=[SimpleNamespace(values=[0.1, float("nan")])]
    )
    with patch("app.services.embedding_client.genai.Client", return_value=mock_client):
        client = GeminiEmbeddingClient(api_key="test-key")
        with pytest.raises(GeminiInvalidOutputError):
            client.embed_text("Walk 10 minutes daily", task_type=TASK_TYPE_DOCUMENT)


def test_cosine_similarity_identical_and_orthogonal():
    assert cosine_similarity([1.0, 0.0], [1.0, 0.0]) == pytest.approx(1.0)
    assert cosine_similarity([1.0, 0.0], [0.0, 1.0]) == pytest.approx(0.0)
    assert cosine_similarity([3.0, 4.0], [6.0, 8.0]) == pytest.approx(1.0)


def test_indexing_skips_unchanged_and_reindexes_changed_tip(client):
    with patch(
        "app.services.embedding_client.GeminiEmbeddingClient.embed_text",
        return_value=[1.0, 0.0, 0.0],
    ) as mock_embed:
        first = client.post("/api/v1/care-tips/index-embeddings")
        assert first.status_code == 200
        first_body = first.json()
        assert first_body["indexed_count"] >= 20
        assert first_body["skipped_count"] == 0
        assert first_body["failed_count"] == 0

        # Second run should skip all unchanged tips
        mock_embed.reset_mock()
        second = client.post("/api/v1/care-tips/index-embeddings")
        assert second.status_code == 200
        assert second.json()["indexed_count"] == 0
        assert second.json()["skipped_count"] == first_body["indexed_count"]
        mock_embed.assert_not_called()

    # Simulate changed tip content by updating one tip in the test DB
    from app.core.database import get_db
    from app.main import app
    from app.models.care_tip import CareTip
    from sqlalchemy import select

    db_gen = app.dependency_overrides[get_db]()
    db = next(db_gen)
    try:
        tip = db.scalar(select(CareTip).limit(1))
        tip.description = tip.description + " (updated)"
        db.commit()
    finally:
        db.close()

    with patch(
        "app.services.embedding_client.GeminiEmbeddingClient.embed_text",
        return_value=[0.5, 0.5, 0.0],
    ) as mock_embed:
        third = client.post("/api/v1/care-tips/index-embeddings")
        assert third.status_code == 200
        assert third.json()["indexed_count"] == 1
        assert third.json()["skipped_count"] == first_body["indexed_count"] - 1
        assert mock_embed.call_count == 1


def test_retrieve_tips_missing_analysis_and_missing_embeddings(client):
    patient = client.get("/api/v1/patients").json()[0]
    patient_id = patient["id"]

    # Missing Phase 2 analysis -> 404
    res_no_analysis = client.post(f"/api/v1/patients/{patient_id}/retrieve-tips")
    assert res_no_analysis.status_code == 404

    # Create Phase 2 analysis
    sample_analysis = PatientAnalysisStructured(
        primary_concerns=[
            InsightItem(
                signal_name="Walking routine",
                explanation="Wants a steady walking habit.",
                supporting_evidence="fitness_goals: ['Build a consistent walking routine']",
                category="goal",
            )
        ]
    )
    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        return_value=sample_analysis,
    ):
        assert client.post(f"/api/v1/patients/{patient_id}/analyze").status_code == 200

    # Missing tip embeddings -> 409
    res_no_emb = client.post(f"/api/v1/patients/{patient_id}/retrieve-tips")
    assert res_no_emb.status_code == 409


def test_retrieve_tips_ordering_and_patient_unchanged(client):
    patient = client.get("/api/v1/patients").json()[0]
    patient_id = patient["id"]

    sample_analysis = PatientAnalysisStructured(
        primary_concerns=[
            InsightItem(
                signal_name="Walking habit",
                explanation="Wants a consistent walking routine.",
                supporting_evidence="fitness_goals: ['Build a consistent walking routine']",
                category="goal",
            )
        ]
    )
    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        return_value=sample_analysis,
    ):
        assert client.post(f"/api/v1/patients/{patient_id}/analyze").status_code == 200

    # Index tips with distinct vectors so ordering is deterministic
    call_counter = {"n": 0}

    def fake_doc_embed(text: str, *, task_type: str):
        call_counter["n"] += 1
        if "walking" in text.lower():
            return [1.0, 0.0]
        return [0.0, 1.0]

    with patch(
        "app.services.embedding_client.GeminiEmbeddingClient.embed_text",
        side_effect=fake_doc_embed,
    ):
        assert client.post("/api/v1/care-tips/index-embeddings").status_code == 200

    with patch(
        "app.services.embedding_client.GeminiEmbeddingClient.embed_text",
        return_value=[1.0, 0.0],
    ):
        res = client.post(
            f"/api/v1/patients/{patient_id}/retrieve-tips",
            json={"top_k": 5},
        )

    assert res.status_code == 200
    body = res.json()
    assert len(body["results"]) == 5
    scores = [item["similarity_score"] for item in body["results"]]
    assert scores == sorted(scores, reverse=True)
    assert scores[0] == pytest.approx(1.0)

    # Patient profile remains unchanged
    after = client.get(f"/api/v1/patients/{patient_id}").json()
    assert after == patient
