import time
from typing import Any
from fastapi import HTTPException, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.patient import Patient
from app.prompts.patient_analysis import (
    PROMPT_VERSION,
    SYSTEM_INSTRUCTIONS,
    build_patient_profile_prompt,
)
from app.repositories.ai_operation_logs import AIOperationLogRepository
from app.repositories.patient_analyses import PatientAnalysisRepository
from app.repositories.patients import PatientRepository
from app.services.gemini_client import (
    GeminiAPIError,
    GeminiClient,
    GeminiConfigurationError,
    GeminiInvalidOutputError,
    GeminiRateLimitError,
    GeminiTimeoutError,
)
from app.services.guardrails import GuardrailService


def _snapshot_patient(patient: Patient) -> dict[str, Any]:
    return {
        "id": patient.id,
        "display_name": patient.display_name,
        "age": patient.age,
        "language": patient.language,
        "conditions": list(patient.conditions or []),
        "lifestyle": dict(patient.lifestyle or {}),
        "preferences": list(patient.preferences or []),
        "fitness_goals": list(patient.fitness_goals or []),
        "medical_restrictions": list(patient.medical_restrictions or []),
        "recent_updates": list(patient.recent_updates or []),
    }


class PatientAnalysisService:
    def __init__(
        self,
        patient_repository: PatientRepository | None = None,
        analysis_repository: PatientAnalysisRepository | None = None,
        gemini_client: GeminiClient | None = None,
        guardrail_service: GuardrailService | None = None,
        log_repository: AIOperationLogRepository | None = None,
    ):
        self.patient_repository = patient_repository or PatientRepository()
        self.analysis_repository = analysis_repository or PatientAnalysisRepository()
        self.gemini_client = gemini_client
        self.guardrail_service = guardrail_service or GuardrailService()
        self.log_repository = log_repository or AIOperationLogRepository()

    def _get_patient_or_404(self, db: Session, patient_id: str) -> Patient:
        patient = self.patient_repository.get(db, patient_id)
        if patient is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Patient profile not found",
            )
        return patient

    def get_latest(self, db: Session, patient_id: str):
        self._get_patient_or_404(db, patient_id)
        analysis = self.analysis_repository.get_latest_by_patient(db, patient_id)
        if analysis is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No saved analysis found for this patient",
            )
        return analysis

    def _record_log(
        self,
        db: Session,
        *,
        model_name: str,
        duration_ms: int,
        status_str: str,
        error_category: str | None = None,
        input_tokens: int | None = None,
        output_tokens: int | None = None,
        guardrail_passed: bool | None = None,
        guardrail_failed_count: int = 0,
    ) -> None:
        try:
            self.log_repository.create(
                db,
                operation_name="patient_profile_analysis",
                model_name=model_name,
                prompt_version=PROMPT_VERSION,
                duration_ms=duration_ms,
                status=status_str,
                error_category=error_category,
                input_tokens=input_tokens,
                output_tokens=output_tokens,
                guardrail_passed=guardrail_passed,
                guardrail_failed_count=guardrail_failed_count,
            )
        except SQLAlchemyError:
            db.rollback()

    def analyze(self, db: Session, patient_id: str):
        patient = self._get_patient_or_404(db, patient_id)
        profile_snapshot = _snapshot_patient(patient)
        user_prompt = build_patient_profile_prompt(profile_snapshot)
        client = self.gemini_client or GeminiClient()
        start = time.perf_counter()

        try:
            structured = client.analyze_patient_profile(
                system_instruction=SYSTEM_INSTRUCTIONS,
                user_prompt=user_prompt,
            )
        except GeminiConfigurationError as exc:
            self._record_log(
                db,
                model_name=client.model_name,
                duration_ms=int((time.perf_counter() - start) * 1000),
                status_str="failure",
                error_category="configuration_error",
            )
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
        except GeminiTimeoutError as exc:
            self._record_log(
                db,
                model_name=client.model_name,
                duration_ms=int((time.perf_counter() - start) * 1000),
                status_str="failure",
                error_category="timeout",
            )
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail=str(exc),
            ) from exc
        except GeminiRateLimitError as exc:
            self._record_log(
                db,
                model_name=client.model_name,
                duration_ms=int((time.perf_counter() - start) * 1000),
                status_str="failure",
                error_category="rate_limit",
            )
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=str(exc),
            ) from exc
        except GeminiInvalidOutputError as exc:
            self._record_log(
                db,
                model_name=client.model_name,
                duration_ms=int((time.perf_counter() - start) * 1000),
                status_str="failure",
                error_category="invalid_output",
            )
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc
        except GeminiAPIError as exc:
            self._record_log(
                db,
                model_name=client.model_name,
                duration_ms=int((time.perf_counter() - start) * 1000),
                status_str="failure",
                error_category="api_error",
            )
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc

        token_usage = getattr(client, "last_token_usage", {}) or {}
        guardrail = self.guardrail_service.validate(structured, profile_snapshot)
        duration_ms = int((time.perf_counter() - start) * 1000)

        if not guardrail.acceptable:
            self._record_log(
                db,
                model_name=client.model_name,
                duration_ms=duration_ms,
                status_str="failure",
                error_category="guardrail_rejected",
                input_tokens=token_usage.get("input_tokens"),
                output_tokens=token_usage.get("output_tokens"),
                guardrail_passed=False,
                guardrail_failed_count=len(guardrail.failed_checks),
            )
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    "Analysis rejected by deterministic guardrails: "
                    + "; ".join(guardrail.failed_checks)
                ),
            )

        try:
            saved = self.analysis_repository.create(
                db,
                patient_id=patient.id,
                analysis=structured.model_dump(),
                prompt_version=PROMPT_VERSION,
                model_name=client.model_name,
                profile_snapshot=profile_snapshot,
            )
        except SQLAlchemyError as exc:
            db.rollback()
            self._record_log(
                db,
                model_name=client.model_name,
                duration_ms=duration_ms,
                status_str="failure",
                error_category="database_error",
                input_tokens=token_usage.get("input_tokens"),
                output_tokens=token_usage.get("output_tokens"),
                guardrail_passed=True,
                guardrail_failed_count=0,
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to save patient analysis to the database.",
            ) from exc

        self._record_log(
            db,
            model_name=client.model_name,
            duration_ms=duration_ms,
            status_str="success",
            input_tokens=token_usage.get("input_tokens"),
            output_tokens=token_usage.get("output_tokens"),
            guardrail_passed=True,
            guardrail_failed_count=0,
        )
        return saved
