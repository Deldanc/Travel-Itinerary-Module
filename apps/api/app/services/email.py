from __future__ import annotations

import smtplib
from email.message import EmailMessage

from app.core.config import get_settings


def email_is_configured() -> bool:
    settings = get_settings()
    return bool(settings.smtp_host and settings.smtp_username and settings.smtp_password and settings.smtp_from_email)


def send_email(to_email: str, subject: str, body: str) -> bool:
    settings = get_settings()
    if not email_is_configured():
        return False

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = f"{settings.smtp_from_name} <{settings.smtp_from_email}>"
    message["To"] = to_email
    message.set_content(body)

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
        if settings.smtp_use_tls:
            smtp.starttls()
        smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)
    return True


def send_otp_email(to_email: str, otp: str, purpose: str) -> bool:
    return send_email(
        to_email=to_email,
        subject=f"Your VoyageOS {purpose} OTP",
        body=(
            f"Your VoyageOS {purpose} OTP is {otp}.\n\n"
            "It expires in 5 minutes. If you did not request this, you can ignore this email."
        ),
    )
