"""more ladakh dataset tables

Revision ID: 202607060001
Revises: 202607030002
Create Date: 2026-07-06 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "202607060001"
down_revision: Union[str, None] = "202607030002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    ]


def common_columns() -> list[sa.Column]:
    return [
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("agency_id", sa.UUID(), nullable=False),
    ]


def metadata_column() -> sa.Column:
    return sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False)


def agency_fk() -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint(["agency_id"], ["agencies.id"], ondelete="CASCADE")


def upgrade() -> None:
    op.create_table(
        "cost_engine_configs",
        *common_columns(),
        sa.Column("engine_id", sa.Text(), nullable=False),
        sa.Column("component", sa.Text(), nullable=False),
        sa.Column("selection", sa.Text(), nullable=False),
        sa.Column("linked_master", sa.Text(), nullable=True),
        sa.Column("quantity_rule", sa.Text(), nullable=True),
        sa.Column("base_cost_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("auto_formula", sa.Text(), nullable=True),
        sa.Column("gst_percent", sa.Numeric(6, 2), nullable=True),
        sa.Column("markup_percent", sa.Numeric(6, 2), nullable=True),
        sa.Column("discount_percent", sa.Numeric(6, 2), nullable=True),
        sa.Column("final_cost_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "engine_id", name="uq_cost_engine_configs_agency_engine_id"),
    )
    op.create_index("idx_cost_engine_configs_component", "cost_engine_configs", ["agency_id", "component"])
    op.create_index("idx_cost_engine_configs_search", "cost_engine_configs", ["component", "selection", "linked_master"])

    op.create_table(
        "itinerary_templates",
        *common_columns(),
        sa.Column("template_id", sa.Text(), nullable=False),
        sa.Column("package_name", sa.Text(), nullable=False),
        sa.Column("day_number", sa.Integer(), nullable=False),
        sa.Column("from_place", sa.Text(), nullable=True),
        sa.Column("to_place", sa.Text(), nullable=True),
        sa.Column("night_stay", sa.Text(), nullable=True),
        sa.Column("suggested_hotel", sa.Text(), nullable=True),
        sa.Column("vehicle", sa.Text(), nullable=True),
        sa.Column("breakfast", sa.Text(), nullable=True),
        sa.Column("lunch", sa.Text(), nullable=True),
        sa.Column("dinner", sa.Text(), nullable=True),
        sa.Column("guide", sa.Text(), nullable=True),
        sa.Column("activities", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "template_id", "day_number", name="uq_itinerary_templates_agency_template_day"),
    )
    op.create_index("idx_itinerary_templates_package", "itinerary_templates", ["agency_id", "package_name"])
    op.create_index("idx_itinerary_templates_search", "itinerary_templates", ["package_name", "from_place", "to_place", "night_stay"])

    op.create_table(
        "attractions",
        *common_columns(),
        sa.Column("attraction_id", sa.Text(), nullable=False),
        sa.Column("attraction_name", sa.Text(), nullable=False),
        sa.Column("category", sa.Text(), nullable=True),
        sa.Column("destination", sa.Text(), nullable=True),
        sa.Column("area", sa.Text(), nullable=True),
        sa.Column("altitude_m", sa.Integer(), nullable=True),
        sa.Column("permit_required", sa.Boolean(), nullable=False),
        sa.Column("entry_fee_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("opening_hours", sa.Text(), nullable=True),
        sa.Column("best_season", sa.Text(), nullable=True),
        sa.Column("recommended_duration", sa.Text(), nullable=True),
        sa.Column("nearby_hotels", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "attraction_id", name="uq_attractions_agency_attraction_id"),
    )
    op.create_index("idx_attractions_destination", "attractions", ["agency_id", "destination"])
    op.create_index("idx_attractions_search", "attractions", ["attraction_name", "category", "destination", "area"])

    op.create_table(
        "master_bookings",
        *common_columns(),
        sa.Column("booking_id", sa.Text(), nullable=False),
        sa.Column("booking_date", sa.Date(), nullable=True),
        sa.Column("travel_agency", sa.Text(), nullable=True),
        sa.Column("sales_executive", sa.Text(), nullable=True),
        sa.Column("customer_name", sa.Text(), nullable=False),
        sa.Column("whatsapp", sa.Text(), nullable=True),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("nationality", sa.Text(), nullable=True),
        sa.Column("destination", sa.Text(), nullable=True),
        sa.Column("adults", sa.Integer(), nullable=False),
        sa.Column("children", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=80), nullable=False),
        metadata_column(),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "booking_id", name="uq_master_bookings_agency_booking_id"),
    )
    op.create_index("idx_master_bookings_date", "master_bookings", ["agency_id", "booking_date"])
    op.create_index("idx_master_bookings_search", "master_bookings", ["customer_name", "destination", "whatsapp", "email"])

    op.create_table(
        "master_quotations",
        *common_columns(),
        sa.Column("quotation_id", sa.Text(), nullable=False),
        sa.Column("booking_reference", sa.Text(), nullable=True),
        sa.Column("customer_name", sa.Text(), nullable=True),
        sa.Column("total_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("status", sa.String(length=80), nullable=False),
        sa.Column("fields", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        metadata_column(),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "quotation_id", name="uq_master_quotations_agency_quotation_id"),
    )
    op.create_index("idx_master_quotations_booking", "master_quotations", ["agency_id", "booking_reference"])
    op.create_index("idx_master_quotations_search", "master_quotations", ["quotation_id", "booking_reference", "customer_name"])


def downgrade() -> None:
    op.drop_table("master_quotations")
    op.drop_table("master_bookings")
    op.drop_table("attractions")
    op.drop_table("itinerary_templates")
    op.drop_table("cost_engine_configs")
