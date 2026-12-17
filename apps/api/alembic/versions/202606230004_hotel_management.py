"""hotel management

Revision ID: 202606230004
Revises: 202606230003
Create Date: 2026-06-23
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202606230004"
down_revision: Union[str, None] = "202606230003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "hotels",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("supplier_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("destination", sa.Text(), nullable=False),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("star_rating", sa.Numeric(2, 1), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("amenities", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "hotel_room_types",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("hotel_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("hotels.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("occupancy", sa.Integer(), nullable=False, server_default="2"),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("occupancy > 0", name="ck_hotel_room_types_occupancy_positive"),
    )

    op.create_table(
        "hotel_seasonal_rates",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("room_type_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("hotel_room_types.id", ondelete="CASCADE"), nullable=False),
        sa.Column("starts_on", sa.Date(), nullable=False),
        sa.Column("ends_on", sa.Date(), nullable=False),
        sa.Column("currency", sa.CHAR(3), nullable=False, server_default=sa.text("'USD'")),
        sa.Column("base_rate", sa.Numeric(12, 2), nullable=False),
        sa.Column("markup_percent", sa.Numeric(6, 3), nullable=False, server_default="0"),
        sa.Column("availability", sa.Integer(), nullable=True),
        sa.CheckConstraint("ends_on >= starts_on", name="ck_hotel_rates_valid_date_range"),
        sa.CheckConstraint("base_rate >= 0", name="ck_hotel_rates_base_rate_non_negative"),
        sa.CheckConstraint("availability IS NULL OR availability >= 0", name="ck_hotel_rates_availability_non_negative"),
    )

    op.create_table(
        "hotel_images",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("hotel_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("hotels.id", ondelete="CASCADE"), nullable=False),
        sa.Column("url", sa.Text(), nullable=False),
        sa.Column("alt_text", sa.Text(), nullable=True),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "hotel_availability",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("room_type_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("hotel_room_types.id", ondelete="CASCADE"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("available_rooms", sa.Integer(), nullable=False),
        sa.Column("stop_sell", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("available_rooms >= 0", name="ck_hotel_availability_rooms_non_negative"),
        sa.UniqueConstraint("room_type_id", "date", name="uq_hotel_availability_room_date"),
    )

    op.create_index("idx_hotels_agency_destination", "hotels", ["agency_id", "destination"])
    op.create_index("idx_hotels_agency_active", "hotels", ["agency_id", "is_active"])
    op.create_index(
        "idx_hotels_search",
        "hotels",
        ["name", "destination", "address"],
        postgresql_using="gin",
        postgresql_ops={"name": "gin_trgm_ops", "destination": "gin_trgm_ops", "address": "gin_trgm_ops"},
    )
    op.create_index("idx_room_types_hotel", "hotel_room_types", ["agency_id", "hotel_id"])
    op.create_index("idx_hotel_rates_room_dates", "hotel_seasonal_rates", ["agency_id", "room_type_id", "starts_on", "ends_on"])
    op.create_index("idx_hotel_images_hotel", "hotel_images", ["agency_id", "hotel_id", "position"])
    op.create_index("idx_hotel_availability_room_date", "hotel_availability", ["agency_id", "room_type_id", "date"])


def downgrade() -> None:
    op.drop_index("idx_hotel_availability_room_date", table_name="hotel_availability")
    op.drop_index("idx_hotel_images_hotel", table_name="hotel_images")
    op.drop_index("idx_hotel_rates_room_dates", table_name="hotel_seasonal_rates")
    op.drop_index("idx_room_types_hotel", table_name="hotel_room_types")
    op.drop_index("idx_hotels_search", table_name="hotels")
    op.drop_index("idx_hotels_agency_active", table_name="hotels")
    op.drop_index("idx_hotels_agency_destination", table_name="hotels")
    op.drop_table("hotel_availability")
    op.drop_table("hotel_images")
    op.drop_table("hotel_seasonal_rates")
    op.drop_table("hotel_room_types")
    op.drop_table("hotels")
