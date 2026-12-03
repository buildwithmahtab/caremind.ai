import hashlib
import logging
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.care_tip import CareTip
from app.repositories.care_tip_embeddings import CareTipEmbeddingRepository
from app.repositories.care_tips import CareTipRepository
from app.schemas.care_tip_embedding import EmbeddingIndexResponse
from app.services.embedding_client import GeminiEmbeddingClient, TASK_TYPE_DOCUMENT
from app.services.gemini_client import (
    GeminiAPIError,
    GeminiConfigurationError,
    GeminiInvalidOutputError,
)

logger = logging.getLogger(__name__)

EMBEDDING_VERSION = "care_tip_embedding_v1"


def build_tip_document(tip: CareTip) -> str:
    tags = ", ".join(tip.tags or [])
    conditions = ", ".join(tip.target_conditions or [])
    return (
        f"Title: {tip.title}\n"
        f"Category: {tip.category}\n"
        f"Description: {tip.description}\n"
        f"Tags: {tags}\n"
        f"Target conditions: {conditions}"
    )


def compute_content_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


class CareTipIndexingService:
    def __init__(
        self,
        tip_repository: CareTipRepository | None = None,
        embedding_repository: CareTipEmbeddingRepository | None = None,
        embedding_client: GeminiEmbeddingClient | None = None,
    ):
        self.tip_repository = tip_repository or CareTipRepository()
        self.embedding_repository = embedding_repository or CareTipEmbeddingRepository()
        self.embedding_client = embedding_client

    def index_all(self, db: Session) -> EmbeddingIndexResponse:
        tips = self.tip_repository.list(db)
        existing_map = {
            row.care_tip_id: row for row in self.embedding_repository.list_all(db)
        }
        client = self.embedding_client or GeminiEmbeddingClient()

        indexed_count = 0
        skipped_count = 0
        failed_count = 0

        for tip in tips:
            doc_text = build_tip_document(tip)
            content_hash = compute_content_hash(doc_text)
            existing = existing_map.get(tip.id)

            if (
                existing is not None
                and existing.content_hash == content_hash
                and existing.model_name == client.model_name
                and existing.embedding_version == EMBEDDING_VERSION
            ):
                skipped_count += 1
                continue

            try:
                vector = client.embed_text(doc_text, task_type=TASK_TYPE_DOCUMENT)
                self.embedding_repository.upsert(
                    db,
                    care_tip_id=tip.id,
                    embedding=vector,
                    model_name=client.model_name,
                    content_hash=content_hash,
                    embedding_version=EMBEDDING_VERSION,
                )
                indexed_count += 1
            except GeminiConfigurationError as exc:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail=str(exc),
                ) from exc
            except (GeminiAPIError, GeminiInvalidOutputError) as exc:
                logger.warning("Failed to index care tip %s: %s", tip.id, exc)
                failed_count += 1

        return EmbeddingIndexResponse(
            indexed_count=indexed_count,
            skipped_count=skipped_count,
            failed_count=failed_count,
            model_name=client.model_name,
            embedding_version=EMBEDDING_VERSION,
        )
