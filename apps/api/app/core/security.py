from __future__ import annotations

import base64
import hashlib
import hmac
import re
import secrets
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel


class Role(str, Enum):
    super_admin = "Super Admin"
    admin = "Admin"
    sales = "Sales Team"
    operations = "Operations Team"
    accounts = "Accounts Team"
    supplier = "Supplier"
    customer = "Customer"


class Principal(BaseModel):
    user_id: Optional[UUID] = None
    agency_id: Optional[UUID] = None
    roles: list[Role] = []
    permissions: set[str] = set()


def require_permission(principal: Principal, permission: str) -> None:
    if Role.super_admin in principal.roles:
        return
    if permission not in principal.permissions:
        raise PermissionError(f"Missing permission: {permission}")


PASSWORD_ALGORITHM = "pbkdf2_sha256"
PASSWORD_ITERATIONS = 600_000


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS)
    return "$".join(
        [
            PASSWORD_ALGORITHM,
            str(PASSWORD_ITERATIONS),
            base64.urlsafe_b64encode(salt).decode("ascii"),
            base64.urlsafe_b64encode(digest).decode("ascii"),
        ]
    )


def verify_password(password: str, encoded_hash: Optional[str]) -> bool:
    if not encoded_hash:
        return False

    try:
        algorithm, iterations, salt, digest = encoded_hash.split("$", 3)
        if algorithm != PASSWORD_ALGORITHM:
            return False
        salt_bytes = base64.urlsafe_b64decode(salt.encode("ascii"))
        expected = base64.urlsafe_b64decode(digest.encode("ascii"))
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, int(iterations))
    except (ValueError, TypeError):
        return False

    return hmac.compare_digest(actual, expected)


def make_session_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def make_numeric_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp(otp: str) -> str:
    return hash_token(otp.strip())


def verify_otp(otp: str, encoded_hash: str) -> bool:
    return hmac.compare_digest(hash_otp(otp), encoded_hash)


def password_issues(password: str, email: str = "", phone: str = "") -> list[str]:
    issues: list[str] = []
    if len(password) < 10:
        issues.append("Password must be at least 10 characters")
    if not re.search(r"[A-Z]", password):
        issues.append("Password must include an uppercase letter")
    if not re.search(r"[a-z]", password):
        issues.append("Password must include a lowercase letter")
    if not re.search(r"\d", password):
        issues.append("Password must include a number")
    if not re.search(r"[^A-Za-z0-9]", password):
        issues.append("Password must include a special character")
    email_local = email.split("@", 1)[0].lower()
    digits = re.sub(r"\D", "", phone)
    lowered = password.lower()
    if email and (email.lower() in lowered or (len(email_local) >= 4 and email_local in lowered)):
        issues.append("Password cannot contain your email")
    if digits and len(digits) >= 7 and digits in re.sub(r"\D", "", password):
        issues.append("Password cannot contain your phone number")
    return issues


def password_strength(password: str, email: str = "", phone: str = "") -> str:
    score = 0
    score += len(password) >= 10
    score += len(password) >= 14
    score += bool(re.search(r"[A-Z]", password))
    score += bool(re.search(r"[a-z]", password))
    score += bool(re.search(r"\d", password))
    score += bool(re.search(r"[^A-Za-z0-9]", password))
    score -= 2 if password_issues(password, email, phone) else 0
    if score <= 2:
        return "Weak"
    if score <= 4:
        return "Fair"
    if score == 5:
        return "Strong"
    return "Excellent"
