from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.repositories.patients import PatientRepository
from app.schemas.patient import PatientCreate, PatientUpdate


class PatientService:
    def __init__(self, repository: PatientRepository | None = None):
        self.repository = repository or PatientRepository()

    def list(self, db: Session):
        return self.repository.list(db)

    def get(self, db: Session, patient_id: str):
        patient = self.repository.get(db, patient_id)
        if patient is None:
            raise HTTPException(status_code=404, detail="Patient profile not found")
        return patient

    def create(self, db: Session, payload: PatientCreate):
        return self.repository.create(db, payload)

    def update(self, db: Session, patient_id: str, payload: PatientUpdate):
        return self.repository.update(db, self.get(db, patient_id), payload)

    def delete(self, db: Session, patient_id: str):
        self.repository.delete(db, self.get(db, patient_id))
