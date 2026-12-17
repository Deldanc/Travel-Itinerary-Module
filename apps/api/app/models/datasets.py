from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID, uuid4

from sqlalchemy import Date, DateTime, ForeignKey, Index, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB, UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DatasetImport(Base):
    __tablename__ = "dataset_imports"
    __table_args__ = (
        Index("idx_dataset_imports_agency_dataset", "agency_id", "dataset_type", "created_at"),
        Index("idx_dataset_imports_status", "agency_id", "status"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    dataset_type: Mapped[str] = mapped_column(String(80), nullable=False)
    source_name: Mapped[str] = mapped_column(Text, nullable=False)
    source_checksum: Mapped[Optional[str]] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="running")
    total_rows: Mapped[int] = mapped_column(nullable=False, default=0)
    processed_rows: Mapped[int] = mapped_column(nullable=False, default=0)
    inserted_rows: Mapped[int] = mapped_column(nullable=False, default=0)
    updated_rows: Mapped[int] = mapped_column(nullable=False, default=0)
    duplicate_rows: Mapped[int] = mapped_column(nullable=False, default=0)
    error_rows: Mapped[int] = mapped_column(nullable=False, default=0)
    errors: Mapped[list[dict]] = mapped_column(JSONB, nullable=False, default=list)
    options: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Country(Base):
    __tablename__ = "countries"
    __table_args__ = (
        UniqueConstraint("iso2", name="uq_countries_iso2"),
        UniqueConstraint("name", name="uq_countries_name"),
        Index("idx_countries_search", "name", "iso2", "iso3"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    iso2: Mapped[Optional[str]] = mapped_column(String(2))
    iso3: Mapped[Optional[str]] = mapped_column(String(3))
    phone_code: Mapped[Optional[str]] = mapped_column(String(16))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class State(Base):
    __tablename__ = "states"
    __table_args__ = (
        UniqueConstraint("country_id", "name", name="uq_states_country_name"),
        Index("idx_states_country", "country_id"),
        Index("idx_states_search", "name", "code"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    country_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("countries.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    code: Mapped[Optional[str]] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class City(Base):
    __tablename__ = "cities"
    __table_args__ = (
        UniqueConstraint("state_id", "name", name="uq_cities_state_name"),
        Index("idx_cities_state", "state_id"),
        Index("idx_cities_search", "name"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    state_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("states.id", ondelete="SET NULL"))
    country_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("countries.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    latitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 7))
    longitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 7))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Vehicle(Base):
    __tablename__ = "vehicles"
    __table_args__ = (
        UniqueConstraint("agency_id", "name", "vehicle_type", name="uq_vehicles_agency_name_type"),
        Index("idx_vehicles_agency_type", "agency_id", "vehicle_type"),
        Index("idx_vehicles_agency_capacity", "agency_id", "capacity"),
        Index("idx_vehicles_search", "name", "vehicle_type", "destination"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="SET NULL"))
    category_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("vehicle_categories.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    vehicle_type: Mapped[str] = mapped_column(String(80), nullable=False)
    destination: Mapped[Optional[str]] = mapped_column(Text)
    capacity: Mapped[int] = mapped_column(nullable=False, default=4)
    luggage_capacity: Mapped[Optional[str]] = mapped_column(Text)
    driver_cost: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    daily_rate: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    permit_notes: Mapped[Optional[str]] = mapped_column(Text)
    route_pricing: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Restaurant(Base):
    __tablename__ = "restaurants"
    __table_args__ = (
        UniqueConstraint("agency_id", "name", "area", name="uq_restaurants_agency_name_area"),
        Index("idx_restaurants_agency_area", "agency_id", "area"),
        Index("idx_restaurants_search", "name", "area", "cuisine"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    area: Mapped[str] = mapped_column(Text, nullable=False)
    cuisine: Mapped[Optional[str]] = mapped_column(Text)
    meal_types: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    price_per_person: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    phone: Mapped[Optional[str]] = mapped_column(Text)
    amenities: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Guide(Base):
    __tablename__ = "guides"
    __table_args__ = (
        UniqueConstraint("agency_id", "name", "phone", name="uq_guides_agency_name_phone"),
        Index("idx_guides_agency_available", "agency_id", "availability_status"),
        Index("idx_guides_search", "name", "phone", "languages"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    languages: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    routes: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    daily_fee: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    availability_status: Mapped[str] = mapped_column(String(80), nullable=False, default="available")
    license_number: Mapped[Optional[str]] = mapped_column(Text)
    experience_years: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2))
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Activity(Base):
    __tablename__ = "activities"
    __table_args__ = (
        UniqueConstraint("agency_id", "name", "location", name="uq_activities_agency_name_location"),
        Index("idx_activities_agency_location", "agency_id", "location"),
        Index("idx_activities_search", "name", "location", "supplier_name"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    supplier_name: Mapped[Optional[str]] = mapped_column(Text)
    location: Mapped[str] = mapped_column(Text, nullable=False)
    price: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    duration: Mapped[Optional[str]] = mapped_column(Text)
    age_limits: Mapped[Optional[str]] = mapped_column(Text)
    cancellation_terms: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Route(Base):
    __tablename__ = "routes"
    __table_args__ = (
        UniqueConstraint("agency_id", "name", name="uq_routes_agency_name"),
        Index("idx_routes_agency_start_end", "agency_id", "start_city", "end_city"),
        Index("idx_routes_search", "name", "start_city", "end_city"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    start_city: Mapped[str] = mapped_column(Text, nullable=False)
    end_city: Mapped[str] = mapped_column(Text, nullable=False)
    distance_km: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2))
    duration_minutes: Mapped[Optional[int]] = mapped_column()
    permit_required: Mapped[bool] = mapped_column(nullable=False, default=False)
    permit_type: Mapped[Optional[str]] = mapped_column(Text)
    advisory: Mapped[Optional[str]] = mapped_column(Text)
    backup_route: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Airport(Base):
    __tablename__ = "airports"
    __table_args__ = (
        UniqueConstraint("iata_code", name="uq_airports_iata_code"),
        Index("idx_airports_city", "city", "country"),
        Index("idx_airports_search", "name", "iata_code", "city"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    iata_code: Mapped[Optional[str]] = mapped_column(String(3))
    icao_code: Mapped[Optional[str]] = mapped_column(String(4))
    city: Mapped[Optional[str]] = mapped_column(Text)
    state: Mapped[Optional[str]] = mapped_column(Text)
    country: Mapped[Optional[str]] = mapped_column(Text)
    latitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 7))
    longitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 7))
    timezone: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Package(Base):
    __tablename__ = "packages"
    __table_args__ = (
        UniqueConstraint("agency_id", "name", "days", "nights", name="uq_packages_agency_name_duration"),
        Index("idx_packages_agency_duration", "agency_id", "days", "nights"),
        Index("idx_packages_search", "name", "destinations", "travel_style"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    destinations: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    days: Mapped[int] = mapped_column(nullable=False)
    nights: Mapped[int] = mapped_column(nullable=False)
    travel_style: Mapped[Optional[str]] = mapped_column(Text)
    estimated_cost: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    hotels: Mapped[list[dict]] = mapped_column(JSONB, nullable=False, default=list)
    vehicle: Mapped[Optional[str]] = mapped_column(Text)
    highlights: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    inclusions: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    itinerary: Mapped[list[dict]] = mapped_column(JSONB, nullable=False, default=list)
    valid_from: Mapped[Optional[date]] = mapped_column(Date)
    valid_to: Mapped[Optional[date]] = mapped_column(Date)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class HotelRoomRate(Base):
    __tablename__ = "hotel_room_rates"
    __table_args__ = (
        UniqueConstraint("agency_id", "inventory_id", name="uq_hotel_room_rates_agency_inventory"),
        Index("idx_hotel_room_rates_hotel_meal", "agency_id", "hotel_name", "meal_plan"),
        Index("idx_hotel_room_rates_search", "hotel_name", "room_type", "season_name"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    hotel_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("hotels.id", ondelete="SET NULL"))
    inventory_id: Mapped[str] = mapped_column(Text, nullable=False)
    source_hotel_id: Mapped[Optional[str]] = mapped_column(Text)
    hotel_name: Mapped[str] = mapped_column(Text, nullable=False)
    room_type: Mapped[str] = mapped_column(Text, nullable=False)
    meal_plan: Mapped[str] = mapped_column(String(20), nullable=False, default="CP")
    season_name: Mapped[Optional[str]] = mapped_column(Text)
    starts_on: Mapped[Optional[date]] = mapped_column(Date)
    ends_on: Mapped[Optional[date]] = mapped_column(Date)
    b2b_rate_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    selling_rate_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    availability: Mapped[Optional[int]] = mapped_column()
    cancellation_policy: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Driver(Base):
    __tablename__ = "drivers"
    __table_args__ = (
        UniqueConstraint("agency_id", "driver_id", name="uq_drivers_agency_driver_id"),
        Index("idx_drivers_phone", "agency_id", "phone"),
        Index("idx_drivers_search", "driver_name", "vehicle_assigned", "license_no"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("suppliers.id", ondelete="SET NULL"))
    driver_id: Mapped[str] = mapped_column(Text, nullable=False)
    driver_name: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    license_no: Mapped[Optional[str]] = mapped_column(Text)
    vehicle_assigned: Mapped[Optional[str]] = mapped_column(Text)
    route_expertise: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    daily_fee: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    rating: Mapped[Optional[Decimal]] = mapped_column(Numeric(3, 2))
    availability_status: Mapped[str] = mapped_column(String(80), nullable=False, default="available")
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Destination(Base):
    __tablename__ = "destinations"
    __table_args__ = (
        UniqueConstraint("agency_id", "destination_id", name="uq_destinations_agency_destination_id"),
        Index("idx_destinations_type", "agency_id", "destination_type"),
        Index("idx_destinations_search", "destination_name", "region", "destination_type"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    destination_id: Mapped[str] = mapped_column(Text, nullable=False)
    destination_name: Mapped[str] = mapped_column(Text, nullable=False)
    destination_type: Mapped[Optional[str]] = mapped_column(Text)
    region: Mapped[Optional[str]] = mapped_column(Text)
    altitude_m: Mapped[Optional[int]] = mapped_column()
    latitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 7))
    longitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 7))
    permit_required: Mapped[bool] = mapped_column(nullable=False, default=False)
    best_season: Mapped[Optional[str]] = mapped_column(Text)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Monastery(Base):
    __tablename__ = "monasteries"
    __table_args__ = (
        UniqueConstraint("agency_id", "destination_id", name="uq_monasteries_agency_destination_id"),
        Index("idx_monasteries_region", "agency_id", "region"),
        Index("idx_monasteries_search", "destination_name", "region"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    destination_id: Mapped[str] = mapped_column(Text, nullable=False)
    destination_name: Mapped[str] = mapped_column(Text, nullable=False)
    region: Mapped[Optional[str]] = mapped_column(Text)
    altitude_m: Mapped[Optional[int]] = mapped_column()
    opening_hours: Mapped[Optional[str]] = mapped_column(Text)
    entry_fee_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    notes: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Lake(Base):
    __tablename__ = "lakes"
    __table_args__ = (
        UniqueConstraint("agency_id", "destination_id", name="uq_lakes_agency_destination_id"),
        Index("idx_lakes_permit", "agency_id", "permit_required"),
        Index("idx_lakes_search", "destination_name", "region"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    destination_id: Mapped[str] = mapped_column(Text, nullable=False)
    destination_name: Mapped[str] = mapped_column(Text, nullable=False)
    region: Mapped[Optional[str]] = mapped_column(Text)
    altitude_m: Mapped[Optional[int]] = mapped_column()
    permit_required: Mapped[bool] = mapped_column(nullable=False, default=True)
    road_status_notes: Mapped[Optional[str]] = mapped_column(Text)
    backup_route: Mapped[Optional[str]] = mapped_column(Text)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class MasterSupplier(Base):
    __tablename__ = "master_suppliers"
    __table_args__ = (
        UniqueConstraint("agency_id", "supplier_id", name="uq_master_suppliers_agency_supplier_id"),
        Index("idx_master_suppliers_type", "agency_id", "supplier_type"),
        Index("idx_master_suppliers_search", "supplier_name", "supplier_type", "area"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[str] = mapped_column(Text, nullable=False)
    supplier_name: Mapped[str] = mapped_column(Text, nullable=False)
    supplier_type: Mapped[Optional[str]] = mapped_column(Text)
    area: Mapped[Optional[str]] = mapped_column(Text)
    contact_person: Mapped[Optional[str]] = mapped_column(Text)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    email: Mapped[Optional[str]] = mapped_column(Text)
    commission_percent: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2))
    rating: Mapped[Optional[Decimal]] = mapped_column(Numeric(3, 2))
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class MasterCrmLead(Base):
    __tablename__ = "master_crm_leads"
    __table_args__ = (
        UniqueConstraint("agency_id", "lead_id", name="uq_master_crm_leads_agency_lead_id"),
        Index("idx_master_crm_leads_status", "agency_id", "lead_status"),
        Index("idx_master_crm_leads_search", "customer_name", "destination", "phone", "email"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    lead_id: Mapped[str] = mapped_column(Text, nullable=False)
    customer_name: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    email: Mapped[Optional[str]] = mapped_column(Text)
    destination: Mapped[Optional[str]] = mapped_column(Text)
    travel_date: Mapped[Optional[date]] = mapped_column(Date)
    budget_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    traveler_count: Mapped[Optional[int]] = mapped_column()
    lead_source: Mapped[Optional[str]] = mapped_column(Text)
    lead_status: Mapped[str] = mapped_column(String(80), nullable=False, default="new")
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class MasterCustomerDocument(Base):
    __tablename__ = "master_customer_documents"
    __table_args__ = (
        UniqueConstraint("agency_id", "document_id", name="uq_master_customer_documents_agency_document_id"),
        Index("idx_master_customer_documents_customer", "agency_id", "customer_reference"),
        Index("idx_master_customer_documents_booking", "agency_id", "booking_reference"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    document_id: Mapped[str] = mapped_column(Text, nullable=False)
    customer_reference: Mapped[Optional[str]] = mapped_column(Text)
    booking_reference: Mapped[Optional[str]] = mapped_column(Text)
    document_type: Mapped[Optional[str]] = mapped_column(Text)
    document_name: Mapped[Optional[str]] = mapped_column(Text)
    passport_status: Mapped[Optional[str]] = mapped_column(Text)
    visa_status: Mapped[Optional[str]] = mapped_column(Text)
    ilp_status: Mapped[Optional[str]] = mapped_column(Text)
    file_url: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class MasterInvoice(Base):
    __tablename__ = "master_invoices"
    __table_args__ = (
        UniqueConstraint("agency_id", "invoice_id", name="uq_master_invoices_agency_invoice_id"),
        Index("idx_master_invoices_booking", "agency_id", "booking_reference"),
        Index("idx_master_invoices_status", "agency_id", "status"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    invoice_id: Mapped[str] = mapped_column(Text, nullable=False)
    booking_reference: Mapped[Optional[str]] = mapped_column(Text)
    customer_reference: Mapped[Optional[str]] = mapped_column(Text)
    subtotal_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    gst_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    total_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    paid_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    outstanding_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    profit_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(String(80), nullable=False, default="pending")
    issued_on: Mapped[Optional[date]] = mapped_column(Date)
    due_on: Mapped[Optional[date]] = mapped_column(Date)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class MasterOperation(Base):
    __tablename__ = "master_operations"
    __table_args__ = (
        UniqueConstraint("agency_id", "operation_id", name="uq_master_operations_agency_operation_id"),
        Index("idx_master_operations_date", "agency_id", "travel_date"),
        Index("idx_master_operations_status", "agency_id", "current_status"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    operation_id: Mapped[str] = mapped_column(Text, nullable=False)
    booking_reference: Mapped[Optional[str]] = mapped_column(Text)
    travel_date: Mapped[Optional[date]] = mapped_column(Date)
    destination: Mapped[Optional[str]] = mapped_column(Text)
    driver_name: Mapped[Optional[str]] = mapped_column(Text)
    vehicle_name: Mapped[Optional[str]] = mapped_column(Text)
    guide_name: Mapped[Optional[str]] = mapped_column(Text)
    permit_status: Mapped[Optional[str]] = mapped_column(Text)
    current_status: Mapped[str] = mapped_column(String(80), nullable=False, default="pending")
    notes: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class AiKnowledgeRule(Base):
    __tablename__ = "ai_knowledge_rules"
    __table_args__ = (
        UniqueConstraint("agency_id", "rule_id", name="uq_ai_knowledge_rules_agency_rule_id"),
        Index("idx_ai_knowledge_rules_category", "agency_id", "category"),
        Index("idx_ai_knowledge_rules_search", "category", "trigger_text", "destination"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    rule_id: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(Text, nullable=False)
    trigger_text: Mapped[str] = mapped_column(Text, nullable=False)
    recommendation: Mapped[str] = mapped_column(Text, nullable=False)
    destination: Mapped[Optional[str]] = mapped_column(Text)
    priority: Mapped[int] = mapped_column(nullable=False, default=100)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class CostEngineConfig(Base):
    __tablename__ = "cost_engine_configs"
    __table_args__ = (
        UniqueConstraint("agency_id", "engine_id", name="uq_cost_engine_configs_agency_engine_id"),
        Index("idx_cost_engine_configs_component", "agency_id", "component"),
        Index("idx_cost_engine_configs_search", "component", "selection", "linked_master"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    engine_id: Mapped[str] = mapped_column(Text, nullable=False)
    component: Mapped[str] = mapped_column(Text, nullable=False)
    selection: Mapped[str] = mapped_column(Text, nullable=False)
    linked_master: Mapped[Optional[str]] = mapped_column(Text)
    quantity_rule: Mapped[Optional[str]] = mapped_column(Text)
    base_cost_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    auto_formula: Mapped[Optional[str]] = mapped_column(Text)
    gst_percent: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2))
    markup_percent: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2))
    discount_percent: Mapped[Optional[Decimal]] = mapped_column(Numeric(6, 2))
    final_cost_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    notes: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class ItineraryTemplate(Base):
    __tablename__ = "itinerary_templates"
    __table_args__ = (
        UniqueConstraint("agency_id", "template_id", "day_number", name="uq_itinerary_templates_agency_template_day"),
        Index("idx_itinerary_templates_package", "agency_id", "package_name"),
        Index("idx_itinerary_templates_search", "package_name", "from_place", "to_place", "night_stay"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    template_id: Mapped[str] = mapped_column(Text, nullable=False)
    package_name: Mapped[str] = mapped_column(Text, nullable=False)
    day_number: Mapped[int] = mapped_column(nullable=False)
    from_place: Mapped[Optional[str]] = mapped_column(Text)
    to_place: Mapped[Optional[str]] = mapped_column(Text)
    night_stay: Mapped[Optional[str]] = mapped_column(Text)
    suggested_hotel: Mapped[Optional[str]] = mapped_column(Text)
    vehicle: Mapped[Optional[str]] = mapped_column(Text)
    breakfast: Mapped[Optional[str]] = mapped_column(Text)
    lunch: Mapped[Optional[str]] = mapped_column(Text)
    dinner: Mapped[Optional[str]] = mapped_column(Text)
    guide: Mapped[Optional[str]] = mapped_column(Text)
    activities: Mapped[Optional[str]] = mapped_column(Text)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class Attraction(Base):
    __tablename__ = "attractions"
    __table_args__ = (
        UniqueConstraint("agency_id", "attraction_id", name="uq_attractions_agency_attraction_id"),
        Index("idx_attractions_destination", "agency_id", "destination"),
        Index("idx_attractions_search", "attraction_name", "category", "destination", "area"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    attraction_id: Mapped[str] = mapped_column(Text, nullable=False)
    attraction_name: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[Optional[str]] = mapped_column(Text)
    destination: Mapped[Optional[str]] = mapped_column(Text)
    area: Mapped[Optional[str]] = mapped_column(Text)
    altitude_m: Mapped[Optional[int]] = mapped_column()
    permit_required: Mapped[bool] = mapped_column(nullable=False, default=False)
    entry_fee_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    opening_hours: Mapped[Optional[str]] = mapped_column(Text)
    best_season: Mapped[Optional[str]] = mapped_column(Text)
    recommended_duration: Mapped[Optional[str]] = mapped_column(Text)
    nearby_hotels: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class MasterBooking(Base):
    __tablename__ = "master_bookings"
    __table_args__ = (
        UniqueConstraint("agency_id", "booking_id", name="uq_master_bookings_agency_booking_id"),
        Index("idx_master_bookings_date", "agency_id", "booking_date"),
        Index("idx_master_bookings_search", "customer_name", "destination", "whatsapp", "email"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    booking_id: Mapped[str] = mapped_column(Text, nullable=False)
    booking_date: Mapped[Optional[date]] = mapped_column(Date)
    travel_agency: Mapped[Optional[str]] = mapped_column(Text)
    sales_executive: Mapped[Optional[str]] = mapped_column(Text)
    customer_name: Mapped[str] = mapped_column(Text, nullable=False)
    whatsapp: Mapped[Optional[str]] = mapped_column(Text)
    email: Mapped[Optional[str]] = mapped_column(Text)
    nationality: Mapped[Optional[str]] = mapped_column(Text)
    destination: Mapped[Optional[str]] = mapped_column(Text)
    adults: Mapped[int] = mapped_column(nullable=False, default=0)
    children: Mapped[int] = mapped_column(nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(80), nullable=False, default="draft")
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class MasterQuotation(Base):
    __tablename__ = "master_quotations"
    __table_args__ = (
        UniqueConstraint("agency_id", "quotation_id", name="uq_master_quotations_agency_quotation_id"),
        Index("idx_master_quotations_booking", "agency_id", "booking_reference"),
        Index("idx_master_quotations_search", "quotation_id", "booking_reference", "customer_name"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    agency_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False)
    quotation_id: Mapped[str] = mapped_column(Text, nullable=False)
    booking_reference: Mapped[Optional[str]] = mapped_column(Text)
    customer_name: Mapped[Optional[str]] = mapped_column(Text)
    total_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(String(80), nullable=False, default="draft")
    fields: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    import_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
