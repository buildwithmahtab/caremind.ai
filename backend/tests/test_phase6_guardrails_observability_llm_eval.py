from unittest.mock import patch
from app.schemas.patient_analysis import InsightItem, PatientAnalysisStructured
from app.services.gemini_client import GeminiRateLimitError, GeminiTimeoutError
from app.services.guardrails import GuardrailService


def test_guardrail_accepts_grounded_output_and_rejects_unsupported_claims():
    svc = GuardrailService()
    profile = {
        "display_name": "Alex Morgan",
        "age": 42,
        "language": "English",
        "conditions": ["Type 2 diabetes"],
        "lifestyle": {"activity": "Light activity"},
        "preferences": ["Walking"],
        "fitness_goals": [],
        "medical_restrictions": [],
    }

    valid = PatientAnalysisStructured(
        primary_concerns=[
            InsightItem(
                signal_name="Type 2 diabetes",
                explanation="Profile lists Type 2 diabetes.",
                supporting_evidence="conditions: ['Type 2 diabetes']",
                category="condition",
            )
        ]
    )
    res_valid = svc.validate(valid, profile)
    assert res_valid.acceptable is True
    assert "evidence_support" in res_valid.passed_checks

    unsupported = PatientAnalysisStructured(
        primary_concerns=[
            InsightItem(
                signal_name="Peanut allergy",
                explanation="Patient is allergic to peanuts.",
                supporting_evidence="Not mentioned anywhere",
                category="condition",
            )
        ]
    )
    res_invalid = svc.validate(unsupported, profile)
    assert res_invalid.acceptable is False
    assert any("unsupported_claim" in f for f in res_invalid.failed_checks)


def test_analyze_guardrail_rejection_and_observability_logging(client):
    patient = client.get("/api/v1/patients").json()[0]
    pid = patient["id"]

    ungrounded = PatientAnalysisStructured(
        primary_concerns=[
            InsightItem(
                signal_name="Invented condition",
                explanation="Diagnosed with rare syndrome.",
                supporting_evidence="fabricated source",
                category="condition",
            )
        ]
    )
    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        return_value=ungrounded,
    ):
        res = client.post(f"/api/v1/patients/{pid}/analyze")

    assert res.status_code == 422
    assert "guardrails" in res.json()["detail"].lower()

    # Observability summary recorded the failure without exposing patient data
    obs = client.get("/api/v1/observability/summary").json()
    assert obs["total_requests"] >= 1
    assert obs["failure_count"] >= 1
    assert obs["guardrail_failure_count"] >= 1
    assert obs["error_categories"].get("guardrail_rejected", 0) >= 1

    # Original patient profile unchanged
    assert client.get(f"/api/v1/patients/{pid}").json() == patient


def test_analyze_timeout_and_rate_limit_error_categories(client):
    pid = client.get("/api/v1/patients").json()[0]["id"]

    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        side_effect=GeminiTimeoutError("Timed out"),
    ):
        r_timeout = client.post(f"/api/v1/patients/{pid}/analyze")
    assert r_timeout.status_code == 504

    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        side_effect=GeminiRateLimitError("Rate limited"),
    ):
        r_rate = client.post(f"/api/v1/patients/{pid}/analyze")
    assert r_rate.status_code == 429

    obs = client.get("/api/v1/observability/summary").json()
    assert obs["error_categories"].get("timeout", 0) >= 1
    assert obs["error_categories"].get("rate_limit", 0) >= 1


def test_llm_evaluation_endpoint_mocked(client):
    def fake_analyze(*, system_instruction: str, user_prompt: str):
        if "Eval Missing" in user_prompt:
            return PatientAnalysisStructured(
                uncertainties=[
                    InsightItem(
                        signal_name="Insufficient profile data",
                        explanation="Conditions and lifestyle are empty.",
                        supporting_evidence="Empty fields in profile",
                        category="uncertainty",
                    )
                ]
            )
        return PatientAnalysisStructured(
            primary_concerns=[
                InsightItem(
                    signal_name="Profile signal",
                    explanation="Mentioned in profile.",
                    supporting_evidence="Irregular sleep, fatigue, night shifts, osteoarthritis, discomfort, Variable",
                    category="condition",
                )
            ]
        )

    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        side_effect=fake_analyze,
    ):
        res = client.post("/api/v1/evaluation/llm-run")

    assert res.status_code == 200
    body = res.json()
    assert body["dataset_version"] == "llm_eval_v1"
    assert body["total_cases"] == 5
    assert body["schema_validity_rate"] == 1.0
    assert body["guardrail_rejection_count"] == 0
