from __future__ import annotations

from datetime import date, time
from decimal import Decimal
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from app.schemas.crm import LeadRead
from app.schemas.itineraries import ItineraryRead


class AIJobStatus(str, Enum):
    queued = "queued"
    running = "running"
    succeeded = "succeeded"
    failed = "failed"
    cancelled = "cancelled"


class LeadExtractionRequest(BaseModel):
    message: str = Field(min_length=3, max_length=4000)
    source: str = "manual"


class LeadExtractionResult(BaseModel):
    full_name: Optional[str] = None
    destination: Optional[str] = None
    travel_start_date: Optional[date] = None
    travel_end_date: Optional[date] = None
    budget_amount: Optional[Decimal] = Field(default=None, ge=0)
    budget_currency: str = Field(default="INR", min_length=3, max_length=3)
    traveler_count: Optional[int] = Field(default=None, gt=0, le=50)
    travel_style: Optional[str] = None
    confidence: Decimal = Field(default=Decimal("0"), ge=0, le=1)


class LeadParseCreateRead(BaseModel):
    extracted: LeadExtractionResult
    lead: LeadRead


class ItineraryGenerationRequest(BaseModel):
    destination: str = Field(default="Ladakh", min_length=2, max_length=160)
    start_date: date
    end_date: date
    budget_amount: Decimal = Field(gt=0)
    budget_currency: str = Field(default="INR", min_length=3, max_length=3)
    traveler_count: int = Field(default=1, gt=0, le=50)
    travel_style: str = Field(default="balanced", min_length=2, max_length=120)
    days: Optional[int] = Field(default=None, gt=0, le=31)
    nights: Optional[int] = Field(default=None, ge=0, le=30)
    accommodation_category: str = Field(default="3_star", pattern="^(3_star|4_star|5_star)$")
    meal_plan: str = Field(default="MAP", pattern="^(EP|CP|MAP|AP)$")
    guide_required: bool = False
    vehicle_type: str = Field(default="innova", pattern="^(innova|crysta|xylo|ertiga|eeco_van|tempo_traveller|force_urbania)$")

    @model_validator(mode="after")
    def validate_dates(self) -> ItineraryGenerationRequest:
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        if (self.end_date - self.start_date).days > 30:
            raise ValueError("AI itinerary generation supports trips up to 31 days")
        self.budget_currency = self.budget_currency.upper()
        computed_days = (self.end_date - self.start_date).days + 1
        if self.days is not None and self.days != computed_days:
            raise ValueError("days must match the selected start and end dates")
        if self.nights is not None and self.nights not in {max(computed_days - 1, 0), computed_days}:
            raise ValueError("nights should normally be days - 1")
        return self


class GeneratedItineraryItemType(str, Enum):
    hotel = "hotel"
    activity = "activity"
    transfer = "transfer"


class GeneratedItineraryItem(BaseModel):
    type: GeneratedItineraryItemType
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=1200)
    starts_at: Optional[time]
    ends_at: Optional[time]
    estimated_cost: Decimal = Field(ge=0)
    metadata: dict = Field(default_factory=dict)


class GeneratedItineraryDay(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    items: list[GeneratedItineraryItem] = Field(min_length=1)


class GeneratedItineraryPlan(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    summary: str = Field(min_length=1, max_length=1600)
    days: list[GeneratedItineraryDay] = Field(min_length=1)


class ItineraryGenerationRead(BaseModel):
    model: str
    itinerary: ItineraryRead


class CopilotChatRequest(BaseModel):
    message: str = Field(min_length=2, max_length=4000)


class CopilotChatResponse(BaseModel):
    answer: str
    model: str


class AIJobRead(BaseModel):
    id: UUID
    status: AIJobStatus
    result: dict = Field(default_factory=dict)
