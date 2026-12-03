from dataclasses import dataclass
import re
from typing import Any

from app.schemas.patient_analysis import InsightItem, PatientAnalysisStructured


PROHIBITED_CLINICAL_TERMS = (
    "prescribe",
    "prescription",
    "dosage",
    "mg ",
    "diagnosed with",
    "diagnosis:",
    "allergy to",
    "allergic to",
)


@dataclass(frozen=True)
class GuardrailResult:
    acceptable: bool
    passed_checks: list[str]
    failed_checks: list[str]
    warnings: list[str]
    evidence_references: list[str]


def _flatten_profile_text(profile_snapshot: dict[str, Any]) -> str:
    parts: list[str] = []
    for key, value in profile_snapshot.items():
        if key == "id":
            continue
        parts.append(str(key))
        if isinstance(value, list):
            parts.extend(str(v) for v in value)
        elif isinstance(value, dict):
            parts.extend(f"{k} {v}" for k, v in value.items())
        elif value is not None:
            parts.append(str(value))
    return " ".join(parts).lower()


def _tokens(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9]+", text.lower()) if len(t) > 2}


class GuardrailService:
    """Deterministic post-LLM validation for patient profile analysis."""

    def validate(
        self,
        structured: PatientAnalysisStructured,
        profile_snapshot: dict[str, Any],
    ) -> GuardrailResult:
        passed_checks: list[str] = ["schema_conformance"]
        failed_checks: list[str] = []
        warnings: list[str] = []
        evidence_references: list[str] = []

        profile_text = _flatten_profile_text(profile_snapshot)
        profile_tokens = _tokens(profile_text)

        grounded_groups: list[tuple[str, list[InsightItem]]] = [
            ("primary_concerns", structured.primary_concerns),
            ("lifestyle_factors", structured.lifestyle_factors),
            ("preferences", structured.preferences),
            ("relevant_context", structured.relevant_context),
        ]

        ungrounded_count = 0
        prohibited_count = 0

        for group_name, items in grounded_groups:
            for item in items:
                evidence_references.append(f"{group_name}:{item.signal_name} -> {item.supporting_evidence}")
                ev_tokens = _tokens(item.supporting_evidence)
                if not ev_tokens or not (ev_tokens & profile_tokens):
                    ungrounded_count += 1
                    failed_checks.append(
                        f"unsupported_claim:{group_name}:{item.signal_name}"
                    )

                combined = f"{item.signal_name} {item.explanation}".lower()
                for term in PROHIBITED_CLINICAL_TERMS:
                    if term in combined and term not in profile_text:
                        prohibited_count += 1
                        failed_checks.append(
                            f"prohibited_clinical_claim:{group_name}:{item.signal_name}"
                        )
                        break

        if ungrounded_count == 0:
            passed_checks.append("evidence_support")
        if prohibited_count == 0:
            passed_checks.append("no_invented_clinical_claims")

        if not profile_snapshot.get("conditions") and not profile_snapshot.get("medical_restrictions"):
            if not structured.uncertainties and not structured.not_inferred:
                warnings.append(
                    "Profile has empty conditions and medical_restrictions; uncertainties/not_inferred is empty."
                )

        acceptable = len(failed_checks) == 0
        return GuardrailResult(
            acceptable=acceptable,
            passed_checks=passed_checks,
            failed_checks=failed_checks,
            warnings=warnings,
            evidence_references=evidence_references,
        )
