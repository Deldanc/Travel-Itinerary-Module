from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class LeadStage(str, Enum):
    new = "new"
    contacted = "contacted"
    follow_up = "follow_up"
    quotation_sent = "quotation_sent"
    negotiation = "negotiation"
    confirmed = "confirmed"
    completed = "completed"
    won = "won"
    lost = "lost"


class LeadCreate(BaseModel):
    full_name: str = Field(default="Guest not provided")
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    destination: Optional[str] = None
    travel_start_date: Optional[date] = None
    travel_end_date: Optional[date] = None
    budget_amount: Optional[Decimal] = None
    budget_currency: str = Field(default="INR", min_length=3, max_length=3)
    traveler_count: int = Field(default=1, gt=0)
    days: Optional[int] = Field(default=None, gt=0, le=31)
    adults: int = Field(default=1, ge=0, le=50)
    children: int = Field(default=0, ge=0, le=50)
    travel_style: Optional[str] = None
    comments: Optional[str] = None
    raw_message: Optional[str] = None
    source_id: Optional[UUID] = None
    assigned_to_user_id: Optional[UUID] = None

    @field_validator("full_name", mode="before")
    @classmethod
    def default_guest_name(cls, value: object) -> str:
        if value is None or not str(value).strip():
            return "Guest not provided"
        return str(value).strip()


class LeadUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    destination: Optional[str] = None
    travel_start_date: Optional[date] = None
    travel_end_date: Optional[date] = None
    budget_amount: Optional[Decimal] = None
    budget_currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    traveler_count: Optional[int] = Field(default=None, gt=0)
    days: Optional[int] = Field(default=None, gt=0, le=31)
    adults: Optional[int] = Field(default=None, ge=0, le=50)
    children: Optional[int] = Field(default=None, ge=0, le=50)
    travel_style: Optional[str] = None
    comments: Optional[str] = None
    raw_message: Optional[str] = None
    source_id: Optional[UUID] = None
    assigned_to_user_id: Optional[UUID] = None

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_optional_guest_name(cls, value: object) -> Optional[str]:
        if value is None:
            return None
        if not str(value).strip():
            return "Guest not provided"
        return str(value).strip()


class LeadStatusUpdate(BaseModel):
    stage: LeadStage


class LeadRead(BaseModel):
    id: UUID
    source_id: Optional[UUID] = None
    assigned_to_user_id: Optional[UUID] = None
    customer_id: Optional[UUID] = None
    stage: LeadStage
    full_name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    destination: Optional[str] = None
    travel_start_date: Optional[date] = None
    travel_end_date: Optional[date] = None
    budget_amount: Optional[Decimal] = None
    budget_currency: str
    traveler_count: int
    days: Optional[int] = None
    adults: int
    children: int
    travel_style: Optional[str] = None
    comments: Optional[str] = None
    raw_message: Optional[str] = None
    ai_confidence: Optional[Decimal] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LeadListResponse(BaseModel):
    items: list[LeadRead]
    total: int
    page: int
    page_size: int
    pages: int


class LeadSourceRead(BaseModel):
    id: UUID
    name: str
    channel: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LeadSourceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    channel: str = Field(default="manual", min_length=1, max_length=80)


class LeadSourceSummary(BaseModel):
    source_id: Optional[UUID] = None
    name: str
    channel: str
    query_count: int
    won_count: int
    latest_query_at: Optional[datetime] = None


class PackageSuggestionRead(BaseModel):
    id: UUID
    title: str
    destination: str
    days: int
    nights: int
    traveler_count: int
    status: str
    match_reason: str
