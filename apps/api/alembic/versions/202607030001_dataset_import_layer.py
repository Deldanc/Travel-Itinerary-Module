"""dataset import layer

Revision ID: 202607030001
Revises: 2808b7c20a20
Create Date: 2026-07-03 16:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "202607030001"
down_revision: Union[str, None] = "2808b7c20a20"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def common_columns(agency_required: bool = True) -> list[sa.Column]:
    columns = [
        sa.Column("id", sa.UUID(), nullable=False),
    ]
    if agency_required:
        columns.append(sa.Column("agency_id", sa.UUID(), nullable=False))
    else:
        columns.append(sa.Column("agency_id", sa.UUID(), nullable=True))
    return columns


def timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "dataset_imports",
        *common_columns(),
        sa.Column("dataset_type", sa.String(length=80), nullable=False),
        sa.Column("source_name", sa.Text(), nullable=False),
        sa.Column("source_checksum", sa.String(length=64), nullable=True),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("total_rows", sa.Integer(), nullable=False),
        sa.Column("processed_rows", sa.Integer(), nullable=False),
        sa.Column("inserted_rows", sa.Integer(), nullable=False),
        sa.Column("updated_rows", sa.Integer(), nullable=False),
        sa.Column("duplicate_rows", sa.Integer(), nullable=False),
        sa.Column("error_rows", sa.Integer(), nullable=False),
        sa.Column("errors", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("options", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        *timestamps(),
        sa.ForeignKeyConstraint(["agency_id"], ["agencies.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("idx_dataset_imports_agency_dataset", "dataset_imports", ["agency_id", "dataset_type", "created_at"])
    op.create_index("idx_dataset_imports_status", "dataset_imports", ["agency_id", "status"])

    op.create_table(
        "countries",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("iso2", sa.String(length=2), nullable=True),
        sa.Column("iso3", sa.String(length=3), nullable=True),
        sa.Column("phone_code", sa.String(length=16), nullable=True),
        *timestamps(),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("iso2", name="uq_countries_iso2"),
        sa.UniqueConstraint("name", name="uq_countries_name"),
    )
    op.create_index("idx_countries_search", "countries", ["name", "iso2", "iso3"])

    op.create_table(
        "states",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("country_id", sa.UUID(), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("code", sa.String(length=32), nullable=True),
        *timestamps(),
        sa.ForeignKeyConstraint(["country_id"], ["countries.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("country_id", "name", name="uq_states_country_name"),
    )
    op.create_index("idx_states_country", "states", ["country_id"])
    op.create_index("idx_states_search", "states", ["name", "code"])

    op.create_table(
        "cities",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("state_id", sa.UUID(), nullable=True),
        sa.Column("country_id", sa.UUID(), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("latitude", sa.Numeric(10, 7), nullable=True),
        sa.Column("longitude", sa.Numeric(10, 7), nullable=True),
        *timestamps(),
        sa.ForeignKeyConstraint(["country_id"], ["countries.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["state_id"], ["states.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("state_id", "name", name="uq_cities_state_name"),
    )
    op.create_index("idx_cities_state", "cities", ["state_id"])
    op.create_index("idx_cities_search", "cities", ["name"])

    op.create_table(
        "vehicles",
        *common_columns(),
        sa.Column("supplier_id", sa.UUID(), nullable=True),
        sa.Column("category_id", sa.UUID(), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("vehicle_type", sa.String(length=80), nullable=False),
        sa.Column("destination", sa.Text(), nullable=True),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column("luggage_capacity", sa.Text(), nullable=True),
        sa.Column("driver_cost", sa.Numeric(12, 2), nullable=True),
        sa.Column("daily_rate", sa.Numeric(12, 2), nullable=True),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("permit_notes", sa.Text(), nullable=True),
        sa.Column("route_pricing", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        sa.ForeignKeyConstraint(["agency_id"], ["agencies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["category_id"], ["vehicle_categories.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "name", "vehicle_type", name="uq_vehicles_agency_name_type"),
    )
    op.create_index("idx_vehicles_agency_type", "vehicles", ["agency_id", "vehicle_type"])
    op.create_index("idx_vehicles_agency_capacity", "vehicles", ["agency_id", "capacity"])
    op.create_index("idx_vehicles_search", "vehicles", ["name", "vehicle_type", "destination"])

    op.create_table(
        "restaurants",
        *common_columns(),
        sa.Column("supplier_id", sa.UUID(), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("area", sa.Text(), nullable=False),
        sa.Column("cuisine", sa.Text(), nullable=True),
        sa.Column("meal_types", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("price_per_person", sa.Numeric(12, 2), nullable=True),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("amenities", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        sa.ForeignKeyConstraint(["agency_id"], ["agencies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "name", "area", name="uq_restaurants_agency_name_area"),
    )
    op.create_index("idx_restaurants_agency_area", "restaurants", ["agency_id", "area"])
    op.create_index("idx_restaurants_search", "restaurants", ["name", "area", "cuisine"])

    op.create_table(
        "guides",
        *common_columns(),
        sa.Column("supplier_id", sa.UUID(), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("languages", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("routes", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("daily_fee", sa.Numeric(12, 2), nullable=True),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("availability_status", sa.String(length=80), nullable=False),
        sa.Column("license_number", sa.Text(), nullable=True),
        sa.Column("experience_years", sa.Numeric(5, 2), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        sa.ForeignKeyConstraint(["agency_id"], ["agencies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "name", "phone", name="uq_guides_agency_name_phone"),
    )
    op.create_index("idx_guides_agency_available", "guides", ["agency_id", "availability_status"])
    op.create_index("idx_guides_search", "guides", ["name", "phone", "languages"])

    op.create_table(
        "activities",
        *common_columns(),
        sa.Column("supplier_id", sa.UUID(), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("supplier_name", sa.Text(), nullable=True),
        sa.Column("location", sa.Text(), nullable=False),
        sa.Column("price", sa.Numeric(12, 2), nullable=True),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("duration", sa.Text(), nullable=True),
        sa.Column("age_limits", sa.Text(), nullable=True),
        sa.Column("cancellation_terms", sa.Text(), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        sa.ForeignKeyConstraint(["agency_id"], ["agencies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "name", "location", name="uq_activities_agency_name_location"),
    )
    op.create_index("idx_activities_agency_location", "activities", ["agency_id", "location"])
    op.create_index("idx_activities_search", "activities", ["name", "location", "supplier_name"])

    op.create_table(
        "routes",
        *common_columns(),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("start_city", sa.Text(), nullable=False),
        sa.Column("end_city", sa.Text(), nullable=False),
        sa.Column("distance_km", sa.Numeric(10, 2), nullable=True),
        sa.Column("duration_minutes", sa.Integer(), nullable=True),
        sa.Column("permit_required", sa.Boolean(), nullable=False),
        sa.Column("permit_type", sa.Text(), nullable=True),
        sa.Column("advisory", sa.Text(), nullable=True),
        sa.Column("backup_route", sa.Text(), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        *timestamps(),
        sa.ForeignKeyConstraint(["agency_id"], ["agencies.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "name", name="uq_routes_agency_name"),
    )
    op.create_index("idx_routes_agency_start_end", "routes", ["agency_id", "start_city", "end_city"])
    op.create_index("idx_routes_search", "routes", ["name", "start_city", "end_city"])

    op.create_table(
        "airports",
        *common_columns(agency_required=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("iata_code", sa.String(length=3), nullable=True),
        sa.Column("icao_code", sa.String(length=4), nullable=True),
        sa.Column("city", sa.Text(), nullable=True),
        sa.Column("state", sa.Text(), nullable=True),
        sa.Column("country", sa.Text(), nullable=True),
        sa.Column("latitude", sa.Numeric(10, 7), nullable=True),
        sa.Column("longitude", sa.Numeric(10, 7), nullable=True),
        sa.Column("timezone", sa.Text(), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        *timestamps(),
        sa.ForeignKeyConstraint(["agency_id"], ["agencies.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("iata_code", name="uq_airports_iata_code"),
    )
    op.create_index("idx_airports_city", "airports", ["city", "country"])
    op.create_index("idx_airports_search", "airports", ["name", "iata_code", "city"])

    op.create_table(
        "packages",
        *common_columns(),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("destinations", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("days", sa.Integer(), nullable=False),
        sa.Column("nights", sa.Integer(), nullable=False),
        sa.Column("travel_style", sa.Text(), nullable=True),
        sa.Column("estimated_cost", sa.Numeric(12, 2), nullable=True),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("hotels", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("vehicle", sa.Text(), nullable=True),
        sa.Column("highlights", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("inclusions", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("itinerary", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("valid_from", sa.Date(), nullable=True),
        sa.Column("valid_to", sa.Date(), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        *timestamps(),
        sa.ForeignKeyConstraint(["agency_id"], ["agencies.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agency_id", "name", "days", "nights", name="uq_packages_agency_name_duration"),
    )
    op.create_index("idx_packages_agency_duration", "packages", ["agency_id", "days", "nights"])
    op.create_index("idx_packages_search", "packages", ["name", "destinations", "travel_style"])


def downgrade() -> None:
    op.drop_table("packages")
    op.drop_table("airports")
    op.drop_table("routes")
    op.drop_table("activities")
    op.drop_table("guides")
    op.drop_table("restaurants")
    op.drop_table("vehicles")
    op.drop_table("cities")
    op.drop_table("states")
    op.drop_table("countries")
    op.drop_table("dataset_imports")
