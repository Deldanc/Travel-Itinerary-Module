from datetime import date
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, Field


class AIJobStatus(StrEnum):
    queued = "queued"
    running = "running"
    succeeded = "succeeded"
    failed = "failed"
    cancelled = "cancelled"


class LeadExtractionRequest(BaseModel):
    message: str = Field(min_length=3)
    source: str = "manual"


class LeadExtractionResult(BaseModel):
    destination: str | None = None
    travel_start_date: date | None = None
    travel_end_date: date | None = None
    budget_amount: float | None = None
    traveler_count: int | None = None
    confidence: float = 0.0


class ItineraryGenerationRequest(BaseModel):
    destination: str
    start_date: date
    end_date: date
    budget_amount: float | None = None
    traveler_count: int = Field(default=1, gt=0)
    travel_style: str = "balanced"


class AIJobRead(BaseModel):
    id: UUID
    status: AIJobStatus
    result: dict = {}
