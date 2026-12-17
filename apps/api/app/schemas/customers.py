from __future__ import annotations

from datetime import date, datetime
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class CustomerBase(BaseModel):
    full_name: str = Field(min_length=1)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    age: Optional[int] = Field(default=None, ge=0, le=120)
    gender: Optional[str] = None
    address: Optional[str] = None
    nationality: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    preferences: dict[str, Any] = Field(default_factory=dict)
    date_of_birth: Optional[date] = None
    passport_number: Optional[str] = None
    tags: list[str] = Field(default_factory=list)


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    age: Optional[int] = Field(default=None, ge=0, le=120)
    gender: Optional[str] = None
    address: Optional[str] = None
    nationality: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    preferences: Optional[dict[str, Any]] = None
    date_of_birth: Optional[date] = None
    passport_number: Optional[str] = None
    tags: Optional[list[str]] = None


class CustomerRead(CustomerBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CustomerListResponse(BaseModel):
    items: list[CustomerRead]
    total: int
    page: int
    page_size: int
    pages: int


class CustomerDocumentCreate(BaseModel):
    document_type: str = Field(min_length=1)
    storage_key: str = Field(min_length=1)
    file_name: str = Field(min_length=1)
    expires_at: Optional[date] = None
    parsed_data: dict[str, Any] = Field(default_factory=dict)


class CustomerDocumentUpdate(BaseModel):
    document_type: Optional[str] = Field(default=None, min_length=1)
    storage_key: Optional[str] = Field(default=None, min_length=1)
    file_name: Optional[str] = Field(default=None, min_length=1)
    expires_at: Optional[date] = None
    parsed_data: Optional[dict[str, Any]] = None


class CustomerDocumentRead(CustomerDocumentCreate):
    id: UUID
    customer_id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CustomerNoteCreate(BaseModel):
    body: str = Field(min_length=1)


class CustomerNoteUpdate(BaseModel):
    body: str = Field(min_length=1)


class CustomerNoteRead(BaseModel):
    id: UUID
    customer_id: UUID
    author_user_id: Optional[UUID] = None
    body: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CustomerProfileRead(CustomerRead):
    documents: list[CustomerDocumentRead] = Field(default_factory=list)
    notes: list[CustomerNoteRead] = Field(default_factory=list)
