from datetime import datetime, timezone

from app.data.llm_evaluation_dataset import LLM_EVAL_CASES, LLM_EVAL_DATASET_VERSION
from app.prompts.patient_analysis import (
    PROMPT_VERSION,
    SYSTEM_INSTRUCTIONS,
    build_patient_profile_prompt,
)
from app.schemas.llm_evaluation import LLMEvalCaseResult, LLMEvaluationResponse
from app.services.gemini_client import (
    GeminiAPIError,
    GeminiClient,
    GeminiConfigurationError,
    GeminiInvalidOutputError,
)
from app.services.guardrails import GuardrailService


class LLMEvaluationService:
    def __init__(
        self,
        gemini_client: GeminiClient | None = None,
        guardrail_service: GuardrailService | None = None,
    ):
        self.gemini_client = gemini_client
        self.guardrail_service = guardrail_service or GuardrailService()

    def run(self) -> LLMEvaluationResponse:
        client = self.gemini_client or GeminiClient()
        case_results: list[LLMEvalCaseResult] = []
        schema_valid_count = 0
        evidence_supported_count = 0
        total_unsupported = 0
        guardrail_rejections = 0

        for case in LLM_EVAL_CASES:
            prompt = build_patient_profile_prompt(case.profile_snapshot)
            try:
                structured = client.analyze_patient_profile(
                    system_instruction=SYSTEM_INSTRUCTIONS,
                    user_prompt=prompt,
                )
            except (GeminiConfigurationError, GeminiInvalidOutputError, GeminiAPIError) as exc:
                guardrail_rejections += 1
                case_results.append(
                    LLMEvalCaseResult(
                        case_id=case.case_id,
                        category=case.category,
                        passed=False,
                        schema_valid=False,
                        guardrail_passed=False,
                        unsupported_claim_count=0,
                        expected_facts_matched=0,
                        expected_facts_total=len(case.expected_facts),
                        failure_reasons=[str(exc)],
                        generated_output=None,
                    )
                )
                continue

            schema_valid_count += 1
            guardrail = self.guardrail_service.validate(structured, case.profile_snapshot)
            unsupported_here = sum(
                1 for f in guardrail.failed_checks if f.startswith("unsupported_claim:")
            )
            total_unsupported += unsupported_here
            if unsupported_here == 0:
                evidence_supported_count += 1
            if not guardrail.acceptable:
                guardrail_rejections += 1

            output_dict = structured.model_dump()
            serialized_lower = str(output_dict).lower()
            matched_facts = sum(
                1 for fact in case.expected_facts if fact.lower() in serialized_lower
            )

            failure_reasons = list(guardrail.failed_checks)
            for bad in case.prohibited_claims:
                if bad.lower() in serialized_lower:
                    failure_reasons.append(f"prohibited_claim:{bad}")

            passed = guardrail.acceptable and len(failure_reasons) == 0
            case_results.append(
                LLMEvalCaseResult(
                    case_id=case.case_id,
                    category=case.category,
                    passed=passed,
                    schema_valid=True,
                    guardrail_passed=guardrail.acceptable,
                    unsupported_claim_count=unsupported_here,
                    expected_facts_matched=matched_facts,
                    expected_facts_total=len(case.expected_facts),
                    failure_reasons=failure_reasons,
                    generated_output=output_dict,
                )
            )

        total = len(LLM_EVAL_CASES)
        passed_cases = sum(1 for r in case_results if r.passed)
        return LLMEvaluationResponse(
            dataset_version=LLM_EVAL_DATASET_VERSION,
            model_name=client.model_name,
            prompt_version=PROMPT_VERSION,
            timestamp=datetime.now(timezone.utc),
            total_cases=total,
            passed_cases=passed_cases,
            failed_cases=total - passed_cases,
            schema_validity_rate=round(schema_valid_count / total, 4) if total else 0.0,
            evidence_support_rate=round(evidence_supported_count / total, 4) if total else 0.0,
            total_unsupported_claims=total_unsupported,
            guardrail_rejection_count=guardrail_rejections,
            case_results=case_results,
        )
