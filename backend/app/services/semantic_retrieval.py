import math
from typing import Any
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.repositories.care_tip_embeddings import CareTipEmbeddingRepository
from app.repositories.care_tips import CareTipRepository
from app.repositories.patient_analyses import PatientAnalysisRepository
from app.repositories.patients import PatientRepository
from app.schemas.care_tip_embedding import RetrievedCareTip, RetrieveTipsResponse
from app.services.embedding_client import GeminiEmbeddingClient, TASK_TYPE_QUERY
from app.services.gemini_client import (
    GeminiAPIError,
    GeminiConfigurationError,
    GeminiInvalidOutputError,
)


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if len(vec_a) != len(vec_b) or len(vec_a) == 0:
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def build_patient_search_context(analysis_data: dict[str, Any]) -> str:
    """Build a concise, evidence-based search query from saved Phase 2 insights."""
    sections = []
    for key, label in (
        ("primary_concerns", "Primary concerns"),
        ("lifestyle_factors", "Lifestyle factors"),
        ("preferences", "Preferences"),
        ("relevant_context", "Relevant context"),
    ):
        items = analysis_data.get(key) or []
        signals = [
            f"{item.get('signal_name', '')}: {item.get('explanation', '')}".strip(": ")
            for item in items
            if item.get("signal_name")
        ]
        if signals:
            sections.append(f"{label}: {'; '.join(signals)}")

    return "\n".join(sections)


class SemanticRetrievalService:
    def __init__(
        self,
        patient_repository: PatientRepository | None = None,
        analysis_repository: PatientAnalysisRepository | None = None,
        tip_repository: CareTipRepository | None = None,
        embedding_repository: CareTipEmbeddingRepository | None = None,
        embedding_client: GeminiEmbeddingClient | None = None,
    ):
        self.patient_repository = patient_repository or PatientRepository()
        self.analysis_repository = analysis_repository or PatientAnalysisRepository()
        self.tip_repository = tip_repository or CareTipRepository()
        self.embedding_repository = embedding_repository or CareTipEmbeddingRepository()
        self.embedding_client = embedding_client

    def retrieve_tips(
        self,
        db: Session,
        patient_id: str,
        *,
        top_k: int = 5,
    ) -> RetrieveTipsResponse:
        patient = self.patient_repository.get(db, patient_id)
        if patient is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Patient profile not found",
            )

        analysis = self.analysis_repository.get_latest_by_patient(db, patient_id)
        if analysis is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No saved Phase 2 analysis found for this patient. Run Analyze Profile first.",
            )

        search_context = build_patient_search_context(analysis.analysis)
        if not search_context:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Saved patient analysis contains no extractable search signals.",
            )

        stored_embeddings = self.embedding_repository.list_all(db)
        if not stored_embeddings:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No care-tip embeddings are indexed yet. Run care-tip indexing first.",
            )

        client = self.embedding_client or GeminiEmbeddingClient()
        try:
            query_vector = client.embed_text(search_context, task_type=TASK_TYPE_QUERY)
        except GeminiConfigurationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
        except (GeminiAPIError, GeminiInvalidOutputError) as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc

        tips_by_id = {tip.id: tip for tip in self.tip_repository.list(db)}
        scored: list[RetrievedCareTip] = []
        for emb in stored_embeddings:
            tip = tips_by_id.get(emb.care_tip_id)
            if tip is None:
                continue
            score = cosine_similarity(query_vector, emb.embedding)
            scored.append(
                RetrievedCareTip(
                    care_tip_id=tip.id,
                    title=tip.title,
                    category=tip.category,
                    description=tip.description,
                    similarity_score=round(score, 4),
                )
            )

        scored.sort(key=lambda item: item.similarity_score, reverse=True)

        return RetrieveTipsResponse(
            patient_id=patient.id,
            analysis_id=analysis.id,
            embedding_model=client.model_name,
            top_k=top_k,
            results=scored[:top_k],
        )
