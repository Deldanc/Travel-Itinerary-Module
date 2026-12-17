from __future__ import annotations

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "VoyageOS API"
    app_env: str = Field(default="local", alias="APP_ENV")
    database_url: str = Field(default="postgresql+psycopg://deldan@localhost:5432/travelcrm", alias="DATABASE_URL")
    redis_url: str = Field(default="redis://localhost:6379/0", alias="REDIS_URL")
    allowed_origins: str = Field(default="http://localhost:3000,http://127.0.0.1:3000", alias="ALLOWED_ORIGINS")
    stripe_secret_key: str = Field(default="", alias="STRIPE_SECRET_KEY")
    stripe_webhook_secret: str = Field(default="", alias="STRIPE_WEBHOOK_SECRET")
    stripe_success_url: str = Field(default="http://localhost:3000/payments?stripe=success", alias="STRIPE_SUCCESS_URL")
    stripe_cancel_url: str = Field(default="http://localhost:3000/payments?stripe=cancelled", alias="STRIPE_CANCEL_URL")
    openai_api_key: str = Field(default="", alias="OPENAI_API_KEY")
    openai_model: str = Field(default="gpt-4o-mini", alias="OPENAI_MODEL")
    openai_timeout_seconds: float = Field(default=90.0, alias="OPENAI_TIMEOUT_SECONDS")
    google_client_id: str = Field(default="", alias="GOOGLE_CLIENT_ID")
    smtp_host: str = Field(default="", alias="SMTP_HOST")
    smtp_port: int = Field(default=587, alias="SMTP_PORT")
    smtp_username: str = Field(default="", alias="SMTP_USERNAME")
    smtp_password: str = Field(default="", alias="SMTP_PASSWORD")
    smtp_from_email: str = Field(default="", alias="SMTP_FROM_EMAIL")
    smtp_from_name: str = Field(default="VoyageOS", alias="SMTP_FROM_NAME")
    smtp_use_tls: bool = Field(default=True, alias="SMTP_USE_TLS")
    expose_dev_otp: bool = Field(default=False, alias="EXPOSE_DEV_OTP")

    model_config = SettingsConfigDict(env_file=".env", populate_by_name=True, extra="ignore")

    @property
    def cors_origins(self) -> list[str]:
        origins = {origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()}
        origins.update({"http://localhost:3000", "http://127.0.0.1:3000"})
        return sorted(origins)


@lru_cache
def get_settings() -> Settings:
    return Settings()
