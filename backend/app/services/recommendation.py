from sqlalchemy.orm import Session

from app.repositories.care_tips import CareTipRepository
from app.repositories.patients import PatientRepository
from app.schemas.recommendation import (
    ExcludedCareTip,
    RankedCareTip,
    RecommendTipsResponse,
)
from app.services.eligibility import EligibilityService
from app.services.ranking import RankingService
from app.services.semantic_retrieval import SemanticRetrievalService


class RecommendationService:
    def __init__(
        self,
        patient_repository: PatientRepository | None = None,
        tip_repository: CareTipRepository | None = None,
        retrieval_service: SemanticRetrievalService | None = None,
        eligibility_service: EligibilityService | None = None,
        ranking_service: RankingService | None = None,
    ):
        self.patient_repository = patient_repository or PatientRepository()
        self.tip_repository = tip_repository or CareTipRepository()
        self.retrieval_service = retrieval_service or SemanticRetrievalService()
        self.eligibility_service = eligibility_service or EligibilityService()
        self.ranking_service = ranking_service or RankingService()

    def recommend(
        self,
        db: Session,
        patient_id: str,
        *,
        top_k: int = 5,
        candidate_pool_size: int = 10,
    ) -> RecommendTipsResponse:
        retrieval = self.retrieval_service.retrieve_tips(
            db,
            patient_id,
            top_k=max(top_k, candidate_pool_size),
        )
        patient = self.patient_repository.get(db, patient_id)
        assert patient is not None  # guaranteed by retrieve_tips

        tips_by_id = {tip.id: tip for tip in self.tip_repository.list(db)}
        eligible_tips: list[RankedCareTip] = []
        excluded_tips: list[ExcludedCareTip] = []

        for candidate in retrieval.results:
            tip = tips_by_id.get(candidate.care_tip_id)
            if tip is None:
                continue

            eligibility = self.eligibility_service.evaluate(patient, tip)
            if not eligibility.eligible:
                excluded_tips.append(
                    ExcludedCareTip(
                        care_tip_id=tip.id,
                        title=tip.title,
                        category=tip.category,
                        similarity_score=candidate.similarity_score,
                        exclusion_reasons=eligibility.exclusion_reasons,
                    )
                )
                continue

            breakdown = self.ranking_service.score(
                patient,
                tip,
                candidate.similarity_score,
            )
            eligible_tips.append(
                RankedCareTip(
                    care_tip_id=tip.id,
                    title=tip.title,
                    category=tip.category,
                    description=tip.description,
                    eligibility_status="eligible",
                    eligibility_explanation=eligibility.explanation,
                    score_breakdown=breakdown,
                )
            )

        eligible_tips.sort(
            key=lambda item: item.score_breakdown.final_score,
            reverse=True,
        )

        return RecommendTipsResponse(
            patient_id=patient.id,
            analysis_id=retrieval.analysis_id,
            eligible_tips=eligible_tips[:top_k],
            excluded_tips=excluded_tips,
            missing_information=self.eligibility_service.collect_missing_information(
                patient
            ),
        )
