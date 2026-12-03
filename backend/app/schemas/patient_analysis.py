from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field


class InsightItem(BaseModel):
    """Single extracted personalization signal with mandatory supporting evidence."""

    signal_name: str = Field(min_length=1, max_length=120)
    explanation: str = Field(min_length=1, max_length=400)
    supporting_evidence: str = Field(min_length=1, max_length=400)
    category: str = Field(min_length=1, max_length=80)


class PatientAnalysisStructured(BaseModel):
    """Structured output schema enforced on Gemini responses."""

    primary_concerns: list[InsightItem] = Field(default_factory=list)
    lifestyle_factors: list[InsightItem] = Field(default_factory=list)
    preferences: list[InsightItem] = Field(default_factory=list)
    relevant_context: list[InsightItem] = Field(default_factory=list)
    uncertainties: list[InsightItem] = Field(default_factory=list)
    not_inferred: list[InsightItem] = Field(default_factory=list)


class PatientAnalysisRead(BaseModel):
    """API response schema for a persisted patient profile analysis."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    patient_id: str
    analysis: PatientAnalysisStructured
    prompt_version: str
    model_name: str
    profile_snapshot: dict[str, Any]
    created_at: datetime
