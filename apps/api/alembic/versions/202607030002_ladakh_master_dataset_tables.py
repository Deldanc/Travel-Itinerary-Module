"""ladakh master dataset tables

Revision ID: 202607030002
Revises: 202607030001
Create Date: 2026-07-03 20:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "202607030002"
down_revision: Union[str, None] = "202607030001"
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
        "hotel_room_rates",
        *common_columns(),
        sa.Column("hotel_id", sa.UUID(), nullable=True),
        sa.Column("inventory_id", sa.Text(), nullable=False),
        sa.Column("source_hotel_id", sa.Text(), nullable=True),
        sa.Column("hotel_name", sa.Text(), nullable=False),
        sa.Column("room_type", sa.Text(), nullable=False),
        sa.Column("meal_plan", sa.String(length=20), nullable=False),
        sa.Column("season_name", sa.Text(), nullable=True),
        sa.Column("starts_on", sa.Date(), nullable=True),
        sa.Column("ends_on", sa.Date(), nullable=True),
        sa.Column("b2b_rate_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("selling_rate_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("availability", sa.Integer(), nullable=True),
        sa.Column("cancellation_policy", sa.Text(), nullable=True),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.ForeignKeyConstraint(["hotel_id"], ["hotels.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "inventory_id", name="uq_hotel_room_rates_agency_inventory"),
    )
    op.create_index("idx_hotel_room_rates_hotel_meal", "hotel_room_rates", ["agency_id", "hotel_name", "meal_plan"])
    op.create_index("idx_hotel_room_rates_search", "hotel_room_rates", ["hotel_name", "room_type", "season_name"])

    op.create_table(
        "drivers",
        *common_columns(),
        sa.Column("supplier_id", sa.UUID(), nullable=True),
        sa.Column("driver_id", sa.Text(), nullable=False),
        sa.Column("driver_name", sa.Text(), nullable=False),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("license_no", sa.Text(), nullable=True),
        sa.Column("vehicle_assigned", sa.Text(), nullable=True),
        sa.Column("route_expertise", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("daily_fee", sa.Numeric(12, 2), nullable=True),
        sa.Column("rating", sa.Numeric(3, 2), nullable=True),
        sa.Column("availability_status", sa.String(length=80), nullable=False),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "driver_id", name="uq_drivers_agency_driver_id"),
    )
    op.create_index("idx_drivers_phone", "drivers", ["agency_id", "phone"])
    op.create_index("idx_drivers_search", "drivers", ["driver_name", "vehicle_assigned", "license_no"])

    op.create_table(
        "destinations",
        *common_columns(),
        sa.Column("destination_id", sa.Text(), nullable=False),
        sa.Column("destination_name", sa.Text(), nullable=False),
        sa.Column("destination_type", sa.Text(), nullable=True),
        sa.Column("region", sa.Text(), nullable=True),
        sa.Column("altitude_m", sa.Integer(), nullable=True),
        sa.Column("latitude", sa.Numeric(10, 7), nullable=True),
        sa.Column("longitude", sa.Numeric(10, 7), nullable=True),
        sa.Column("permit_required", sa.Boolean(), nullable=False),
        sa.Column("best_season", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "destination_id", name="uq_destinations_agency_destination_id"),
    )
    op.create_index("idx_destinations_type", "destinations", ["agency_id", "destination_type"])
    op.create_index("idx_destinations_search", "destinations", ["destination_name", "region", "destination_type"])

    op.create_table(
        "monasteries",
        *common_columns(),
        sa.Column("destination_id", sa.Text(), nullable=False),
        sa.Column("destination_name", sa.Text(), nullable=False),
        sa.Column("region", sa.Text(), nullable=True),
        sa.Column("altitude_m", sa.Integer(), nullable=True),
        sa.Column("opening_hours", sa.Text(), nullable=True),
        sa.Column("entry_fee_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "destination_id", name="uq_monasteries_agency_destination_id"),
    )
    op.create_index("idx_monasteries_region", "monasteries", ["agency_id", "region"])
    op.create_index("idx_monasteries_search", "monasteries", ["destination_name", "region"])

    op.create_table(
        "lakes",
        *common_columns(),
        sa.Column("destination_id", sa.Text(), nullable=False),
        sa.Column("destination_name", sa.Text(), nullable=False),
        sa.Column("region", sa.Text(), nullable=True),
        sa.Column("altitude_m", sa.Integer(), nullable=True),
        sa.Column("permit_required", sa.Boolean(), nullable=False),
        sa.Column("road_status_notes", sa.Text(), nullable=True),
        sa.Column("backup_route", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "destination_id", name="uq_lakes_agency_destination_id"),
    )
    op.create_index("idx_lakes_permit", "lakes", ["agency_id", "permit_required"])
    op.create_index("idx_lakes_search", "lakes", ["destination_name", "region"])

    op.create_table(
        "master_suppliers",
        *common_columns(),
        sa.Column("supplier_id", sa.Text(), nullable=False),
        sa.Column("supplier_name", sa.Text(), nullable=False),
        sa.Column("supplier_type", sa.Text(), nullable=True),
        sa.Column("area", sa.Text(), nullable=True),
        sa.Column("contact_person", sa.Text(), nullable=True),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("commission_percent", sa.Numeric(6, 2), nullable=True),
        sa.Column("rating", sa.Numeric(3, 2), nullable=True),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "supplier_id", name="uq_master_suppliers_agency_supplier_id"),
    )
    op.create_index("idx_master_suppliers_type", "master_suppliers", ["agency_id", "supplier_type"])
    op.create_index("idx_master_suppliers_search", "master_suppliers", ["supplier_name", "supplier_type", "area"])

    op.create_table(
        "master_crm_leads",
        *common_columns(),
        sa.Column("lead_id", sa.Text(), nullable=False),
        sa.Column("customer_name", sa.Text(), nullable=False),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("destination", sa.Text(), nullable=True),
        sa.Column("travel_date", sa.Date(), nullable=True),
        sa.Column("budget_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("traveler_count", sa.Integer(), nullable=True),
        sa.Column("lead_source", sa.Text(), nullable=True),
        sa.Column("lead_status", sa.String(length=80), nullable=False),
        metadata_column(),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "lead_id", name="uq_master_crm_leads_agency_lead_id"),
    )
    op.create_index("idx_master_crm_leads_status", "master_crm_leads", ["agency_id", "lead_status"])
    op.create_index("idx_master_crm_leads_search", "master_crm_leads", ["customer_name", "destination", "phone", "email"])

    op.create_table(
        "master_customer_documents",
        *common_columns(),
        sa.Column("document_id", sa.Text(), nullable=False),
        sa.Column("customer_reference", sa.Text(), nullable=True),
        sa.Column("booking_reference", sa.Text(), nullable=True),
        sa.Column("document_type", sa.Text(), nullable=True),
        sa.Column("document_name", sa.Text(), nullable=True),
        sa.Column("passport_status", sa.Text(), nullable=True),
        sa.Column("visa_status", sa.Text(), nullable=True),
        sa.Column("ilp_status", sa.Text(), nullable=True),
        sa.Column("file_url", sa.Text(), nullable=True),
        metadata_column(),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "document_id", name="uq_master_customer_documents_agency_document_id"),
    )
    op.create_index("idx_master_customer_documents_customer", "master_customer_documents", ["agency_id", "customer_reference"])
    op.create_index("idx_master_customer_documents_booking", "master_customer_documents", ["agency_id", "booking_reference"])

    op.create_table(
        "master_invoices",
        *common_columns(),
        sa.Column("invoice_id", sa.Text(), nullable=False),
        sa.Column("booking_reference", sa.Text(), nullable=True),
        sa.Column("customer_reference", sa.Text(), nullable=True),
        sa.Column("subtotal_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("gst_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("total_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("paid_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("outstanding_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("profit_inr", sa.Numeric(12, 2), nullable=True),
        sa.Column("status", sa.String(length=80), nullable=False),
        sa.Column("issued_on", sa.Date(), nullable=True),
        sa.Column("due_on", sa.Date(), nullable=True),
        metadata_column(),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "invoice_id", name="uq_master_invoices_agency_invoice_id"),
    )
    op.create_index("idx_master_invoices_booking", "master_invoices", ["agency_id", "booking_reference"])
    op.create_index("idx_master_invoices_status", "master_invoices", ["agency_id", "status"])

    op.create_table(
        "master_operations",
        *common_columns(),
        sa.Column("operation_id", sa.Text(), nullable=False),
        sa.Column("booking_reference", sa.Text(), nullable=True),
        sa.Column("travel_date", sa.Date(), nullable=True),
        sa.Column("destination", sa.Text(), nullable=True),
        sa.Column("driver_name", sa.Text(), nullable=True),
        sa.Column("vehicle_name", sa.Text(), nullable=True),
        sa.Column("guide_name", sa.Text(), nullable=True),
        sa.Column("permit_status", sa.Text(), nullable=True),
        sa.Column("current_status", sa.String(length=80), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        metadata_column(),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "operation_id", name="uq_master_operations_agency_operation_id"),
    )
    op.create_index("idx_master_operations_date", "master_operations", ["agency_id", "travel_date"])
    op.create_index("idx_master_operations_status", "master_operations", ["agency_id", "current_status"])

    op.create_table(
        "ai_knowledge_rules",
        *common_columns(),
        sa.Column("rule_id", sa.Text(), nullable=False),
        sa.Column("category", sa.Text(), nullable=False),
        sa.Column("trigger_text", sa.Text(), nullable=False),
        sa.Column("recommendation", sa.Text(), nullable=False),
        sa.Column("destination", sa.Text(), nullable=True),
        sa.Column("priority", sa.Integer(), nullable=False),
        metadata_column(),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        agency_fk(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "rule_id", name="uq_ai_knowledge_rules_agency_rule_id"),
    )
    op.create_index("idx_ai_knowledge_rules_category", "ai_knowledge_rules", ["agency_id", "category"])
    op.create_index("idx_ai_knowledge_rules_search", "ai_knowledge_rules", ["category", "trigger_text", "destination"])


def downgrade() -> None:
    op.drop_table("ai_knowledge_rules")
    op.drop_table("master_operations")
    op.drop_table("master_invoices")
    op.drop_table("master_customer_documents")
    op.drop_table("master_crm_leads")
    op.drop_table("master_suppliers")
    op.drop_table("lakes")
    op.drop_table("monasteries")
    op.drop_table("destinations")
    op.drop_table("drivers")
    op.drop_table("hotel_room_rates")
