from datetime import datetime
from typing import Any
from pydantic import BaseModel


class LLMEvalCaseResult(BaseModel):
    case_id: str
    category: str
    passed: bool
    schema_valid: bool
    guardrail_passed: bool
    unsupported_claim_count: int
    expected_facts_matched: int
    expected_facts_total: int
    failure_reasons: list[str]
    generated_output: dict[str, Any] | None = None


class LLMEvaluationResponse(BaseModel):
    dataset_version: str
    model_name: str
    prompt_version: str
    timestamp: datetime
    total_cases: int
    passed_cases: int
    failed_cases: int
    schema_validity_rate: float
    evidence_support_rate: float
    total_unsupported_claims: int
    guardrail_rejection_count: int
    case_results: list[LLMEvalCaseResult]
