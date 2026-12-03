from collections import Counter
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.repositories.ai_operation_logs import AIOperationLogRepository


class AIOperationSummary(BaseModel):
    total_requests: int
    success_count: int
    failure_count: int
    average_duration_ms: float
    error_categories: dict[str, int]
    models_used: list[str]
    prompt_versions: list[str]
    total_input_tokens: int
    total_output_tokens: int
    guardrail_failure_count: int


class ObservabilityService:
    def __init__(self, log_repository: AIOperationLogRepository | None = None):
        self.log_repository = log_repository or AIOperationLogRepository()

    def get_summary(self, db: Session) -> AIOperationSummary:
        logs = self.log_repository.list_all(db)
        if not logs:
            return AIOperationSummary(
                total_requests=0,
                success_count=0,
                failure_count=0,
                average_duration_ms=0.0,
                error_categories={},
                models_used=[],
                prompt_versions=[],
                total_input_tokens=0,
                total_output_tokens=0,
                guardrail_failure_count=0,
            )

        success_count = sum(1 for row in logs if row.status == "success")
        failure_count = sum(1 for row in logs if row.status != "success")
        avg_ms = sum(row.duration_ms for row in logs) / len(logs)
        error_counts = Counter(
            row.error_category for row in logs if row.error_category
        )
        models = sorted({row.model_name for row in logs if row.model_name})
        prompts = sorted({row.prompt_version for row in logs if row.prompt_version})
        in_tokens = sum(row.input_tokens or 0 for row in logs)
        out_tokens = sum(row.output_tokens or 0 for row in logs)
        guardrail_failures = sum(
            1 for row in logs if row.guardrail_passed is False
        )

        return AIOperationSummary(
            total_requests=len(logs),
            success_count=success_count,
            failure_count=failure_count,
            average_duration_ms=round(avg_ms, 2),
            error_categories=dict(error_counts),
            models_used=models,
            prompt_versions=prompts,
            total_input_tokens=in_tokens,
            total_output_tokens=out_tokens,
            guardrail_failure_count=guardrail_failures,
        )
