from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class BookingType(str, Enum):
    hotel = "hotel"
    flight = "flight"
    activity = "activity"
    transfer = "transfer"
    insurance = "insurance"
    visa = "visa"
    other = "other"


class BookingStatus(str, Enum):
    pending = "pending"
    requested = "requested"
    confirmed = "confirmed"
    voucher_sent = "voucher_sent"
    cancelled = "cancelled"
    completed = "completed"


class BookingBase(BaseModel):
    type: BookingType
    status: BookingStatus = BookingStatus.pending
    guest_name: str = Field(min_length=1, max_length=160)
    service_name: str = Field(min_length=1, max_length=180)
    destination: Optional[str] = None
    supplier_name: Optional[str] = None
    confirmation_number: Optional[str] = None
    voucher_url: Optional[str] = None
    travel_date: Optional[date] = None
    cost_amount: Optional[Decimal] = Field(default=None, ge=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    notes: Optional[str] = None
    itinerary_id: Optional[UUID] = None
    customer_id: Optional[UUID] = None
    supplier_id: Optional[UUID] = None


class BookingCreate(BookingBase):
    pass


class BookingUpdate(BaseModel):
    type: Optional[BookingType] = None
    status: Optional[BookingStatus] = None
    guest_name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    service_name: Optional[str] = Field(default=None, min_length=1, max_length=180)
    destination: Optional[str] = None
    supplier_name: Optional[str] = None
    confirmation_number: Optional[str] = None
    voucher_url: Optional[str] = None
    travel_date: Optional[date] = None
    cost_amount: Optional[Decimal] = Field(default=None, ge=0)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    notes: Optional[str] = None
    itinerary_id: Optional[UUID] = None
    customer_id: Optional[UUID] = None
    supplier_id: Optional[UUID] = None


class BookingStatusUpdate(BaseModel):
    status: BookingStatus


class BookingRead(BookingBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class BookingListResponse(BaseModel):
    items: list[BookingRead]
    total: int
    page: int
    page_size: int
    pages: int


class BookingSummary(BaseModel):
    total: int
    pending: int
    confirmed: int
    voucher_sent: int
    cancelled: int
    completed: int
    upcoming: int
