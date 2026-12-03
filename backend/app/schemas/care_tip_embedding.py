from pydantic import BaseModel, Field


class EmbeddingIndexResponse(BaseModel):
    indexed_count: int
    skipped_count: int
    failed_count: int
    model_name: str
    embedding_version: str


class RetrieveTipsRequest(BaseModel):
    top_k: int = Field(default=5, ge=1, le=20)


class RetrievedCareTip(BaseModel):
    care_tip_id: str
    title: str
    category: str
    description: str
    similarity_score: float
    safety_notice: str = (
        "Retrieved candidate only. Semantic relevance is not clinical suitability; "
        "subsequent eligibility and contraindication checks are required."
    )


class RetrieveTipsResponse(BaseModel):
    patient_id: str
    analysis_id: str
    embedding_model: str
    top_k: int
    results: list[RetrievedCareTip]
    notice: str = (
        "Semantic similarity measures topic relevance only—not medical suitability, "
        "safety, or clinical approval."
    )
