from datetime import datetime
from pydantic import BaseModel, Field


class EvaluationRunRequest(BaseModel):
    k: int = Field(default=5, ge=1, le=20)
    random_seed: int = Field(default=42)


class SystemMetrics(BaseModel):
    precision_at_k: float
    recall_at_k: float
    ndcg_at_k: float
    coverage: float
    safety_exclusion_violations: int


class EvaluationRunResponse(BaseModel):
    dataset_version: str
    evaluated_patients: int
    k: int
    random_seed: int
    timestamp: datetime
    caremind_metrics: SystemMetrics
    baseline_metrics: SystemMetrics
    metric_differences: dict[str, float]
    limitations: list[str]
