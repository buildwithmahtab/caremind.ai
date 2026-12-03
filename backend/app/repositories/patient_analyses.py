from typing import Any
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.patient_analysis import PatientAnalysis


class PatientAnalysisRepository:
    def create(
        self,
        db: Session,
        *,
        patient_id: str,
        analysis: dict[str, Any],
        prompt_version: str,
        model_name: str,
        profile_snapshot: dict[str, Any],
    ) -> PatientAnalysis:
        record = PatientAnalysis(
            patient_id=patient_id,
            analysis=analysis,
            prompt_version=prompt_version,
            model_name=model_name,
            profile_snapshot=profile_snapshot,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return record

    def get_latest_by_patient(self, db: Session, patient_id: str) -> PatientAnalysis | None:
        stmt = (
            select(PatientAnalysis)
            .where(PatientAnalysis.patient_id == patient_id)
            .order_by(desc(PatientAnalysis.created_at))
            .limit(1)
        )
        return db.scalar(stmt)
