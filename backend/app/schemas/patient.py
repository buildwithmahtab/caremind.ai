from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class PatientBase(BaseModel):
    display_name: str = Field(min_length=2, max_length=100)
    age: int = Field(ge=0, le=120)
    language: str = Field(default="English", max_length=40)
    conditions: list[str] = Field(default_factory=list)
    lifestyle: dict[str, str] = Field(default_factory=dict)
    preferences: list[str] = Field(default_factory=list)
    fitness_goals: list[str] = Field(default_factory=list)
    medical_restrictions: list[str] = Field(default_factory=list)
    recent_updates: list[str] = Field(default_factory=list)


class PatientCreate(PatientBase):
    pass


class PatientUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=100)
    age: int | None = Field(default=None, ge=0, le=120)
    language: str | None = Field(default=None, max_length=40)
    conditions: list[str] | None = None
    lifestyle: dict[str, str] | None = None
    preferences: list[str] | None = None
    fitness_goals: list[str] | None = None
    medical_restrictions: list[str] | None = None
    recent_updates: list[str] | None = None


class PatientRead(PatientBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: datetime
