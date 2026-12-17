"""customer portal

Revision ID: 202606230008
Revises: 202606230007
Create Date: 2026-06-23
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202606230008"
down_revision: Union[str, None] = "202606230007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    sender_type = postgresql.ENUM("customer", "agent", "system", name="portal_message_sender", create_type=False)
    sender_type.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "portal_messages",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("itinerary_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("itineraries.id", ondelete="CASCADE"), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("sender_type", sender_type, nullable=False, server_default=sa.text("'customer'")),
        sa.Column("sender_name", sa.Text(), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("length(trim(body)) > 0", name="ck_portal_messages_body_not_blank"),
    )
    op.create_index("idx_portal_messages_trip", "portal_messages", ["agency_id", "itinerary_id", "created_at"])


def downgrade() -> None:
    op.drop_index("idx_portal_messages_trip", table_name="portal_messages")
    op.drop_table("portal_messages")
    postgresql.ENUM(name="portal_message_sender").drop(op.get_bind(), checkfirst=True)
