from datetime import datetime, timezone
from uuid import uuid4
from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Patient(Base):
    __tablename__ = "patients"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    owner_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    display_name: Mapped[str] = mapped_column(String(100), index=True)
    age: Mapped[int] = mapped_column(Integer)
    language: Mapped[str] = mapped_column(String(40), default="English")
    conditions: Mapped[list[str]] = mapped_column(JSON, default=list)
    lifestyle: Mapped[dict[str, str]] = mapped_column(JSON, default=dict)
    preferences: Mapped[list[str]] = mapped_column(JSON, default=list)
    fitness_goals: Mapped[list[str]] = mapped_column(JSON, default=list)
    medical_restrictions: Mapped[list[str]] = mapped_column(JSON, default=list)
    recent_updates: Mapped[list[str]] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
