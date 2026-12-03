from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.care_tip import CareTip


class CareTipRepository:
    def list(self, db: Session, category: str | None = None) -> list[CareTip]:
        statement = select(CareTip).order_by(CareTip.category, CareTip.title)
        if category:
            statement = statement.where(CareTip.category == category)
        return list(db.scalars(statement).all())

    def get(self, db: Session, tip_id: str) -> CareTip | None:
        return db.get(CareTip, tip_id)
