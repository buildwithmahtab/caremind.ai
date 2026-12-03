from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.patient import Patient
from app.schemas.patient import PatientCreate, PatientUpdate


class PatientRepository:
    def list(self, db: Session) -> list[Patient]:
        return list(db.scalars(select(Patient).order_by(Patient.display_name)).all())

    def get(self, db: Session, patient_id: str) -> Patient | None:
        return db.get(Patient, patient_id)

    def create(self, db: Session, payload: PatientCreate) -> Patient:
        patient = Patient(**payload.model_dump())
        db.add(patient)
        db.commit()
        db.refresh(patient)
        return patient

    def update(self, db: Session, patient: Patient, payload: PatientUpdate) -> Patient:
        for key, value in payload.model_dump(exclude_unset=True).items():
            setattr(patient, key, value)
        db.commit()
        db.refresh(patient)
        return patient

    def delete(self, db: Session, patient: Patient) -> None:
        db.delete(patient)
        db.commit()
