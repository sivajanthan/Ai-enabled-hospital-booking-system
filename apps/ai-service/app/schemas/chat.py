from typing import List, Optional
from pydantic import BaseModel, Field


class HistoryMessage(BaseModel):
    role: str
    content: str = Field(..., max_length=2000)


class DoctorCatalogItem(BaseModel):
    id: str
    fullName: str
    specialty: str
    departmentName: str
    consultationFee: int
    bio: str = ""
    availableSlots: List[str] = Field(default_factory=list)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=600)
    history: List[HistoryMessage] = Field(default_factory=list)
    doctors_catalog: List[DoctorCatalogItem] = Field(default_factory=list)
    model_name: str = "gpt-4o-mini"
    max_tokens: int = Field(default=350, ge=50, le=800)


class ChatResponse(BaseModel):
    reply: str
    governance_flag: str = "SAFE"
    recommended_doctor_ids: List[str] = Field(default_factory=list)
    tokens_used: int = 0
    model: str
    notes: Optional[str] = None
