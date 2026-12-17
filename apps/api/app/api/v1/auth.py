from __future__ import annotations

import json
import re
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from typing import Annotated, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    hash_otp,
    hash_password,
    hash_token,
    make_numeric_otp,
    make_session_token,
    password_issues,
    verify_otp,
    verify_password,
)
from app.db.session import get_db
from app.models.lead import Agency, AuthSession, LoginHistory, OtpCode, PasswordHistory, User
from app.models.lead import LoginHistoryStatus as ModelLoginHistoryStatus
from app.models.lead import OtpType as ModelOtpType
from app.models.lead import UserRole as ModelUserRole
from app.schemas.auth import (
    AuthResponse,
    AuthUserRead,
    ChangePasswordRequest,
    CreateWorkspaceUserRequest,
    ForgotPasswordRequest,
    GoogleLoginRequest,
    LegacyLoginRequest,
    OtpDelivery,
    OtpVerifyResponse,
    RegistrationResponse,
    ResendOtpRequest,
    ResetPasswordRequest,
    SecurityOverview,
    VerifyOtpRequest,
    WorkspaceUsersResponse,
)
from app.services.email import send_otp_email

router = APIRouter()

SESSION_TTL = timedelta(days=7)
REMEMBER_SESSION_TTL = timedelta(days=30)
OTP_TTL = timedelta(minutes=5)
OTP_RESEND_AFTER = 30
MAX_OTP_ATTEMPTS = 5
MAX_LOGIN_ATTEMPTS = 5
LOCKOUT_DURATION = timedelta(minutes=15)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _normalize_phone(phone: str) -> str:
    return re.sub(r"[^\d+]", "", phone.strip())


def _slugify(value: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return base or "agency"


def _client_ip(request: Request) -> Optional[str]:
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return forwarded_for.split(",", 1)[0].strip()
    return request.client.host if request.client else None


def _browser(request: Request) -> Optional[str]:
    user_agent = request.headers.get("user-agent")
    if not user_agent:
        return None
    if "Chrome" in user_agent:
        return "Chrome"
    if "Safari" in user_agent:
        return "Safari"
    if "Firefox" in user_agent:
        return "Firefox"
    return user_agent[:80]


def _device(request: Request) -> Optional[str]:
    user_agent = request.headers.get("user-agent", "")
    if "Mobile" in user_agent:
        return "Mobile"
    if "Mac" in user_agent:
        return "macOS"
    if "Windows" in user_agent:
        return "Windows"
    return "Desktop"


def _bearer_token(authorization: Optional[str]) -> str:
    if not authorization:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing authorization header")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authorization header")
    return token


def _record_login(
    db: Session,
    request: Request,
    status_value: ModelLoginHistoryStatus,
    identifier: Optional[str] = None,
    user: Optional[User] = None,
    reason: Optional[str] = None,
) -> None:
    db.add(
        LoginHistory(
            agency_id=user.agency_id if user else None,
            user_id=user.id if user else None,
            identifier=identifier,
            ip_address=_client_ip(request),
            browser=_browser(request),
            device=_device(request),
            country=None,
            status=status_value,
            reason=reason,
        )
    )


def _create_session(db: Session, user: User, request: Request, remember_me: bool = False) -> str:
    token = make_session_token()
    refresh_token = make_session_token()
    db.add(
        AuthSession(
            agency_id=user.agency_id,
            user_id=user.id,
            token_hash=hash_token(token),
            refresh_token_hash=hash_token(refresh_token),
            ip_address=_client_ip(request),
            browser=_browser(request),
            device=_device(request),
            expires_at=_now() + (REMEMBER_SESSION_TTL if remember_me else SESSION_TTL),
        )
    )
    return token


def _auth_response(token: str, user: User) -> AuthResponse:
    return AuthResponse(access_token=token, user=AuthUserRead.model_validate(user))


def _delivery(channel: str, destination: str, otp: str) -> OtpDelivery:
    settings = get_settings()
    return OtpDelivery(
        channel=channel,
        destination=destination,
        expires_in_seconds=int(OTP_TTL.total_seconds()),
        resend_after_seconds=OTP_RESEND_AFTER,
        dev_otp=otp if settings.expose_dev_otp else None,
    )


def _create_otp(db: Session, user: User, otp_type: ModelOtpType) -> str:
    otp = make_numeric_otp()
    db.add(
        OtpCode(
            agency_id=user.agency_id,
            user_id=user.id,
            type=otp_type,
            otp_hash=hash_otp(otp),
            expires_at=_now() + OTP_TTL,
        )
    )
    return otp


def _send_otp_if_email(user: User, otp_type: ModelOtpType, otp: str) -> None:
    try:
        if otp_type == ModelOtpType.email_verification:
            sent = send_otp_email(user.email, otp, "email verification")
            if not sent:
                raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="OTP email delivery is not configured")
        if otp_type == ModelOtpType.password_reset:
            sent = send_otp_email(user.email, otp, "password reset")
            if not sent:
                raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="OTP email delivery is not configured")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"OTP email delivery failed: {exc}") from exc


def _latest_otp_or_404(db: Session, user_id: UUID, otp_type: ModelOtpType) -> OtpCode:
    otp = db.scalar(
        select(OtpCode)
        .where(OtpCode.user_id == user_id, OtpCode.type == otp_type, OtpCode.verified == False)  # noqa: E712
        .order_by(OtpCode.created_at.desc())
        .limit(1)
    )
    if otp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OTP not found. Please request a new OTP.")
    return otp


def _verify_otp_code(db: Session, payload: VerifyOtpRequest, otp_type: ModelOtpType) -> User:
    otp = _latest_otp_or_404(db, payload.user_id, otp_type)
    if otp.expires_at < _now():
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="OTP expired. Please resend OTP.")
    if otp.attempts >= MAX_OTP_ATTEMPTS:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Maximum OTP attempts exceeded.")
    otp.attempts += 1
    if not verify_otp(payload.otp, otp.otp_hash):
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OTP")
    otp.verified = True
    user = db.get(User, payload.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


def _find_user_by_identifier(db: Session, identifier: str) -> Optional[User]:
    value = identifier.strip()
    if "@" in value:
        return db.scalar(select(User).where(func.lower(User.email) == _normalize_email(value)).limit(1))
    phone = _normalize_phone(value)
    return db.scalar(select(User).where(User.phone == phone).limit(1))


def _verify_google_id_token(credential: str) -> dict:
    settings = get_settings()
    if not settings.google_client_id:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Google login is not configured")

    url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": credential})
    try:
        with urllib.request.urlopen(url, timeout=10) as response:
            data = json.loads(response.read().decode("utf-8"))
    except Exception as exc:  # pragma: no cover - external provider failure
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google credential") from exc

    if data.get("aud") != settings.google_client_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google credential")
    if data.get("email_verified") not in (True, "true", "True"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Google email is not verified")
    if not data.get("email") or not data.get("sub"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incomplete Google profile")
    return data


def _ensure_password_allowed(db: Session, user: User, password: str) -> None:
    issues = password_issues(password, user.email, user.phone or "")
    if issues:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=issues)
    previous = db.scalars(
        select(PasswordHistory)
        .where(PasswordHistory.user_id == user.id)
        .order_by(PasswordHistory.created_at.desc())
        .limit(5)
    ).all()
    if any(verify_password(password, item.password_hash) for item in previous):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Cannot reuse your last 5 passwords")


def current_user(
    authorization: Annotated[Optional[str], Header()] = None,
    db: Session = Depends(get_db),
) -> User:
    token = _bearer_token(authorization)
    session = db.scalar(
        select(AuthSession)
        .where(AuthSession.token_hash == hash_token(token), AuthSession.expires_at > _now())
        .limit(1)
    )
    if session is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session")
    session.last_activity = _now()
    user = db.get(User, session.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User is inactive")
    return user


def optional_current_user(
    authorization: Annotated[Optional[str], Header()] = None,
    db: Session = Depends(get_db),
) -> Optional[User]:
    if not authorization:
        return None
    try:
        return current_user(authorization=authorization, db=db)
    except HTTPException:
        return None


@router.post("/register", response_model=RegistrationResponse, status_code=status.HTTP_201_CREATED)
def register(payload: dict, db: Session = Depends(get_db)) -> RegistrationResponse:
    # Backward compatible input mapping while the UI transitions to owner_* fields.
    agency_name = (payload.get("agency_name") or "Demo Travel Co").strip()
    agency_type = (payload.get("agency_type") or "travel_agency").strip()
    country = (payload.get("country") or "India").strip()
    owner_name = (payload.get("owner_name") or payload.get("full_name") or "").strip()
    owner_email = _normalize_email(payload.get("owner_email") or payload.get("email") or "")
    contact_number = _normalize_phone(payload.get("contact_number") or payload.get("phone") or "")
    password = payload.get("password") or ""
    confirm_password = payload.get("confirm_password") or password

    if password != confirm_password:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Passwords do not match")
    if not owner_name or not owner_email or not contact_number:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Owner name, email, and contact number are required")

    temp_user = User(agency_id=UUID("00000000-0000-0000-0000-000000000001"), email=owner_email, full_name=owner_name, phone=contact_number)
    _ensure_password_allowed(db, temp_user, password)

    existing_user = db.scalar(select(User).where(or_(func.lower(User.email) == owner_email, User.phone == contact_number)).limit(1))
    if existing_user is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email or phone already exists")

    slug_base = _slugify(agency_name)
    slug = slug_base
    counter = 2
    while db.scalar(select(Agency).where(Agency.slug == slug)) is not None:
        slug = f"{slug_base}-{counter}"
        counter += 1

    agency = Agency(name=agency_name, slug=slug, agency_type=agency_type, country=country)
    db.add(agency)
    db.flush()
    user = User(
        agency_id=agency.id,
        email=owner_email,
        full_name=owner_name,
        phone=contact_number,
        role=ModelUserRole.agency_admin,
        password_hash=hash_password(password),
        email_verified=False,
        phone_verified=False,
    )
    db.add(user)
    db.flush()
    db.add(PasswordHistory(agency_id=agency.id, user_id=user.id, password_hash=user.password_hash or ""))
    email_otp = _create_otp(db, user, ModelOtpType.email_verification)
    _send_otp_if_email(user, ModelOtpType.email_verification, email_otp)
    db.commit()
    db.refresh(user)
    return RegistrationResponse(
        user=AuthUserRead.model_validate(user),
        email_verification=_delivery("email", user.email, email_otp),
        message="Workspace created. Verify owner email to continue.",
    )


@router.post("/verify-email", response_model=OtpVerifyResponse)
def verify_email(payload: VerifyOtpRequest, db: Session = Depends(get_db)) -> OtpVerifyResponse:
    user = _verify_otp_code(db, payload, ModelOtpType.email_verification)
    user.email_verified = True
    phone_otp = _create_otp(db, user, ModelOtpType.phone_verification)
    db.commit()
    db.refresh(user)
    return OtpVerifyResponse(
        user=AuthUserRead.model_validate(user),
        next_step="verify_phone",
        phone_verification=_delivery("phone", user.phone or "", phone_otp),
        message="Email verified. Verify contact number to complete registration.",
    )


@router.post("/verify-phone", response_model=OtpVerifyResponse)
def verify_phone(payload: VerifyOtpRequest, db: Session = Depends(get_db)) -> OtpVerifyResponse:
    user = _verify_otp_code(db, payload, ModelOtpType.phone_verification)
    user.phone_verified = True
    db.commit()
    db.refresh(user)
    return OtpVerifyResponse(
        user=AuthUserRead.model_validate(user),
        next_step="login",
        message="Phone verified. Registration is complete.",
    )


@router.post("/resend-email-otp", response_model=OtpDelivery)
def resend_email_otp(payload: ResendOtpRequest, db: Session = Depends(get_db)) -> OtpDelivery:
    user = db.get(User, payload.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    otp = _create_otp(db, user, ModelOtpType.email_verification)
    _send_otp_if_email(user, ModelOtpType.email_verification, otp)
    db.commit()
    return _delivery("email", user.email, otp)


@router.post("/resend-phone-otp", response_model=OtpDelivery)
def resend_phone_otp(payload: ResendOtpRequest, db: Session = Depends(get_db)) -> OtpDelivery:
    user = db.get(User, payload.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    otp = _create_otp(db, user, ModelOtpType.phone_verification)
    db.commit()
    return _delivery("phone", user.phone or "", otp)


@router.post("/login", response_model=AuthResponse)
def login(payload: LegacyLoginRequest, request: Request, db: Session = Depends(get_db)) -> AuthResponse:
    identifier = payload.identifier or str(payload.email or "")
    user = _find_user_by_identifier(db, identifier)
    if user is None:
        _record_login(db, request, ModelLoginHistoryStatus.failure, identifier=identifier, reason="user_not_found")
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    if user.locked_until and user.locked_until > _now():
        _record_login(db, request, ModelLoginHistoryStatus.failure, identifier=identifier, user=user, reason="locked")
        db.commit()
        raise HTTPException(status_code=status.HTTP_423_LOCKED, detail="Account temporarily locked. Try again later.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")
    if not verify_password(payload.password, user.password_hash):
        user.failed_login_count += 1
        if user.failed_login_count >= MAX_LOGIN_ATTEMPTS:
            user.locked_until = _now() + LOCKOUT_DURATION
        _record_login(db, request, ModelLoginHistoryStatus.failure, identifier=identifier, user=user, reason="bad_password")
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    if not user.email_verified or not user.phone_verified:
        _record_login(db, request, ModelLoginHistoryStatus.failure, identifier=identifier, user=user, reason="verification_required")
        db.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Verify email and phone before login")

    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = _now()
    token = _create_session(db, user, request, remember_me=payload.remember_me)
    _record_login(db, request, ModelLoginHistoryStatus.success, identifier=identifier, user=user)
    db.commit()
    db.refresh(user)
    return _auth_response(token, user)


@router.post("/google", response_model=AuthResponse)
def google_login(payload: GoogleLoginRequest, request: Request, db: Session = Depends(get_db)) -> AuthResponse:
    profile = _verify_google_id_token(payload.credential)
    email = _normalize_email(str(profile["email"]))
    google_subject = str(profile["sub"])
    full_name = str(profile.get("name") or email.split("@", 1)[0]).strip()
    avatar_url = profile.get("picture")

    user = db.scalar(select(User).where(func.lower(User.email) == email).limit(1))
    if user is None:
        agency_name = f"{full_name}'s Travel Workspace"
        slug_base = _slugify(agency_name)
        slug = slug_base
        counter = 2
        while db.scalar(select(Agency).where(Agency.slug == slug)) is not None:
            slug = f"{slug_base}-{counter}"
            counter += 1

        agency = Agency(name=agency_name, slug=slug, agency_type="travel_agency", country="India")
        db.add(agency)
        db.flush()
        user = User(
            agency_id=agency.id,
            external_auth_id=f"google:{google_subject}",
            email=email,
            full_name=full_name,
            phone=None,
            role=ModelUserRole.agency_admin,
            avatar_url=str(avatar_url) if avatar_url else None,
            password_hash=None,
            email_verified=True,
            phone_verified=True,
        )
        db.add(user)
        db.flush()
    else:
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")
        user.external_auth_id = user.external_auth_id or f"google:{google_subject}"
        user.avatar_url = str(avatar_url) if avatar_url else user.avatar_url
        user.email_verified = True
        user.phone_verified = True

    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = _now()
    token = _create_session(db, user, request, remember_me=payload.remember_me)
    _record_login(db, request, ModelLoginHistoryStatus.success, identifier=email, user=user)
    db.commit()
    db.refresh(user)
    return _auth_response(token, user)


@router.post("/forgot-password", response_model=OtpDelivery)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)) -> OtpDelivery:
    user = _find_user_by_identifier(db, payload.identifier)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")
    otp = _create_otp(db, user, ModelOtpType.password_reset)
    if payload.method == "email":
        _send_otp_if_email(user, ModelOtpType.password_reset, otp)
    db.commit()
    return _delivery(payload.method, user.email if payload.method == "email" else (user.phone or ""), otp)


@router.post("/reset-password", response_model=AuthUserRead)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)) -> User:
    user = _verify_otp_code(db, VerifyOtpRequest(user_id=payload.user_id, otp=payload.otp), ModelOtpType.password_reset)
    _ensure_password_allowed(db, user, payload.password)
    user.password_hash = hash_password(payload.password)
    user.failed_login_count = 0
    user.locked_until = None
    db.add(PasswordHistory(agency_id=user.agency_id, user_id=user.id, password_hash=user.password_hash))
    db.commit()
    db.refresh(user)
    return user


@router.post("/change-password", response_model=AuthUserRead)
def change_password(payload: ChangePasswordRequest, user: User = Depends(current_user), db: Session = Depends(get_db)) -> User:
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    _ensure_password_allowed(db, user, payload.password)
    user.password_hash = hash_password(payload.password)
    db.add(PasswordHistory(agency_id=user.agency_id, user_id=user.id, password_hash=user.password_hash))
    db.commit()
    db.refresh(user)
    return user


@router.get("/me", response_model=AuthUserRead)
def me(user: User = Depends(current_user)) -> User:
    return user


@router.get("/users", response_model=WorkspaceUsersResponse)
def list_workspace_users(user: User = Depends(current_user), db: Session = Depends(get_db)) -> WorkspaceUsersResponse:
    users = db.scalars(select(User).where(User.agency_id == user.agency_id).order_by(User.created_at.desc())).all()
    return WorkspaceUsersResponse(items=list(users), total=len(users))


@router.post("/users", response_model=AuthUserRead, status_code=status.HTTP_201_CREATED)
def create_workspace_user(payload: CreateWorkspaceUserRequest, user: User = Depends(current_user), db: Session = Depends(get_db)) -> User:
    if user.role not in {ModelUserRole.super_admin, ModelUserRole.agency_admin}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can add workspace users")
    if payload.role.value == ModelUserRole.super_admin.value and user.role != ModelUserRole.super_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only a super admin can create another super admin")

    email = _normalize_email(str(payload.email))
    if db.scalar(select(User).where(func.lower(User.email) == email).limit(1)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A user with this email already exists")

    phone = _normalize_phone(payload.phone) if payload.phone else None
    if phone and db.scalar(select(User).where(User.phone == phone).limit(1)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A user with this phone number already exists")

    password_problems = password_issues(payload.password)
    if password_problems:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=", ".join(password_problems))

    created_user = User(
        agency_id=user.agency_id,
        email=email,
        full_name=payload.full_name.strip(),
        phone=phone,
        role=ModelUserRole(payload.role.value),
        password_hash=hash_password(payload.password),
        email_verified=True,
        phone_verified=True,
        is_active=True,
    )
    db.add(created_user)
    db.flush()
    db.add(PasswordHistory(user_id=created_user.id, password_hash=created_user.password_hash))
    db.commit()
    db.refresh(created_user)
    return created_user


@router.get("/security", response_model=SecurityOverview)
def security_overview(user: User = Depends(current_user), db: Session = Depends(get_db)) -> SecurityOverview:
    sessions = db.scalars(select(AuthSession).where(AuthSession.user_id == user.id).order_by(AuthSession.last_activity.desc())).all()
    history = db.scalars(select(LoginHistory).where(LoginHistory.user_id == user.id).order_by(LoginHistory.created_at.desc()).limit(20)).all()
    return SecurityOverview(user=AuthUserRead.model_validate(user), active_sessions=list(sessions), login_history=list(history))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    authorization: Annotated[Optional[str], Header()] = None,
    db: Session = Depends(get_db),
) -> Response:
    token = _bearer_token(authorization)
    session = db.scalar(select(AuthSession).where(AuthSession.token_hash == hash_token(token)).limit(1))
    if session is not None:
        user = db.get(User, session.user_id)
        if user is not None:
            _record_login(db, request, ModelLoginHistoryStatus.logout, user=user)
        db.delete(session)
        db.commit()
    response.status_code = status.HTTP_204_NO_CONTENT
    return response
