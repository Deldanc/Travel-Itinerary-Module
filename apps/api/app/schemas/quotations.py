from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class QuotationPricingInput(BaseModel):
    currency: str = Field(default="USD", min_length=3, max_length=3)
    hotel_markup_percent: Decimal = Field(default=0, ge=0)
    transport_markup_percent: Decimal = Field(default=0, ge=0)
    activity_markup_percent: Decimal = Field(default=0, ge=0)
    default_markup_percent: Decimal = Field(default=0, ge=0)
    gst_percent: Decimal = Field(default=0, ge=0)
    discount_amount: Decimal = Field(default=0, ge=0)
    inclusions: Optional[str] = None
    exclusions: Optional[str] = None
    terms: Optional[str] = None


class QuotationUpdate(BaseModel):
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    hotel_markup_percent: Optional[Decimal] = Field(default=None, ge=0)
    transport_markup_percent: Optional[Decimal] = Field(default=None, ge=0)
    activity_markup_percent: Optional[Decimal] = Field(default=None, ge=0)
    default_markup_percent: Optional[Decimal] = Field(default=None, ge=0)
    gst_percent: Optional[Decimal] = Field(default=None, ge=0)
    discount_amount: Optional[Decimal] = Field(default=None, ge=0)
    inclusions: Optional[str] = None
    exclusions: Optional[str] = None
    terms: Optional[str] = None
    status: Optional[str] = None


class QuotationLineItemRead(BaseModel):
    id: Optional[UUID] = None
    itinerary_item_id: Optional[UUID] = None
    category: str
    description: str
    quantity: Decimal
    unit_price: Decimal
    markup_percent: Decimal
    markup_amount: Decimal
    tax_rate: Decimal
    tax_amount: Decimal
    line_total: Decimal
    position: int

    model_config = ConfigDict(from_attributes=True)


class QuotationRead(BaseModel):
    id: UUID
    itinerary_id: Optional[UUID] = None
    lead_id: Optional[UUID] = None
    customer_id: Optional[UUID] = None
    quote_number: str
    currency: str
    hotel_markup_percent: Decimal
    transport_markup_percent: Decimal
    activity_markup_percent: Decimal
    default_markup_percent: Decimal
    gst_percent: Decimal
    discount_amount: Decimal
    subtotal: Decimal
    markup_total: Decimal
    tax_total: Decimal
    grand_total: Decimal
    inclusions: Optional[str] = None
    exclusions: Optional[str] = None
    terms: Optional[str] = None
    status: str
    share_token: Optional[str] = None
    line_items: list[QuotationLineItemRead]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class QuotationPreviewRead(BaseModel):
    itinerary_id: UUID
    quote_number: str
    currency: str
    subtotal: Decimal
    markup_total: Decimal
    tax_total: Decimal
    discount_amount: Decimal
    grand_total: Decimal
    line_items: list[QuotationLineItemRead]


class ShareLinkRead(BaseModel):
    share_token: str
    share_url: str
