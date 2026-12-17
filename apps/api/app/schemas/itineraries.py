from __future__ import annotations

from datetime import date as Date, datetime, time
from decimal import Decimal
from enum import Enum
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ItineraryItemType(str, Enum):
    hotel = "hotel"
    activity = "activity"
    transfer = "transfer"
    flight = "flight"
    meal = "meal"
    note = "note"


class ItineraryCreate(BaseModel):
    title: str = Field(min_length=1)
    destination: str = Field(min_length=1)
    start_date: Optional[Date] = None
    end_date: Optional[Date] = None
    traveler_count: int = Field(default=1, gt=0)
    status: str = "draft"
    lead_id: Optional[UUID] = None
    customer_id: Optional[UUID] = None


class ItineraryUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1)
    destination: Optional[str] = Field(default=None, min_length=1)
    start_date: Optional[Date] = None
    end_date: Optional[Date] = None
    traveler_count: Optional[int] = Field(default=None, gt=0)
    status: Optional[str] = None
    lead_id: Optional[UUID] = None
    customer_id: Optional[UUID] = None


class ItineraryDayCreate(BaseModel):
    title: Optional[str] = None
    date: Optional[Date] = None


class ItineraryDayUpdate(BaseModel):
    title: Optional[str] = None
    date: Optional[Date] = None


class ItineraryItemCreate(BaseModel):
    type: ItineraryItemType
    title: str = Field(min_length=1)
    description: Optional[str] = None
    starts_at: Optional[time] = None
    ends_at: Optional[time] = None
    supplier_id: Optional[UUID] = None
    cost_amount: Optional[Decimal] = Field(default=None, ge=0)
    cost_currency: str = Field(default="USD", min_length=3, max_length=3)
    metadata: dict[str, Any] = Field(default_factory=dict)


class ItineraryItemUpdate(BaseModel):
    type: Optional[ItineraryItemType] = None
    title: Optional[str] = Field(default=None, min_length=1)
    description: Optional[str] = None
    starts_at: Optional[time] = None
    ends_at: Optional[time] = None
    supplier_id: Optional[UUID] = None
    cost_amount: Optional[Decimal] = Field(default=None, ge=0)
    cost_currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    metadata: Optional[dict[str, Any]] = None


class ItineraryItemRead(BaseModel):
    id: UUID
    itinerary_day_id: UUID
    type: ItineraryItemType
    position: int
    title: str
    description: Optional[str] = None
    starts_at: Optional[time] = None
    ends_at: Optional[time] = None
    supplier_id: Optional[UUID] = None
    cost_amount: Optional[Decimal] = None
    cost_currency: str
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ItineraryDayRead(BaseModel):
    id: UUID
    itinerary_id: UUID
    day_number: int
    title: Optional[str] = None
    date: Optional[Date] = None
    items: list[ItineraryItemRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ItineraryRead(BaseModel):
    id: UUID
    title: str
    destination: str
    start_date: Optional[Date] = None
    end_date: Optional[Date] = None
    traveler_count: int
    status: str
    lead_id: Optional[UUID] = None
    customer_id: Optional[UUID] = None
    days: list[ItineraryDayRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ItineraryListResponse(BaseModel):
    items: list[ItineraryRead]
    total: int
    page: int
    page_size: int
    pages: int


class ReorderDaysRequest(BaseModel):
    day_ids: list[UUID] = Field(min_length=1)


class ReorderItemsRequest(BaseModel):
    day_id: UUID
    item_ids: list[UUID]


class MoveItemRequest(BaseModel):
    target_day_id: UUID
    item_ids: list[UUID]

    @model_validator(mode="after")
    def validate_item_ids(self) -> MoveItemRequest:
        if not self.item_ids:
            raise ValueError("item_ids must not be empty")
        return self
