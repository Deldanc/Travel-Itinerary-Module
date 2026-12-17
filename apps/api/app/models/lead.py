from __future__ import annotations

from datetime import date, datetime, time
from decimal import Decimal
from enum import Enum
from typing import Optional
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, Date, DateTime, Enum as SAEnum, ForeignKey, Index, Numeric, String, Text, Time, func
from sqlalchemy.dialects.postgresql import JSONB, UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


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


class PortalMessageSender(str, Enum):
    customer = "customer"
    agent = "agent"
    system = "system"


class ItineraryItemType(str, Enum):
    hotel = "hotel"
    activity = "activity"
    transfer = "transfer"
    flight = "flight"
    meal = "meal"
    note = "note"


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


class UserRole(str, Enum):
    super_admin = "super_admin"
    agency_admin = "agency_admin"
    sales_executive = "sales_executive"
    operations = "operations"
    finance = "finance"
    supplier = "supplier"
    customer = "customer"


class OtpType(str, Enum):
    email_verification = "email_verification"
    phone_verification = "phone_verification"
    email_login = "email_login"
    phone_login = "phone_login"
    password_reset = "password_reset"


class LoginHistoryStatus(str, Enum):
    success = "success"
    failure = "failure"
    logout = "logout"


class Agency(Base):
    __tablename__ = "agencies"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    slug: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    agency_type: Mapped[Optional[str]] = mapped_column(Text)
    country: Mapped[Optional[str]] = mapped_column(Text)
    logo_url: Mapped[Optional[str]] = mapped_column(Text)
    brand_color: Mapped[str] = mapped_column(Text, nullable=False, default="#2563eb")
    timezone: Mapped[str] = mapped_column(Text, nullable=False, default="UTC")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    external_auth_id: Mapped[Optional[str]] = mapped_column(Text, unique=True)
    email: Mapped[str] = mapped_column(Text, nullable=False)
    full_name: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    role: Mapped[UserRole] = mapped_column(SAEnum(UserRole, name="user_role"), nullable=False, default=UserRole.agency_admin)
    avatar_url: Mapped[Optional[str]] = mapped_column(Text)
    password_hash: Mapped[Optional[str]] = mapped_column(Text)
    email_verified: Mapped[bool] = mapped_column(nullable=False, default=False)
    phone_verified: Mapped[bool] = mapped_column(nullable=False, default=False)
    failed_login_count: Mapped[int] = mapped_column(nullable=False, default=0)
    locked_until: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    last_login_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    sessions: Mapped[list[AuthSession]] = relationship(back_populates="user", cascade="all, delete-orphan")
    otp_codes: Mapped[list[OtpCode]] = relationship(back_populates="user", cascade="all, delete-orphan")
    password_history: Mapped[list[PasswordHistory]] = relationship(back_populates="user", cascade="all, delete-orphan")
    login_history: Mapped[list[LoginHistory]] = relationship(back_populates="user", cascade="all, delete-orphan")


class AuthSession(Base):
    __tablename__ = "auth_sessions"
    __table_args__ = (
        Index("idx_auth_sessions_user", "user_id"),
        Index("idx_auth_sessions_expires_at", "expires_at"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    token_hash: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    refresh_token_hash: Mapped[Optional[str]] = mapped_column(Text, unique=True)
    ip_address: Mapped[Optional[str]] = mapped_column(Text)
    browser: Mapped[Optional[str]] = mapped_column(Text)
    device: Mapped[Optional[str]] = mapped_column(Text)
    last_activity: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    user: Mapped[User] = relationship(back_populates="sessions")


class OtpCode(Base):
    __tablename__ = "otp_codes"
    __table_args__ = (
        Index("idx_otp_codes_user_type", "user_id", "type", "created_at"),
        Index("idx_otp_codes_expires_at", "expires_at"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    type: Mapped[OtpType] = mapped_column(SAEnum(OtpType, name="otp_type"), nullable=False)
    otp_hash: Mapped[str] = mapped_column(Text, nullable=False)
    attempts: Mapped[int] = mapped_column(nullable=False, default=0)
    verified: Mapped[bool] = mapped_column(nullable=False, default=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user: Mapped[User] = relationship(back_populates="otp_codes")


class PasswordHistory(Base):
    __tablename__ = "password_history"
    __table_args__ = (Index("idx_password_history_user", "user_id", "created_at"),)

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user: Mapped[User] = relationship(back_populates="password_history")


class LoginHistory(Base):
    __tablename__ = "login_history"
    __table_args__ = (Index("idx_login_history_user", "user_id", "created_at"),)

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"))
    user_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    identifier: Mapped[Optional[str]] = mapped_column(Text)
    ip_address: Mapped[Optional[str]] = mapped_column(Text)
    browser: Mapped[Optional[str]] = mapped_column(Text)
    device: Mapped[Optional[str]] = mapped_column(Text)
    country: Mapped[Optional[str]] = mapped_column(Text)
    status: Mapped[LoginHistoryStatus] = mapped_column(SAEnum(LoginHistoryStatus, name="login_history_status"), nullable=False)
    reason: Mapped[Optional[str]] = mapped_column(Text)
    logout_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user: Mapped[Optional[User]] = relationship(back_populates="login_history")


class LeadSource(Base):
    __tablename__ = "lead_sources"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    channel: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    full_name: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[Optional[str]] = mapped_column(Text)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    age: Mapped[Optional[int]] = mapped_column()
    gender: Mapped[Optional[str]] = mapped_column(Text)
    address: Mapped[Optional[str]] = mapped_column(Text)
    nationality: Mapped[Optional[str]] = mapped_column(Text)
    emergency_contact_name: Mapped[Optional[str]] = mapped_column(Text)
    emergency_contact_phone: Mapped[Optional[str]] = mapped_column(Text)
    preferences: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    date_of_birth: Mapped[Optional[date]] = mapped_column(Date)
    passport_number: Mapped[Optional[str]] = mapped_column(Text)
    tags: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    documents: Mapped[list[CustomerDocument]] = relationship(back_populates="customer", cascade="all, delete-orphan")
    notes: Mapped[list[CustomerNote]] = relationship(back_populates="customer", cascade="all, delete-orphan")
    invoices: Mapped[list[Invoice]] = relationship(back_populates="customer")
    ledger_entries: Mapped[list[CustomerLedgerEntry]] = relationship(back_populates="customer", cascade="all, delete-orphan")


class CustomerDocument(Base):
    __tablename__ = "customer_documents"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    customer_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    document_type: Mapped[str] = mapped_column(Text, nullable=False)
    storage_key: Mapped[str] = mapped_column(Text, nullable=False)
    file_name: Mapped[str] = mapped_column(Text, nullable=False)
    expires_at: Mapped[Optional[date]] = mapped_column(Date)
    parsed_data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    customer: Mapped[Customer] = relationship(back_populates="documents")


class CustomerNote(Base):
    __tablename__ = "customer_notes"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    customer_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    author_user_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    customer: Mapped[Customer] = relationship(back_populates="notes")


class Lead(Base):
    __tablename__ = "leads"
    __table_args__ = (
        CheckConstraint("traveler_count > 0", name="ck_leads_traveler_count_positive"),
        Index("idx_leads_agency_stage", "agency_id", "stage"),
        Index("idx_leads_agency_assignee", "agency_id", "assigned_to_user_id"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    source_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("lead_sources.id", ondelete="SET NULL"))
    assigned_to_user_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    customer_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="SET NULL"))
    stage: Mapped[LeadStage] = mapped_column(SAEnum(LeadStage, name="lead_stage"), nullable=False, default=LeadStage.new)
    full_name: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[Optional[str]] = mapped_column(Text)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    destination: Mapped[Optional[str]] = mapped_column(Text)
    travel_start_date: Mapped[Optional[date]] = mapped_column(Date)
    travel_end_date: Mapped[Optional[date]] = mapped_column(Date)
    budget_amount: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    budget_currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    traveler_count: Mapped[int] = mapped_column(nullable=False, default=1)
    days: Mapped[Optional[int]] = mapped_column()
    adults: Mapped[int] = mapped_column(nullable=False, default=1)
    children: Mapped[int] = mapped_column(nullable=False, default=0)
    travel_style: Mapped[Optional[str]] = mapped_column(Text)
    comments: Mapped[Optional[str]] = mapped_column(Text)
    raw_message: Mapped[Optional[str]] = mapped_column(Text)
    ai_confidence: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 4))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    source: Mapped[Optional[LeadSource]] = relationship()
    assigned_to: Mapped[Optional[User]] = relationship()


class Supplier(Base):
    __tablename__ = "suppliers"
    __table_args__ = (
        Index("idx_suppliers_agency_type", "agency_id", "type"),
        Index("idx_suppliers_agency_active", "agency_id", "is_active"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    type: Mapped[SupplierType] = mapped_column(SAEnum(SupplierType, name="supplier_type"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[Optional[str]] = mapped_column(Text)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    website: Mapped[Optional[str]] = mapped_column(Text)
    address: Mapped[Optional[str]] = mapped_column(Text)
    destination: Mapped[Optional[str]] = mapped_column(Text)
    payment_terms: Mapped[Optional[str]] = mapped_column(Text)
    tax_id: Mapped[Optional[str]] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    supplier_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    contacts: Mapped[list[SupplierContact]] = relationship(back_populates="supplier", cascade="all, delete-orphan")
    ledger_entries: Mapped[list[SupplierLedgerEntry]] = relationship(back_populates="supplier", cascade="all, delete-orphan")


class SupplierContact(Base):
    __tablename__ = "supplier_contacts"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False)
    full_name: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[Optional[str]] = mapped_column(Text)
    email: Mapped[Optional[str]] = mapped_column(Text)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    is_primary: Mapped[bool] = mapped_column(nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    supplier: Mapped[Supplier] = relationship(back_populates="contacts")


class SupplierLedgerEntry(Base):
    __tablename__ = "supplier_ledger_entries"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False)
    entry_type: Mapped[LedgerEntryType] = mapped_column(SAEnum(LedgerEntryType, name="ledger_entry_type"), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    memo: Mapped[Optional[str]] = mapped_column(Text)
    reference: Mapped[Optional[str]] = mapped_column(Text)
    posted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    supplier: Mapped[Supplier] = relationship(back_populates="ledger_entries")


class Hotel(Base):
    __tablename__ = "hotels"
    __table_args__ = (
        Index("idx_hotels_agency_destination", "agency_id", "destination"),
        Index("idx_hotels_agency_active", "agency_id", "is_active"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    destination: Mapped[str] = mapped_column(Text, nullable=False)
    address: Mapped[Optional[str]] = mapped_column(Text)
    star_rating: Mapped[Optional[Decimal]] = mapped_column(Numeric(2, 1))
    description: Mapped[Optional[str]] = mapped_column(Text)
    amenities: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    supplier: Mapped[Optional[Supplier]] = relationship()
    room_types: Mapped[list[HotelRoomType]] = relationship(back_populates="hotel", cascade="all, delete-orphan")
    images: Mapped[list[HotelImage]] = relationship(back_populates="hotel", cascade="all, delete-orphan")


class HotelRoomType(Base):
    __tablename__ = "hotel_room_types"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    hotel_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("hotels.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    occupancy: Mapped[int] = mapped_column(nullable=False, default=2)
    description: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    hotel: Mapped[Hotel] = relationship(back_populates="room_types")
    seasonal_rates: Mapped[list[HotelSeasonalRate]] = relationship(back_populates="room_type", cascade="all, delete-orphan")
    availability: Mapped[list[HotelAvailability]] = relationship(back_populates="room_type", cascade="all, delete-orphan")


class HotelSeasonalRate(Base):
    __tablename__ = "hotel_seasonal_rates"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    room_type_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("hotel_room_types.id", ondelete="CASCADE"), nullable=False)
    starts_on: Mapped[date] = mapped_column(Date, nullable=False)
    ends_on: Mapped[date] = mapped_column(Date, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    base_rate: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    markup_percent: Mapped[Decimal] = mapped_column(Numeric(6, 3), nullable=False, default=0)
    availability: Mapped[Optional[int]] = mapped_column()

    room_type: Mapped[HotelRoomType] = relationship(back_populates="seasonal_rates")


class HotelImage(Base):
    __tablename__ = "hotel_images"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    hotel_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("hotels.id", ondelete="CASCADE"), nullable=False)
    url: Mapped[str] = mapped_column(Text, nullable=False)
    alt_text: Mapped[Optional[str]] = mapped_column(Text)
    position: Mapped[int] = mapped_column(nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    hotel: Mapped[Hotel] = relationship(back_populates="images")


class HotelAvailability(Base):
    __tablename__ = "hotel_availability"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    room_type_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("hotel_room_types.id", ondelete="CASCADE"), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    available_rooms: Mapped[int] = mapped_column(nullable=False)
    stop_sell: Mapped[bool] = mapped_column(nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    room_type: Mapped[HotelRoomType] = relationship(back_populates="availability")


class Itinerary(Base):
    __tablename__ = "itineraries"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    lead_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("leads.id", ondelete="SET NULL"))
    customer_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(Text, nullable=False)
    destination: Mapped[str] = mapped_column(Text, nullable=False)
    start_date: Mapped[Optional[date]] = mapped_column(Date)
    end_date: Mapped[Optional[date]] = mapped_column(Date)
    traveler_count: Mapped[int] = mapped_column(nullable=False, default=1)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="draft")
    created_by_user_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    days: Mapped[list[ItineraryDay]] = relationship(back_populates="itinerary", cascade="all, delete-orphan", order_by="ItineraryDay.day_number")
    portal_messages: Mapped[list[PortalMessage]] = relationship(back_populates="itinerary", cascade="all, delete-orphan")


class ItineraryDay(Base):
    __tablename__ = "itinerary_days"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    itinerary_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("itineraries.id", ondelete="CASCADE"), nullable=False)
    day_number: Mapped[int] = mapped_column(nullable=False)
    title: Mapped[Optional[str]] = mapped_column(Text)
    date: Mapped[Optional[date]] = mapped_column(Date)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    itinerary: Mapped[Itinerary] = relationship(back_populates="days")
    items: Mapped[list[ItineraryItem]] = relationship(back_populates="day", cascade="all, delete-orphan", order_by="ItineraryItem.position")


class ItineraryItem(Base):
    __tablename__ = "itinerary_items"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    itinerary_day_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("itinerary_days.id", ondelete="CASCADE"), nullable=False)
    type: Mapped[ItineraryItemType] = mapped_column(SAEnum(ItineraryItemType, name="itinerary_item_type"), nullable=False)
    position: Mapped[int] = mapped_column(nullable=False, default=0)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    starts_at: Mapped[Optional[time]] = mapped_column(Time)
    ends_at: Mapped[Optional[time]] = mapped_column(Time)
    supplier_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="SET NULL"))
    cost_amount: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    cost_currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    item_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    day: Mapped[ItineraryDay] = relationship(back_populates="items")


class Quotation(Base):
    __tablename__ = "quotations"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    itinerary_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("itineraries.id", ondelete="SET NULL"))
    lead_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("leads.id", ondelete="SET NULL"))
    customer_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="SET NULL"))
    quote_number: Mapped[str] = mapped_column(Text, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    hotel_markup_percent: Mapped[Decimal] = mapped_column(Numeric(6, 3), nullable=False, default=0)
    transport_markup_percent: Mapped[Decimal] = mapped_column(Numeric(6, 3), nullable=False, default=0)
    activity_markup_percent: Mapped[Decimal] = mapped_column(Numeric(6, 3), nullable=False, default=0)
    default_markup_percent: Mapped[Decimal] = mapped_column(Numeric(6, 3), nullable=False, default=0)
    gst_percent: Mapped[Decimal] = mapped_column(Numeric(6, 3), nullable=False, default=0)
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    markup_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    tax_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    grand_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    inclusions: Mapped[Optional[str]] = mapped_column(Text)
    exclusions: Mapped[Optional[str]] = mapped_column(Text)
    terms: Mapped[Optional[str]] = mapped_column(Text)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="draft")
    share_token: Mapped[Optional[str]] = mapped_column(Text, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    itinerary: Mapped[Optional[Itinerary]] = relationship()
    line_items: Mapped[list[QuotationLineItem]] = relationship(back_populates="quotation", cascade="all, delete-orphan", order_by="QuotationLineItem.position")


class QuotationLineItem(Base):
    __tablename__ = "quotation_line_items"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    quotation_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False)
    itinerary_item_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("itinerary_items.id", ondelete="SET NULL"))
    category: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=1)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    markup_percent: Mapped[Decimal] = mapped_column(Numeric(6, 3), nullable=False, default=0)
    markup_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    tax_rate: Mapped[Decimal] = mapped_column(Numeric(6, 3), nullable=False, default=0)
    tax_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    line_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    position: Mapped[int] = mapped_column(nullable=False, default=0)

    quotation: Mapped[Quotation] = relationship(back_populates="line_items")


class Invoice(Base):
    __tablename__ = "invoices"
    __table_args__ = (
        CheckConstraint("subtotal >= 0", name="ck_invoices_subtotal_non_negative"),
        CheckConstraint("tax_total >= 0", name="ck_invoices_tax_non_negative"),
        CheckConstraint("discount_total >= 0", name="ck_invoices_discount_non_negative"),
        CheckConstraint("total_amount >= 0", name="ck_invoices_total_non_negative"),
        CheckConstraint("amount_paid >= 0", name="ck_invoices_paid_non_negative"),
        CheckConstraint("balance_due >= 0", name="ck_invoices_balance_non_negative"),
        Index("idx_invoices_agency_status", "agency_id", "status"),
        Index("idx_invoices_customer", "agency_id", "customer_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    customer_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="SET NULL"))
    quotation_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("quotations.id", ondelete="SET NULL"))
    invoice_number: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[InvoiceStatus] = mapped_column(SAEnum(InvoiceStatus, name="invoice_status"), nullable=False, default=InvoiceStatus.draft)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    subtotal: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    tax_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    discount_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    amount_paid: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    balance_due: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    issued_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    due_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    notes: Mapped[Optional[str]] = mapped_column(Text)
    stripe_checkout_session_id: Mapped[Optional[str]] = mapped_column(Text)
    stripe_payment_intent_id: Mapped[Optional[str]] = mapped_column(Text)
    stripe_checkout_url: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    customer: Mapped[Optional[Customer]] = relationship(back_populates="invoices")
    quotation: Mapped[Optional[Quotation]] = relationship()
    line_items: Mapped[list[InvoiceLineItem]] = relationship(back_populates="invoice", cascade="all, delete-orphan", order_by="InvoiceLineItem.position")
    payments: Mapped[list[PaymentRecord]] = relationship(back_populates="invoice", cascade="all, delete-orphan")
    ledger_entries: Mapped[list[CustomerLedgerEntry]] = relationship(back_populates="invoice")


class InvoiceLineItem(Base):
    __tablename__ = "invoice_line_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_invoice_line_items_quantity_positive"),
        CheckConstraint("unit_price >= 0", name="ck_invoice_line_items_unit_price_non_negative"),
        CheckConstraint("tax_amount >= 0", name="ck_invoice_line_items_tax_non_negative"),
        CheckConstraint("line_total >= 0", name="ck_invoice_line_items_total_non_negative"),
        Index("idx_invoice_line_items_invoice", "agency_id", "invoice_id", "position"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    invoice_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=1)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    tax_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    line_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    position: Mapped[int] = mapped_column(nullable=False, default=0)

    invoice: Mapped[Invoice] = relationship(back_populates="line_items")


class PaymentRecord(Base):
    __tablename__ = "payment_records"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_payment_records_amount_positive"),
        Index("idx_payment_records_invoice", "agency_id", "invoice_id", "created_at"),
        Index("idx_payment_records_customer", "agency_id", "customer_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    invoice_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
    customer_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="SET NULL"))
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    method: Mapped[PaymentMethod] = mapped_column(SAEnum(PaymentMethod, name="payment_method"), nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(SAEnum(PaymentStatus, name="payment_status"), nullable=False, default=PaymentStatus.succeeded)
    reference: Mapped[Optional[str]] = mapped_column(Text)
    stripe_checkout_session_id: Mapped[Optional[str]] = mapped_column(Text)
    stripe_payment_intent_id: Mapped[Optional[str]] = mapped_column(Text)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    invoice: Mapped[Invoice] = relationship(back_populates="payments")
    ledger_entries: Mapped[list[CustomerLedgerEntry]] = relationship(back_populates="payment")


class CustomerLedgerEntry(Base):
    __tablename__ = "customer_ledger_entries"
    __table_args__ = (
        CheckConstraint("debit >= 0", name="ck_customer_ledger_debit_non_negative"),
        CheckConstraint("credit >= 0", name="ck_customer_ledger_credit_non_negative"),
        CheckConstraint("(debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0)", name="ck_customer_ledger_single_sided"),
        Index("idx_customer_ledger_customer", "agency_id", "customer_id", "posted_at"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    customer_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    invoice_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("invoices.id", ondelete="SET NULL"))
    payment_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("payment_records.id", ondelete="SET NULL"))
    entry_type: Mapped[CustomerLedgerEntryType] = mapped_column(SAEnum(CustomerLedgerEntryType, name="customer_ledger_entry_type"), nullable=False)
    debit: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    credit: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    memo: Mapped[Optional[str]] = mapped_column(Text)
    posted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    customer: Mapped[Customer] = relationship(back_populates="ledger_entries")
    invoice: Mapped[Optional[Invoice]] = relationship(back_populates="ledger_entries")
    payment: Mapped[Optional[PaymentRecord]] = relationship(back_populates="ledger_entries")


class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("cost_amount IS NULL OR cost_amount >= 0", name="ck_bookings_cost_non_negative"),
        Index("idx_bookings_agency_status", "agency_id", "status"),
        Index("idx_bookings_agency_type", "agency_id", "type"),
        Index("idx_bookings_travel_date", "agency_id", "travel_date"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    itinerary_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("itineraries.id", ondelete="SET NULL"))
    customer_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="SET NULL"))
    supplier_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="SET NULL"))
    type: Mapped[BookingType] = mapped_column(SAEnum(BookingType, name="booking_type"), nullable=False)
    status: Mapped[BookingStatus] = mapped_column(SAEnum(BookingStatus, name="booking_status"), nullable=False, default=BookingStatus.pending)
    guest_name: Mapped[str] = mapped_column(Text, nullable=False)
    service_name: Mapped[str] = mapped_column(Text, nullable=False)
    destination: Mapped[Optional[str]] = mapped_column(Text)
    supplier_name: Mapped[Optional[str]] = mapped_column(Text)
    confirmation_number: Mapped[Optional[str]] = mapped_column(Text)
    voucher_url: Mapped[Optional[str]] = mapped_column(Text)
    travel_date: Mapped[Optional[date]] = mapped_column(Date)
    cost_amount: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    itinerary: Mapped[Optional[Itinerary]] = relationship()
    customer: Mapped[Optional[Customer]] = relationship()
    supplier: Mapped[Optional[Supplier]] = relationship()


class PortalMessage(Base):
    __tablename__ = "portal_messages"
    __table_args__ = (
        CheckConstraint("length(trim(body)) > 0", name="ck_portal_messages_body_not_blank"),
        Index("idx_portal_messages_trip", "agency_id", "itinerary_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    itinerary_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("itineraries.id", ondelete="CASCADE"), nullable=False)
    customer_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("customers.id", ondelete="SET NULL"))
    sender_type: Mapped[PortalMessageSender] = mapped_column(SAEnum(PortalMessageSender, name="portal_message_sender"), nullable=False, default=PortalMessageSender.customer)
    sender_name: Mapped[str] = mapped_column(Text, nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    itinerary: Mapped[Itinerary] = relationship(back_populates="portal_messages")
    customer: Mapped[Optional[Customer]] = relationship()
