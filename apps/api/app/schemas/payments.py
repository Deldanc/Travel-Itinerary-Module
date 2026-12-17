from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class InvoiceStatus(str, Enum):
    draft = "draft"
    issued = "issued"
    partially_paid = "partially_paid"
    paid = "paid"
    void = "void"
    overdue = "overdue"


class PaymentStatus(str, Enum):
    pending = "pending"
    succeeded = "succeeded"
    failed = "failed"
    refunded = "refunded"


class PaymentMethod(str, Enum):
    cash = "cash"
    bank_transfer = "bank_transfer"
    card = "card"
    stripe = "stripe"
    other = "other"


class CustomerLedgerEntryType(str, Enum):
    invoice = "invoice"
    payment = "payment"
    adjustment = "adjustment"
    refund = "refund"


class InvoiceLineItemCreate(BaseModel):
    description: str = Field(min_length=1)
    quantity: Decimal = Field(default=Decimal("1"), gt=0)
    unit_price: Decimal = Field(default=Decimal("0"), ge=0)
    tax_amount: Decimal = Field(default=Decimal("0"), ge=0)
    line_total: Optional[Decimal] = Field(default=None, ge=0)
    position: int = Field(default=0, ge=0)


class InvoiceCreate(BaseModel):
    customer_id: Optional[UUID] = None
    quotation_id: Optional[UUID] = None
    currency: str = Field(default="USD", min_length=3, max_length=3)
    status: InvoiceStatus = InvoiceStatus.issued
    due_at: Optional[datetime] = None
    notes: Optional[str] = None
    line_items: list[InvoiceLineItemCreate] = Field(default_factory=list)


class InvoiceFromQuotationCreate(BaseModel):
    due_at: Optional[datetime] = None
    notes: Optional[str] = None
    status: InvoiceStatus = InvoiceStatus.issued


class InvoiceUpdate(BaseModel):
    status: Optional[InvoiceStatus] = None
    due_at: Optional[datetime] = None
    notes: Optional[str] = None


class PaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    method: PaymentMethod = PaymentMethod.bank_transfer
    status: PaymentStatus = PaymentStatus.succeeded
    reference: Optional[str] = None
    received_at: Optional[datetime] = None


class StripeCheckoutCreate(BaseModel):
    success_url: Optional[str] = None
    cancel_url: Optional[str] = None


class StripeCheckoutRead(BaseModel):
    checkout_session_id: str
    checkout_url: str


class InvoiceLineItemRead(BaseModel):
    id: UUID
    invoice_id: UUID
    description: str
    quantity: Decimal
    unit_price: Decimal
    tax_amount: Decimal
    line_total: Decimal
    position: int

    model_config = ConfigDict(from_attributes=True)


class PaymentRecordRead(BaseModel):
    id: UUID
    invoice_id: UUID
    customer_id: Optional[UUID] = None
    amount: Decimal
    currency: str
    method: PaymentMethod
    status: PaymentStatus
    reference: Optional[str] = None
    stripe_checkout_session_id: Optional[str] = None
    stripe_payment_intent_id: Optional[str] = None
    received_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CustomerLedgerEntryRead(BaseModel):
    id: UUID
    customer_id: UUID
    invoice_id: Optional[UUID] = None
    payment_id: Optional[UUID] = None
    entry_type: CustomerLedgerEntryType
    debit: Decimal
    credit: Decimal
    currency: str
    memo: Optional[str] = None
    posted_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InvoiceRead(BaseModel):
    id: UUID
    customer_id: Optional[UUID] = None
    quotation_id: Optional[UUID] = None
    invoice_number: str
    status: InvoiceStatus
    currency: str
    subtotal: Decimal
    tax_total: Decimal
    discount_total: Decimal
    total_amount: Decimal
    amount_paid: Decimal
    balance_due: Decimal
    issued_at: Optional[datetime] = None
    due_at: Optional[datetime] = None
    notes: Optional[str] = None
    stripe_checkout_session_id: Optional[str] = None
    stripe_checkout_url: Optional[str] = None
    line_items: list[InvoiceLineItemRead] = Field(default_factory=list)
    payments: list[PaymentRecordRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InvoiceListResponse(BaseModel):
    items: list[InvoiceRead]
    total: int
    page: int
    page_size: int
    pages: int


class PaymentsSummaryRead(BaseModel):
    invoice_count: int
    outstanding_balance: Decimal
    total_invoiced: Decimal
    total_collected: Decimal


class CustomerLedgerRead(BaseModel):
    customer_id: UUID
    balance: Decimal
    entries: list[CustomerLedgerEntryRead]
