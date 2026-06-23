from datetime import date, datetime
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class LeadStage(StrEnum):
    new = "new"
    contacted = "contacted"
    follow_up = "follow_up"
    quotation_sent = "quotation_sent"
    negotiation = "negotiation"
    won = "won"
    lost = "lost"


class LeadCreate(BaseModel):
    full_name: str = Field(min_length=1)
    email: EmailStr | None = None
    phone: str | None = None
    destination: str | None = None
    travel_start_date: date | None = None
    travel_end_date: date | None = None
    budget_amount: float | None = None
    budget_currency: str = "USD"
    traveler_count: int = Field(default=1, gt=0)
    travel_style: str | None = None
    raw_message: str | None = None


class LeadRead(LeadCreate):
    id: UUID
    stage: LeadStage
    created_at: datetime
