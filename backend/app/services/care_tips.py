from sqlalchemy.orm import Session
from app.repositories.care_tips import CareTipRepository


class CareTipService:
    def __init__(self, repository: CareTipRepository | None = None):
        self.repository = repository or CareTipRepository()

    def list(self, db: Session, category: str | None = None):
        return self.repository.list(db, category)

    def get(self, db: Session, tip_id: str):
        return self.repository.get(db, tip_id)
