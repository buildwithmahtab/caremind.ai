from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.conversation_turn import ConversationTurn


class ConversationTurnRepository:
    def create(
        self,
        db: Session,
        *,
        patient_id: str,
        role: str,
        content: str,
        language_hint: str = "hinglish",
        emergency_escalated: bool = False,
    ) -> ConversationTurn:
        turn = ConversationTurn(
            patient_id=patient_id,
            role=role,
            content=content,
            language_hint=language_hint,
            emergency_escalated=emergency_escalated,
        )
        db.add(turn)
        db.commit()
        db.refresh(turn)
        return turn

    def list_by_patient(
        self,
        db: Session,
        patient_id: str,
        *,
        limit: int = 20,
    ) -> list[ConversationTurn]:
        stmt = (
            select(ConversationTurn)
            .where(ConversationTurn.patient_id == patient_id)
            .order_by(ConversationTurn.created_at.asc())
            .limit(limit)
        )
        return list(db.scalars(stmt).all())
