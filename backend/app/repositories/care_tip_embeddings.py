from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.care_tip_embedding import CareTipEmbedding


class CareTipEmbeddingRepository:
    def list_all(self, db: Session) -> list[CareTipEmbedding]:
        return list(db.scalars(select(CareTipEmbedding)).all())

    def get_by_tip_id(self, db: Session, care_tip_id: str) -> CareTipEmbedding | None:
        stmt = select(CareTipEmbedding).where(CareTipEmbedding.care_tip_id == care_tip_id)
        return db.scalar(stmt)

    def upsert(
        self,
        db: Session,
        *,
        care_tip_id: str,
        embedding: list[float],
        model_name: str,
        content_hash: str,
        embedding_version: str,
    ) -> CareTipEmbedding:
        existing = self.get_by_tip_id(db, care_tip_id)
        if existing is not None:
            existing.embedding = embedding
            existing.model_name = model_name
            existing.content_hash = content_hash
            existing.embedding_version = embedding_version
            db.commit()
            db.refresh(existing)
            return existing

        record = CareTipEmbedding(
            care_tip_id=care_tip_id,
            embedding=embedding,
            model_name=model_name,
            content_hash=content_hash,
            embedding_version=embedding_version,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return record
