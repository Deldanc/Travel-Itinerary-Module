from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class SupplierType(str, Enum):
    hotel = "hotel"
    activity = "activity"
    transport = "transport"
    guide = "guide"
    restaurant = "restaurant"
    other = "other"


class LedgerEntryType(str, Enum):
    debit = "debit"
    credit = "credit"


class SupplierBase(BaseModel):
    type: SupplierType
    name: str = Field(min_length=1)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    address: Optional[str] = None
    destination: Optional[str] = None
    payment_terms: Optional[str] = None
    tax_id: Optional[str] = None
    is_active: bool = True
    metadata: dict[str, Any] = Field(default_factory=dict)


class SupplierCreate(SupplierBase):
    pass


class SupplierUpdate(BaseModel):
    type: Optional[SupplierType] = None
    name: Optional[str] = Field(default=None, min_length=1)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    address: Optional[str] = None
    destination: Optional[str] = None
    payment_terms: Optional[str] = None
    tax_id: Optional[str] = None
    is_active: Optional[bool] = None
    metadata: Optional[dict[str, Any]] = None


class SupplierRead(SupplierBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SupplierContactCreate(BaseModel):
    full_name: str = Field(min_length=1)
    role: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    is_primary: bool = False


class SupplierContactUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1)
    role: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    is_primary: Optional[bool] = None


class SupplierContactRead(SupplierContactCreate):
    id: UUID
    supplier_id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SupplierLedgerEntryCreate(BaseModel):
    entry_type: LedgerEntryType
    amount: Decimal = Field(gt=0)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    memo: Optional[str] = None
    reference: Optional[str] = None
    posted_at: Optional[datetime] = None


class SupplierLedgerEntryUpdate(BaseModel):
    entry_type: Optional[LedgerEntryType] = None
    amount: Optional[Decimal] = Field(default=None, gt=0)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    memo: Optional[str] = None
    reference: Optional[str] = None
    posted_at: Optional[datetime] = None


class SupplierLedgerEntryRead(BaseModel):
    id: UUID
    supplier_id: UUID
    entry_type: LedgerEntryType
    amount: Decimal
    currency: str
    memo: Optional[str] = None
    reference: Optional[str] = None
    posted_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SupplierProfileRead(SupplierRead):
    contacts: list[SupplierContactRead] = Field(default_factory=list)
    ledger_entries: list[SupplierLedgerEntryRead] = Field(default_factory=list)
    ledger_balance: Decimal = Decimal("0")


class SupplierListResponse(BaseModel):
    items: list[SupplierRead]
    total: int
    page: int
    page_size: int
    pages: int
