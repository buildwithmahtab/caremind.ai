from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class TranscriptionResponse(BaseModel):
    transcript: str
    model_name: str


class ChatTurnRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    language_hint: str = Field(default="hinglish", max_length=40)


class ConversationTurnRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    patient_id: str
    role: str
    content: str
    language_hint: str
    emergency_escalated: bool
    created_at: datetime


class ChatTurnResponse(BaseModel):
    patient_id: str
    user_message: str
    assistant_reply: str
    emergency_escalated: bool
    matched_emergency_rules: list[str]
    tools_used: list[str]
    model_name: str
    prompt_version: str
