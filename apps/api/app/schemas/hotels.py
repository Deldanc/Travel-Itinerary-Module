from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class HotelBase(BaseModel):
    supplier_id: Optional[UUID] = None
    name: str = Field(min_length=1)
    destination: str = Field(min_length=1)
    address: Optional[str] = None
    star_rating: Optional[Decimal] = Field(default=None, ge=0, le=5)
    description: Optional[str] = None
    amenities: list[str] = Field(default_factory=list)
    is_active: bool = True


class HotelCreate(HotelBase):
    pass


class HotelUpdate(BaseModel):
    supplier_id: Optional[UUID] = None
    name: Optional[str] = Field(default=None, min_length=1)
    destination: Optional[str] = Field(default=None, min_length=1)
    address: Optional[str] = None
    star_rating: Optional[Decimal] = Field(default=None, ge=0, le=5)
    description: Optional[str] = None
    amenities: Optional[list[str]] = None
    is_active: Optional[bool] = None


class HotelRead(HotelBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class HotelListResponse(BaseModel):
    items: list[HotelRead]
    total: int
    page: int
    page_size: int
    pages: int


class HotelRoomTypeCreate(BaseModel):
    name: str = Field(min_length=1)
    occupancy: int = Field(default=2, gt=0)
    description: Optional[str] = None


class HotelRoomTypeUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1)
    occupancy: Optional[int] = Field(default=None, gt=0)
    description: Optional[str] = None


class HotelRoomTypeRead(HotelRoomTypeCreate):
    id: UUID
    hotel_id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class HotelSeasonalRateCreate(BaseModel):
    starts_on: date
    ends_on: date
    currency: str = Field(default="USD", min_length=3, max_length=3)
    base_rate: Decimal = Field(ge=0)
    markup_percent: Decimal = Field(default=0, ge=0)
    availability: Optional[int] = Field(default=None, ge=0)


class HotelSeasonalRateUpdate(BaseModel):
    starts_on: Optional[date] = None
    ends_on: Optional[date] = None
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    base_rate: Optional[Decimal] = Field(default=None, ge=0)
    markup_percent: Optional[Decimal] = Field(default=None, ge=0)
    availability: Optional[int] = Field(default=None, ge=0)


class HotelSeasonalRateRead(HotelSeasonalRateCreate):
    id: UUID
    room_type_id: UUID

    model_config = ConfigDict(from_attributes=True)


class HotelImageCreate(BaseModel):
    url: str = Field(min_length=1)
    alt_text: Optional[str] = None
    position: int = Field(default=0, ge=0)


class HotelImageUpdate(BaseModel):
    url: Optional[str] = Field(default=None, min_length=1)
    alt_text: Optional[str] = None
    position: Optional[int] = Field(default=None, ge=0)


class HotelImageRead(HotelImageCreate):
    id: UUID
    hotel_id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class HotelAvailabilityCreate(BaseModel):
    date: date
    available_rooms: int = Field(ge=0)
    stop_sell: bool = False


class HotelAvailabilityUpdate(BaseModel):
    date: Optional[date] = None
    available_rooms: Optional[int] = Field(default=None, ge=0)
    stop_sell: Optional[bool] = None


class HotelAvailabilityRead(HotelAvailabilityCreate):
    id: UUID
    room_type_id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class HotelRoomTypeProfileRead(HotelRoomTypeRead):
    seasonal_rates: list[HotelSeasonalRateRead] = Field(default_factory=list)
    availability: list[HotelAvailabilityRead] = Field(default_factory=list)


class HotelProfileRead(HotelRead):
    room_types: list[HotelRoomTypeProfileRead] = Field(default_factory=list)
    images: list[HotelImageRead] = Field(default_factory=list)
