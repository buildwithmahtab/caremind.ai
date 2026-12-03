from dataclasses import dataclass
from app.models.care_tip import CareTip
from app.models.patient import Patient
from app.schemas.recommendation import ScoreBreakdown


@dataclass(frozen=True)
class RankingWeights:
    similarity: float = 0.65
    preference_goal: float = 0.20
    condition_match: float = 0.15


def _overlap_score(patient_terms: list[str], tip_text: str) -> float:
    terms = [t.strip().lower() for t in patient_terms if t and t.strip()]
    if not terms:
        return 0.0
    matches = sum(1 for term in terms if term in tip_text)
    return min(1.0, matches / len(terms))


class RankingService:
    """Transparent, weighted ranking over eligible care-tip candidates only."""

    def __init__(self, weights: RankingWeights | None = None):
        self.weights = weights or RankingWeights()

    def score(
        self,
        patient: Patient,
        tip: CareTip,
        similarity_score: float,
    ) -> ScoreBreakdown:
        tip_text = (
            f"{tip.title} {tip.description} {tip.category} "
            f"{' '.join(tip.tags or [])}"
        ).lower()

        pref_and_goals = list(patient.preferences or []) + list(patient.fitness_goals or [])
        pref_goal_score = _overlap_score(pref_and_goals, tip_text)

        patient_conditions = {c.strip().lower() for c in (patient.conditions or []) if c.strip()}
        tip_targets = {t.strip().lower() for t in (tip.target_conditions or []) if t.strip()}
        if patient_conditions and tip_targets:
            condition_score = len(patient_conditions & tip_targets) / len(patient_conditions)
        else:
            condition_score = 0.0

        final_score = (
            self.weights.similarity * similarity_score
            + self.weights.preference_goal * pref_goal_score
            + self.weights.condition_match * condition_score
        )

        return ScoreBreakdown(
            similarity_score=round(similarity_score, 4),
            preference_goal_score=round(pref_goal_score, 4),
            condition_match_score=round(condition_score, 4),
            weights={
                "similarity": self.weights.similarity,
                "preference_goal": self.weights.preference_goal,
                "condition_match": self.weights.condition_match,
            },
            final_score=round(final_score, 4),
        )
