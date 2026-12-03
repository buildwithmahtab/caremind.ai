from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai_operation_log import AIOperationLog


class AIOperationLogRepository:
    def create(
        self,
        db: Session,
        *,
        operation_name: str,
        model_name: str,
        prompt_version: str,
        duration_ms: int,
        status: str,
        error_category: str | None = None,
        input_tokens: int | None = None,
        output_tokens: int | None = None,
        guardrail_passed: bool | None = None,
        guardrail_failed_count: int = 0,
    ) -> AIOperationLog:
        record = AIOperationLog(
            operation_name=operation_name,
            model_name=model_name,
            prompt_version=prompt_version,
            duration_ms=duration_ms,
            status=status,
            error_category=error_category,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            guardrail_passed=guardrail_passed,
            guardrail_failed_count=guardrail_failed_count,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return record

    def list_all(self, db: Session) -> list[AIOperationLog]:
        return list(
            db.scalars(
                select(AIOperationLog).order_by(AIOperationLog.created_at.desc())
            ).all()
        )
