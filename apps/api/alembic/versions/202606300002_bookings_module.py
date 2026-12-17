"""bookings module

Revision ID: 202606300002
Revises: 202606300001
Create Date: 2026-06-30
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202606300002"
down_revision: Union[str, None] = "202606300001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

booking_type = postgresql.ENUM(
    "hotel",
    "flight",
    "activity",
    "transfer",
    "insurance",
    "visa",
    "other",
    name="booking_type",
    create_type=False,
)
booking_status = postgresql.ENUM(
    "pending",
    "requested",
    "confirmed",
    "voucher_sent",
    "cancelled",
    "completed",
    name="booking_status",
    create_type=False,
)


def upgrade() -> None:
    booking_type.create(op.get_bind(), checkfirst=True)
    booking_status.create(op.get_bind(), checkfirst=True)
    op.create_table(
        "bookings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("itinerary_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("itineraries.id", ondelete="SET NULL"), nullable=True),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("supplier_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("type", booking_type, nullable=False),
        sa.Column("status", booking_status, nullable=False, server_default=sa.text("'pending'")),
        sa.Column("guest_name", sa.Text(), nullable=False),
        sa.Column("service_name", sa.Text(), nullable=False),
        sa.Column("destination", sa.Text(), nullable=True),
        sa.Column("supplier_name", sa.Text(), nullable=True),
        sa.Column("confirmation_number", sa.Text(), nullable=True),
        sa.Column("voucher_url", sa.Text(), nullable=True),
        sa.Column("travel_date", sa.Date(), nullable=True),
        sa.Column("cost_amount", sa.Numeric(12, 2), nullable=True),
        sa.Column("currency", sa.String(3), nullable=False, server_default=sa.text("'INR'")),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("cost_amount IS NULL OR cost_amount >= 0", name="ck_bookings_cost_non_negative"),
    )
    op.create_index("idx_bookings_agency_status", "bookings", ["agency_id", "status"])
    op.create_index("idx_bookings_agency_type", "bookings", ["agency_id", "type"])
    op.create_index("idx_bookings_travel_date", "bookings", ["agency_id", "travel_date"])
    op.create_index(
        "idx_bookings_search",
        "bookings",
        ["guest_name", "service_name", "supplier_name", "confirmation_number", "destination"],
        postgresql_using="gin",
        postgresql_ops={
            "guest_name": "gin_trgm_ops",
            "service_name": "gin_trgm_ops",
            "supplier_name": "gin_trgm_ops",
            "confirmation_number": "gin_trgm_ops",
            "destination": "gin_trgm_ops",
        },
    )


def downgrade() -> None:
    op.drop_index("idx_bookings_search", table_name="bookings")
    op.drop_index("idx_bookings_travel_date", table_name="bookings")
    op.drop_index("idx_bookings_agency_type", table_name="bookings")
    op.drop_index("idx_bookings_agency_status", table_name="bookings")
    op.drop_table("bookings")
    booking_status.drop(op.get_bind(), checkfirst=True)
    booking_type.drop(op.get_bind(), checkfirst=True)
