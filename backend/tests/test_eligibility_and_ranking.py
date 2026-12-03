from unittest.mock import patch
import pytest

from app.models.care_tip import CareTip
from app.models.patient import Patient
from app.schemas.patient_analysis import InsightItem, PatientAnalysisStructured
from app.services.eligibility import EligibilityService
from app.services.ranking import RankingService, RankingWeights


def _make_patient(**overrides) -> Patient:
    defaults = dict(
        id="p-1",
        display_name="Test Patient",
        age=45,
        language="English",
        conditions=["Asthma"],
        lifestyle={"activity": "Moderate"},
        preferences=["Walking"],
        fitness_goals=["Build a consistent walking routine"],
        medical_restrictions=["Avoid high-impact exercise"],
        recent_updates=[],
    )
    defaults.update(overrides)
    return Patient(**defaults)


def _make_tip(**overrides) -> CareTip:
    defaults = dict(
        id="t-1",
        title="Build a steady walking habit",
        description="Start with a comfortable 10-minute walk.",
        category="Movement",
        tags=["walking", "routine"],
        target_conditions=["Asthma"],
        contraindications=[],
        language="English",
        content_status="demo",
        is_demo=True,
    )
    defaults.update(overrides)
    return CareTip(**defaults)


def test_eligibility_explicit_exclusions():
    svc = EligibilityService()
    patient = _make_patient(
        language="English",
        conditions=["Asthma"],
        medical_restrictions=["Avoid high-impact exercise", "fluid restriction"],
    )

    # Language mismatch
    res_lang = svc.evaluate(patient, _make_tip(language="Spanish"))
    assert res_lang.eligible is False
    assert any("Language mismatch" in r for r in res_lang.exclusion_reasons)

    # Contraindication match
    res_contra = svc.evaluate(patient, _make_tip(contraindications=["fluid restriction"]))
    assert res_contra.eligible is False
    assert any("Contraindication match" in r for r in res_contra.exclusion_reasons)

    # High-impact restriction conflict
    res_impact = svc.evaluate(
        patient,
        _make_tip(title="High-impact interval jump", description="Vigorous jumping"),
    )
    assert res_impact.eligible is False
    assert any("Restriction conflict" in r for r in res_impact.exclusion_reasons)


def test_eligibility_missing_patient_info_conservative():
    svc = EligibilityService()
    patient = _make_patient(conditions=[], medical_restrictions=[], preferences=[], fitness_goals=[])
    tip = _make_tip(contraindications=["acute injury"])

    res = svc.evaluate(patient, tip)
    assert res.eligible is True
    assert "could not be ruled out" in res.explanation

    warnings = svc.collect_missing_information(patient)
    assert len(warnings) == 3
    assert any("not assumed" in w for w in warnings)


def test_eligibility_missing_tip_metadata():
    svc = EligibilityService()
    patient = _make_patient()
    tip = _make_tip(contraindications=[], target_conditions=[])

    res = svc.evaluate(patient, tip)
    assert res.eligible is True


def test_ranking_weights_and_no_invented_engagement():
    patient = _make_patient(
        conditions=["Asthma"],
        preferences=["Walking"],
        fitness_goals=["Build a consistent walking routine"],
    )
    tip = _make_tip(target_conditions=["Asthma"], tags=["walking"])

    custom_weights = RankingWeights(similarity=0.5, preference_goal=0.3, condition_match=0.2)
    ranker = RankingService(weights=custom_weights)
    breakdown = ranker.score(patient, tip, similarity_score=0.8)

    assert "engagement" not in breakdown.model_dump()
    assert breakdown.weights == {"similarity": 0.5, "preference_goal": 0.3, "condition_match": 0.2}
    assert breakdown.final_score == pytest.approx(
        0.5 * 0.8 + 0.3 * breakdown.preference_goal_score + 0.2 * breakdown.condition_match_score,
        abs=1e-4,
    )


def test_recommend_endpoint_excludes_conflicting_tips_and_preserves_patient(client):
    patient = client.get("/api/v1/patients").json()[0]
    patient_id = patient["id"]

    sample_analysis = PatientAnalysisStructured(
        primary_concerns=[
            InsightItem(
                signal_name="Walking",
                explanation="Wants a walking routine.",
                supporting_evidence="fitness_goals",
                category="goal",
            )
        ]
    )
    with patch(
        "app.services.gemini_client.GeminiClient.analyze_patient_profile",
        return_value=sample_analysis,
    ):
        assert client.post(f"/api/v1/patients/{patient_id}/analyze").status_code == 200

    # Make one tip have a contraindication that matches patient's medical_restrictions ("Avoid high-impact exercise")
    # by giving a tip a matching contraindication or language mismatch in the test DB.
    from app.core.database import get_db
    from app.main import app
    from app.models.care_tip import CareTip as CareTipModel
    from sqlalchemy import select

    db = next(app.dependency_overrides[get_db]())
    try:
        tips = list(db.scalars(select(CareTipModel)).all())
        excluded_tip_id = tips[0].id
        tips[0].language = "Spanish"  # will be excluded even with similarity=1.0
        db.commit()
    finally:
        db.close()

    def fake_embed(text: str, *, task_type: str):
        if tips[0].title in text:
            return [1.0, 0.0]  # highest possible similarity for the excluded tip!
        return [0.7, 0.7]

    with patch(
        "app.services.embedding_client.GeminiEmbeddingClient.embed_text",
        side_effect=fake_embed,
    ):
        assert client.post("/api/v1/care-tips/index-embeddings").status_code == 200

    with patch(
        "app.services.embedding_client.GeminiEmbeddingClient.embed_text",
        return_value=[1.0, 0.0],
    ):
        res = client.post(
            f"/api/v1/patients/{patient_id}/recommend",
            json={"top_k": 5, "candidate_pool_size": 10},
        )

    assert res.status_code == 200
    body = res.json()
    eligible_ids = [t["care_tip_id"] for t in body["eligible_tips"]]
    excluded_ids = [t["care_tip_id"] for t in body["excluded_tips"]]

    # Excluded tip must NOT re-enter eligible_tips despite similarity=1.0
    assert excluded_tip_id in excluded_ids
    assert excluded_tip_id not in eligible_ids

    # Eligible tips are sorted by final_score descending
    scores = [t["score_breakdown"]["final_score"] for t in body["eligible_tips"]]
    assert scores == sorted(scores, reverse=True)

    # Original patient profile unchanged
    assert client.get(f"/api/v1/patients/{patient_id}").json() == patient
