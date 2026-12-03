from unittest.mock import patch
from app.schemas.patient_analysis import InsightItem, PatientAnalysisStructured
from app.services.gemini_client import (
    GeminiAPIError,
    GeminiConfigurationError,
    GeminiInvalidOutputError,
)


def _sample_structured_analysis() -> PatientAnalysisStructured:
    return PatientAnalysisStructured(
        primary_concerns=[
            InsightItem(
                signal_name="Type 2 diabetes management",
                explanation="Profile lists Type 2 diabetes as an active health condition.",
                supporting_evidence="conditions: ['Type 2 diabetes', 'Hypertension']",
                category="condition",
            )
        ],
        lifestyle_factors=[
            InsightItem(
                signal_name="Light physical activity",
                explanation="Patient currently reports light activity.",
                supporting_evidence="lifestyle.activity: 'Light activity'",
                category="lifestyle",
            )
        ],
        preferences=[
            InsightItem(
                signal_name="Short practical guidance",
                explanation="Patient prefers concise, actionable tips.",
                supporting_evidence="preferences: ['Short practical guidance', 'Walking']",
                category="preference",
            )
        ],
        relevant_context=[],
        uncertainties=[
            InsightItem(
                signal_name="Medication details not provided",
                explanation="No medication list is present in the profile.",
                supporting_evidence="No medication field in profile",
                category="uncertainty",
            )
        ],
        not_inferred=[
            InsightItem(
                signal_name="Clinical severity",
                explanation="Severity of listed conditions is not inferred.",
                supporting_evidence="Profile lists condition names only",
                category="not_inferred",
            )
        ],
    )


def test_analyze_patient_profile_success_persistence_and_retrieval(client):
    patients = client.get("/api/v1/patients").json()
    patient = patients[0]
    patient_id = patient["id"]

    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        return_value=_sample_structured_analysis(),
    ):
        response = client.post(f"/api/v1/patients/{patient_id}/analyze")

    assert response.status_code == 200
    body = response.json()
    assert body["patient_id"] == patient_id
    assert body["prompt_version"] == "patient_profile_analysis_v1"
    assert body["analysis"]["primary_concerns"][0]["signal_name"] == "Type 2 diabetes management"
    assert body["profile_snapshot"]["display_name"] == patient["display_name"]

    # Retrieve saved analysis
    saved = client.get(f"/api/v1/patients/{patient_id}/analysis")
    assert saved.status_code == 200
    assert saved.json()["id"] == body["id"]

    # Original patient profile remains unchanged
    after_patient = client.get(f"/api/v1/patients/{patient_id}").json()
    assert after_patient == patient


def test_analyze_patient_not_found_does_not_call_gemini(client):
    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile"
    ) as mock_gemini:
        response = client.post("/api/v1/patients/nonexistent-id/analyze")

    assert response.status_code == 404
    mock_gemini.assert_not_called()


def test_analyze_missing_api_key_returns_503(client):
    patient_id = client.get("/api/v1/patients").json()[0]["id"]
    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        side_effect=GeminiConfigurationError("Gemini API key is not configured"),
    ):
        response = client.post(f"/api/v1/patients/{patient_id}/analyze")

    assert response.status_code == 503
    assert "API key" in response.json()["detail"]


def test_analyze_gemini_api_failure_returns_502(client):
    patient_id = client.get("/api/v1/patients").json()[0]["id"]
    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        side_effect=GeminiAPIError("Gemini API request failed"),
    ):
        response = client.post(f"/api/v1/patients/{patient_id}/analyze")

    assert response.status_code == 502


def test_analyze_invalid_structured_response_returns_502(client):
    patient_id = client.get("/api/v1/patients").json()[0]["id"]
    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        side_effect=GeminiInvalidOutputError("Invalid schema"),
    ):
        response = client.post(f"/api/v1/patients/{patient_id}/analyze")

    assert response.status_code == 502
