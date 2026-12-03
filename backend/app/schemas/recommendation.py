from pydantic import BaseModel, Field


class RecommendTipsRequest(BaseModel):
    top_k: int = Field(default=5, ge=1, le=20)
    candidate_pool_size: int = Field(default=10, ge=1, le=50)


class ScoreBreakdown(BaseModel):
    similarity_score: float
    preference_goal_score: float
    condition_match_score: float
    weights: dict[str, float]
    final_score: float


class RankedCareTip(BaseModel):
    care_tip_id: str
    title: str
    category: str
    description: str
    eligibility_status: str = "eligible"
    eligibility_explanation: str
    score_breakdown: ScoreBreakdown


class ExcludedCareTip(BaseModel):
    care_tip_id: str
    title: str
    category: str
    similarity_score: float
    exclusion_reasons: list[str]


class RecommendTipsResponse(BaseModel):
    patient_id: str
    analysis_id: str
    eligible_tips: list[RankedCareTip]
    excluded_tips: list[ExcludedCareTip]
    missing_information: list[str]
    notice: str = (
        "Educational prototype only. Deterministic eligibility rules and ranking scores "
        "do not constitute clinical advice, medical approval, or diagnosis."
    )
