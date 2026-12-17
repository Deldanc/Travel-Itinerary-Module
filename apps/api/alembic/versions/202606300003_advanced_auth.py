"""advanced auth

Revision ID: 202606300003
Revises: 202606300002
Create Date: 2026-06-30
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202606300003"
down_revision: Union[str, None] = "202606300002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

user_role = postgresql.ENUM("super_admin", "agency_admin", "sales_executive", "operations", "finance", "supplier", "customer", name="user_role", create_type=False)
otp_type = postgresql.ENUM("email_verification", "phone_verification", "email_login", "phone_login", "password_reset", name="otp_type", create_type=False)
login_history_status = postgresql.ENUM("success", "failure", "logout", name="login_history_status", create_type=False)


def upgrade() -> None:
    user_role.create(op.get_bind(), checkfirst=True)
    otp_type.create(op.get_bind(), checkfirst=True)
    login_history_status.create(op.get_bind(), checkfirst=True)

    op.add_column("agencies", sa.Column("agency_type", sa.Text(), nullable=True))
    op.add_column("agencies", sa.Column("country", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("role", user_role, nullable=False, server_default=sa.text("'agency_admin'")))
    op.add_column("users", sa.Column("email_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("users", sa.Column("phone_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("users", sa.Column("failed_login_count", sa.Integer(), nullable=False, server_default=sa.text("0")))
    op.add_column("users", sa.Column("locked_until", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("auth_sessions", sa.Column("refresh_token_hash", sa.Text(), nullable=True, unique=True))
    op.add_column("auth_sessions", sa.Column("ip_address", sa.Text(), nullable=True))
    op.add_column("auth_sessions", sa.Column("browser", sa.Text(), nullable=True))
    op.add_column("auth_sessions", sa.Column("device", sa.Text(), nullable=True))
    op.add_column("auth_sessions", sa.Column("last_activity", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))

    op.create_table(
        "otp_codes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("type", otp_type, nullable=False),
        sa.Column("otp_hash", sa.Text(), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("idx_otp_codes_user_type", "otp_codes", ["user_id", "type", "created_at"])
    op.create_index("idx_otp_codes_expires_at", "otp_codes", ["expires_at"])

    op.create_table(
        "password_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("idx_password_history_user", "password_history", ["user_id", "created_at"])

    op.create_table(
        "login_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("identifier", sa.Text(), nullable=True),
        sa.Column("ip_address", sa.Text(), nullable=True),
        sa.Column("browser", sa.Text(), nullable=True),
        sa.Column("device", sa.Text(), nullable=True),
        sa.Column("country", sa.Text(), nullable=True),
        sa.Column("status", login_history_status, nullable=False),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("logout_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("idx_login_history_user", "login_history", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("idx_login_history_user", table_name="login_history")
    op.drop_table("login_history")
    op.drop_index("idx_password_history_user", table_name="password_history")
    op.drop_table("password_history")
    op.drop_index("idx_otp_codes_expires_at", table_name="otp_codes")
    op.drop_index("idx_otp_codes_user_type", table_name="otp_codes")
    op.drop_table("otp_codes")
    op.drop_column("auth_sessions", "last_activity")
    op.drop_column("auth_sessions", "device")
    op.drop_column("auth_sessions", "browser")
    op.drop_column("auth_sessions", "ip_address")
    op.drop_column("auth_sessions", "refresh_token_hash")
    op.drop_column("users", "last_login_at")
    op.drop_column("users", "locked_until")
    op.drop_column("users", "failed_login_count")
    op.drop_column("users", "phone_verified")
    op.drop_column("users", "email_verified")
    op.drop_column("users", "role")
    op.drop_column("agencies", "country")
    op.drop_column("agencies", "agency_type")
    login_history_status.drop(op.get_bind(), checkfirst=True)
    otp_type.drop(op.get_bind(), checkfirst=True)
    user_role.drop(op.get_bind(), checkfirst=True)
