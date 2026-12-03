from datetime import datetime, timezone
import random
import re
from sqlalchemy.orm import Session

from app.data.evaluation_dataset import EVALUATION_CASES, EVALUATION_DATASET_VERSION, EvaluationCase
from app.models.care_tip import CareTip
from app.models.patient import Patient
from app.repositories.care_tips import CareTipRepository
from app.schemas.evaluation import EvaluationRunResponse, SystemMetrics
from app.services.eligibility import EligibilityService
from app.services.evaluation_metrics import (
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
    recommendation_coverage,
    safety_exclusion_violations,
)
from app.services.ranking import RankingService


def _tokenize(text: str) -> set[str]:
    return {tok for tok in re.findall(r"[a-z0-9]+", text.lower()) if len(tok) > 2}


def _offline_similarity(case: EvaluationCase, tip: CareTip) -> float:
    """Deterministic offline token-overlap proxy for semantic similarity."""
    patient_text = " ".join(
        [
            *case.conditions,
            *case.preferences,
            *case.fitness_goals,
            *case.lifestyle.values(),
        ]
    )
    tip_text = f"{tip.title} {tip.description} {tip.category} {' '.join(tip.tags or [])}"
    p_tokens = _tokenize(patient_text)
    t_tokens = _tokenize(tip_text)
    if not p_tokens or not t_tokens:
        return 0.0
    return len(p_tokens & t_tokens) / len(p_tokens | t_tokens)


def _case_to_patient(case: EvaluationCase) -> Patient:
    return Patient(
        id=case.case_id,
        display_name=case.display_name,
        age=case.age,
        language=case.language,
        conditions=list(case.conditions),
        lifestyle=dict(case.lifestyle),
        preferences=list(case.preferences),
        fitness_goals=list(case.fitness_goals),
        medical_restrictions=list(case.medical_restrictions),
        recent_updates=[],
    )


class EvaluationService:
    def __init__(
        self,
        tip_repository: CareTipRepository | None = None,
        eligibility_service: EligibilityService | None = None,
        ranking_service: RankingService | None = None,
    ):
        self.tip_repository = tip_repository or CareTipRepository()
        self.eligibility_service = eligibility_service or EligibilityService()
        self.ranking_service = ranking_service or RankingService()

    def run(
        self,
        db: Session,
        *,
        k: int = 5,
        random_seed: int = 42,
    ) -> EvaluationRunResponse:
        tips = self.tip_repository.list(db)
        tips_by_title = {tip.title: tip for tip in tips}
        rng = random.Random(random_seed)

        cm_precisions: list[float] = []
        cm_recalls: list[float] = []
        cm_ndcgs: list[float] = []
        cm_rec_sets: list[list[str]] = []
        cm_violations = 0

        bl_precisions: list[float] = []
        bl_recalls: list[float] = []
        bl_ndcgs: list[float] = []
        bl_rec_sets: list[list[str]] = []
        bl_violations = 0

        all_eligible_pool_ids: set[str] = set()

        for case in EVALUATION_CASES:
            patient = _case_to_patient(case)
            eligible_tips: list[CareTip] = []
            excluded_ids: set[str] = set()

            for tip in tips:
                if self.eligibility_service.evaluate(patient, tip).eligible:
                    eligible_tips.append(tip)
                    all_eligible_pool_ids.add(tip.id)
                else:
                    excluded_ids.add(tip.id)

            eligible_ids = {t.id for t in eligible_tips}
            relevance_grades: dict[str, float] = {}
            for title, grade in case.relevance_by_title.items():
                matched_tip = tips_by_title.get(title)
                if matched_tip is not None and matched_tip.id in eligible_ids:
                    relevance_grades[matched_tip.id] = grade

            relevant_eligible_ids = {
                tid for tid, grade in relevance_grades.items() if grade > 0
            }

            # A. CareMind system (Phase 4 eligibility + ranking)
            scored = [
                (
                    tip.id,
                    self.ranking_service.score(
                        patient,
                        tip,
                        _offline_similarity(case, tip),
                    ).final_score,
                )
                for tip in eligible_tips
            ]
            scored.sort(key=lambda pair: pair[1], reverse=True)
            cm_recs = [tid for tid, _ in scored[:k]]

            cm_precisions.append(precision_at_k(cm_recs, relevant_eligible_ids, k))
            cm_recalls.append(recall_at_k(cm_recs, relevant_eligible_ids, k))
            cm_ndcgs.append(ndcg_at_k(cm_recs, relevance_grades, k))
            cm_rec_sets.append(cm_recs)
            cm_violations += safety_exclusion_violations(cm_recs, excluded_ids)

            # B. Random baseline on the exact same eligible candidate pool
            shuffled = list(eligible_tips)
            rng.shuffle(shuffled)
            bl_recs = [tip.id for tip in shuffled[:k]]

            bl_precisions.append(precision_at_k(bl_recs, relevant_eligible_ids, k))
            bl_recalls.append(recall_at_k(bl_recs, relevant_eligible_ids, k))
            bl_ndcgs.append(ndcg_at_k(bl_recs, relevance_grades, k))
            bl_rec_sets.append(bl_recs)
            bl_violations += safety_exclusion_violations(bl_recs, excluded_ids)

        n = len(EVALUATION_CASES)
        cm_metrics = SystemMetrics(
            precision_at_k=round(sum(cm_precisions) / n, 4),
            recall_at_k=round(sum(cm_recalls) / n, 4),
            ndcg_at_k=round(sum(cm_ndcgs) / n, 4),
            coverage=round(recommendation_coverage(cm_rec_sets, all_eligible_pool_ids), 4),
            safety_exclusion_violations=cm_violations,
        )
        bl_metrics = SystemMetrics(
            precision_at_k=round(sum(bl_precisions) / n, 4),
            recall_at_k=round(sum(bl_recalls) / n, 4),
            ndcg_at_k=round(sum(bl_ndcgs) / n, 4),
            coverage=round(recommendation_coverage(bl_rec_sets, all_eligible_pool_ids), 4),
            safety_exclusion_violations=bl_violations,
        )

        return EvaluationRunResponse(
            dataset_version=EVALUATION_DATASET_VERSION,
            evaluated_patients=n,
            k=k,
            random_seed=random_seed,
            timestamp=datetime.now(timezone.utc),
            caremind_metrics=cm_metrics,
            baseline_metrics=bl_metrics,
            metric_differences={
                "precision_at_k": round(cm_metrics.precision_at_k - bl_metrics.precision_at_k, 4),
                "recall_at_k": round(cm_metrics.recall_at_k - bl_metrics.recall_at_k, 4),
                "ndcg_at_k": round(cm_metrics.ndcg_at_k - bl_metrics.ndcg_at_k, 4),
                "coverage": round(cm_metrics.coverage - bl_metrics.coverage, 4),
            },
            limitations=[
                "Uses a small, manually authored synthetic evaluation dataset (demonstration assumptions, not clinical truth).",
                "Offline evaluation uses deterministic token-overlap similarity so no live Gemini API calls are required.",
                "Cannot establish clinical effectiveness or medical safety.",
            ],
        )
