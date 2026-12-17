from __future__ import annotations

from datetime import date, datetime, time
from decimal import Decimal
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PortalMessageSender(str, Enum):
    customer = "customer"
    agent = "agent"
    system = "system"


class PortalCustomerRead(BaseModel):
    id: UUID
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None


class PortalItineraryItemRead(BaseModel):
    id: UUID
    type: str
    title: str
    description: Optional[str] = None
    starts_at: Optional[time] = None
    ends_at: Optional[time] = None
    voucher_url: str


class PortalItineraryDayRead(BaseModel):
    id: UUID
    day_number: int
    title: Optional[str] = None
    date: Optional[date] = None
    items: list[PortalItineraryItemRead]


class PortalItineraryRead(BaseModel):
    id: UUID
    title: str
    destination: str
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    traveler_count: int
    status: str
    vouchers_download_url: str
    days: list[PortalItineraryDayRead]


class PortalDocumentRead(BaseModel):
    id: UUID
    document_type: str
    file_name: str
    expires_at: Optional[date] = None
    download_url: str


class PortalInvoiceRead(BaseModel):
    id: UUID
    invoice_number: str
    status: str
    currency: str
    total_amount: Decimal
    amount_paid: Decimal
    balance_due: Decimal
    due_at: Optional[datetime] = None
    stripe_checkout_url: Optional[str] = None


class PortalPaymentStatusRead(BaseModel):
    currency: str
    total_amount: Decimal
    amount_paid: Decimal
    balance_due: Decimal
    status: str
    invoices: list[PortalInvoiceRead]


class PortalMessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=4000)
    sender_name: Optional[str] = Field(default=None, max_length=120)


class PortalMessageRead(BaseModel):
    id: UUID
    sender_type: PortalMessageSender
    sender_name: str
    body: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CustomerPortalRead(BaseModel):
    booking_id: UUID
    customer: Optional[PortalCustomerRead] = None
    itinerary: PortalItineraryRead
    payment_status: PortalPaymentStatusRead
    documents: list[PortalDocumentRead]
    messages: list[PortalMessageRead]
