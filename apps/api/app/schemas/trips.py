from __future__ import annotations

from datetime import date as Date
from decimal import Decimal
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.bookings import BookingRead
from app.schemas.itineraries import ItineraryRead
from app.schemas.quotations import QuotationPreviewRead, QuotationPricingInput, QuotationRead


class TripCreate(BaseModel):
    title: str = Field(min_length=1)
    destination: str = Field(min_length=1)
    start_date: Optional[Date] = None
    end_date: Optional[Date] = None
    traveler_count: int = Field(default=1, gt=0)
    customer_id: Optional[UUID] = None
    lead_id: Optional[UUID] = None
    status: str = "draft"


class TripCatalogItemAdd(BaseModel):
    dataset_type: str = Field(pattern="^(hotels|hotel_room_rates|vehicles|activities|attractions|restaurants|guides|packages|routes|airports|cost_engine_configs)$")
    catalog_id: UUID
    day_id: Optional[UUID] = None
    service_type: Optional[str] = Field(default=None, pattern="^(hotel|activity|transfer|flight|meal|note)$")
    quantity: Decimal = Field(default=1, gt=0)
    supplier_cost: Decimal = Field(default=0, ge=0)
    selling_price: Optional[Decimal] = Field(default=None, ge=0)
    markup_percent: Decimal = Field(default=0, ge=0)
    tax_percent: Decimal = Field(default=0, ge=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    supplier_name: Optional[str] = None
    meal_plan: Optional[str] = None
    room_type: Optional[str] = None
    package_option_id: Optional[str] = None
    package_option_name: Optional[str] = None
    family_group_id: Optional[str] = None
    family_group_name: Optional[str] = None
    room_count: Optional[int] = Field(default=None, ge=0)
    adult_count: Optional[int] = Field(default=None, ge=0)
    child_count: Optional[int] = Field(default=None, ge=0)
    extra_bed_count: Optional[int] = Field(default=None, ge=0)
    child_with_bed_count: Optional[int] = Field(default=None, ge=0)
    child_no_bed_count: Optional[int] = Field(default=None, ge=0)
    net_rate: Optional[Decimal] = Field(default=None, ge=0)
    given_rate: Optional[Decimal] = Field(default=None, ge=0)
    notes: Optional[str] = None


class TripCustomerUpdate(BaseModel):
    full_name: str = Field(min_length=1)
    email: Optional[str] = None
    phone: Optional[str] = None
    nationality: Optional[str] = None
    passport_number: Optional[str] = None


class TripWorkspaceRead(BaseModel):
    trip: ItineraryRead
    customer: Optional[dict[str, Any]] = None
    bookings: list[BookingRead]
    quotation_preview: QuotationPreviewRead
    totals: dict[str, Decimal]


class TripConfirmResponse(BaseModel):
    trip: ItineraryRead
    bookings: list[BookingRead]


class TripQuotationResponse(BaseModel):
    quotation: QuotationRead


class SuggestedItineraryRead(BaseModel):
    template_id: str
    package_name: str
    days: int
    night_stays: list[str]
    average_cost: Decimal
    template_rows: int
    usage_count: int = 0
    customer_rating: Optional[Decimal] = None


class SuggestedItineraryListResponse(BaseModel):
    items: list[SuggestedItineraryRead]
