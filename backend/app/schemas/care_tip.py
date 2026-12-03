from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class CareTipBase(BaseModel):
    title: str = Field(min_length=4, max_length=180)
    description: str = Field(min_length=10)
    category: str = Field(min_length=2, max_length=60)
    tags: list[str] = Field(default_factory=list)
    target_conditions: list[str] = Field(default_factory=list)
    contraindications: list[str] = Field(default_factory=list)
    language: str = Field(default="English", max_length=40)
    content_status: str = Field(default="demo", max_length=30)


class CareTipCreate(CareTipBase):
    pass


class CareTipRead(CareTipBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    is_demo: bool
    created_at: datetime
