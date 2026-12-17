from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, model_validator


class AgencyType(str, Enum):
    travel_agency = "travel_agency"
    tour_operator = "tour_operator"
    dmc = "dmc"
    corporate_travel = "corporate_travel"
    other = "other"


class UserRole(str, Enum):
    super_admin = "super_admin"
    agency_admin = "agency_admin"
    sales_executive = "sales_executive"
    operations = "operations"
    finance = "finance"
    supplier = "supplier"
    customer = "customer"


class RegisterRequest(BaseModel):
    agency_name: str = Field(min_length=2, max_length=160)
    agency_type: AgencyType
    country: str = Field(min_length=2, max_length=80)
    owner_name: str = Field(min_length=2, max_length=120)
    owner_email: EmailStr
    contact_number: str = Field(min_length=7, max_length=30)
    password: str = Field(min_length=10, max_length=128)
    confirm_password: str = Field(min_length=10, max_length=128)

    @model_validator(mode="after")
    def passwords_match(self) -> RegisterRequest:
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=1, max_length=128)
    remember_me: bool = False


class LegacyLoginRequest(BaseModel):
    email: Optional[EmailStr] = None
    identifier: Optional[str] = None
    password: str = Field(min_length=1, max_length=128)
    remember_me: bool = False


class GoogleLoginRequest(BaseModel):
    credential: str = Field(min_length=20)
    remember_me: bool = True


class VerifyOtpRequest(BaseModel):
    user_id: UUID
    otp: str = Field(min_length=6, max_length=6)


class ResendOtpRequest(BaseModel):
    user_id: UUID


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=160)
    method: str = Field(pattern="^(email|phone)$")


class ResetPasswordRequest(BaseModel):
    user_id: UUID
    otp: str = Field(min_length=6, max_length=6)
    password: str = Field(min_length=10, max_length=128)
    confirm_password: str = Field(min_length=10, max_length=128)

    @model_validator(mode="after")
    def passwords_match(self) -> ResetPasswordRequest:
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    password: str = Field(min_length=10, max_length=128)
    confirm_password: str = Field(min_length=10, max_length=128)

    @model_validator(mode="after")
    def passwords_match(self) -> ChangePasswordRequest:
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class CreateWorkspaceUserRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=30)
    role: UserRole
    password: str = Field(min_length=10, max_length=128)


class AuthUserRead(BaseModel):
    id: UUID
    agency_id: UUID
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    role: UserRole
    email_verified: bool
    phone_verified: bool
    is_active: bool
    locked_until: Optional[datetime] = None
    last_login_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthUserRead


class OtpDelivery(BaseModel):
    channel: str
    destination: str
    expires_in_seconds: int
    resend_after_seconds: int
    dev_otp: Optional[str] = None


class RegistrationResponse(BaseModel):
    user: AuthUserRead
    email_verification: OtpDelivery
    phone_verification_pending: bool = True
    message: str


class OtpVerifyResponse(BaseModel):
    user: AuthUserRead
    next_step: str
    phone_verification: Optional[OtpDelivery] = None
    message: str


class WorkspaceUsersResponse(BaseModel):
    items: list[AuthUserRead]
    total: int


class LoginHistoryRead(BaseModel):
    id: UUID
    identifier: Optional[str] = None
    ip_address: Optional[str] = None
    browser: Optional[str] = None
    device: Optional[str] = None
    country: Optional[str] = None
    status: str
    reason: Optional[str] = None
    logout_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ActiveSessionRead(BaseModel):
    id: UUID
    ip_address: Optional[str] = None
    browser: Optional[str] = None
    device: Optional[str] = None
    last_activity: datetime
    created_at: datetime
    expires_at: datetime

    model_config = {"from_attributes": True}


class SecurityOverview(BaseModel):
    user: AuthUserRead
    active_sessions: list[ActiveSessionRead]
    login_history: list[LoginHistoryRead]
