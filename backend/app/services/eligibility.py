from dataclasses import dataclass
from app.models.care_tip import CareTip
from app.models.patient import Patient


@dataclass(frozen=True)
class EligibilityResult:
    eligible: bool
    exclusion_reasons: list[str]
    explanation: str


def _normalize_tokens(items: list[str] | None) -> list[str]:
    return [item.strip().lower() for item in (items or []) if item and item.strip()]


class EligibilityService:
    """Deterministic, rule-based eligibility filtering for educational care tips.

    Never delegates safety-critical decisions to an LLM.
    """

    def evaluate(
        self,
        patient: Patient,
        tip: CareTip,
    ) -> EligibilityResult:
        exclusion_reasons: list[str] = []

        # 1. Language compatibility check
        patient_lang = (patient.language or "").strip().lower()
        tip_lang = (tip.language or "").strip().lower()
        if patient_lang and tip_lang and patient_lang != tip_lang:
            exclusion_reasons.append(
                f"Language mismatch: tip is in '{tip.language}', patient prefers '{patient.language}'."
            )

        # 2. Explicit contraindication vs. patient conditions & medical restrictions
        contraindications = _normalize_tokens(tip.contraindications)
        patient_conditions = _normalize_tokens(patient.conditions)
        patient_restrictions = _normalize_tokens(patient.medical_restrictions)
        patient_signals = patient_conditions + patient_restrictions

        for contra in contraindications:
            for signal in patient_signals:
                if contra in signal or signal in contra:
                    exclusion_reasons.append(
                        f"Contraindication match: tip contraindication '{contra}' conflicts with patient profile '{signal}'."
                    )

        # 3. High-impact restriction check against movement/exercise tips
        tip_text = f"{tip.title} {tip.description} {' '.join(tip.tags or [])}".lower()
        for restriction in patient_restrictions:
            if "low-impact" in restriction or "avoid high-impact" in restriction:
                if "high-impact" in tip_text or "vigorous" in tip_text:
                    exclusion_reasons.append(
                        f"Restriction conflict: patient restriction '{restriction}' conflicts with high-impact activity."
                    )

        # 4. Content status check
        if (tip.content_status or "").strip().lower() not in {"demo", "reviewed", "approved"}:
            exclusion_reasons.append(
                f"Content status '{tip.content_status}' is not eligible for recommendation."
            )

        if exclusion_reasons:
            return EligibilityResult(
                eligible=False,
                exclusion_reasons=exclusion_reasons,
                explanation="Excluded by deterministic eligibility rules.",
            )

        if not patient_restrictions and contraindications:
            return EligibilityResult(
                eligible=True,
                exclusion_reasons=[],
                explanation=(
                    "No explicit conflict found, but patient medical_restrictions is empty; "
                    "contraindications (" + ", ".join(tip.contraindications) + ") could not be ruled out."
                ),
            )

        return EligibilityResult(
            eligible=True,
            exclusion_reasons=[],
            explanation="Passed deterministic language, contraindication, and content-status checks.",
        )

    def collect_missing_information(self, patient: Patient) -> list[str]:
        warnings: list[str] = []
        if not patient.medical_restrictions:
            warnings.append(
                "Patient medical_restrictions is empty; absence of a restriction is not assumed."
            )
        if not patient.conditions:
            warnings.append(
                "Patient conditions is empty; absence of health conditions is not assumed."
            )
        if not patient.preferences and not patient.fitness_goals:
            warnings.append(
                "Patient preferences and fitness_goals are empty; personalization is limited."
            )
        return warnings
