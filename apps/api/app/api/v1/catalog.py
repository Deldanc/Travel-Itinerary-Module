from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from math import ceil
from pathlib import Path
import sys
from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.auth import optional_current_user
from app.core.tenancy import master_or_tenant_filter, tenant_from_user
from app.db.session import get_db
from app.models.datasets import (
    Activity,
    AiKnowledgeRule,
    Airport,
    Attraction,
    City,
    CostEngineConfig,
    Country,
    Destination,
    Driver,
    Guide,
    HotelRoomRate,
    ItineraryTemplate,
    Lake,
    MasterBooking,
    MasterCrmLead,
    MasterCustomerDocument,
    MasterInvoice,
    MasterOperation,
    MasterQuotation,
    MasterSupplier,
    Monastery,
    Package,
    Restaurant,
    Route,
    State,
    Vehicle,
)
from app.models.lead import Hotel, User

ROOT = Path(__file__).resolve().parents[5]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.imports.registry import DATASET_MODELS

router = APIRouter()

SEARCH_FIELDS = {
    "countries": (Country.name, Country.iso2, Country.iso3),
    "states": (State.name, State.code),
    "cities": (City.name,),
    "airports": (Airport.name, Airport.iata_code, Airport.icao_code, Airport.city, Airport.country),
    "destinations": (Destination.destination_name, Destination.region, Destination.destination_type),
    "monasteries": (Monastery.destination_name, Monastery.region),
    "lakes": (Lake.destination_name, Lake.region),
    "hotels": (Hotel.name, Hotel.destination, Hotel.address),
    "hotel_room_rates": (HotelRoomRate.hotel_name, HotelRoomRate.room_type, HotelRoomRate.meal_plan, HotelRoomRate.season_name),
    "vehicles": (Vehicle.name, Vehicle.vehicle_type, Vehicle.destination),
    "drivers": (Driver.driver_name, Driver.phone, Driver.vehicle_assigned, Driver.license_no),
    "restaurants": (Restaurant.name, Restaurant.area, Restaurant.cuisine),
    "guides": (Guide.name, Guide.phone),
    "activities": (Activity.name, Activity.location, Activity.supplier_name),
    "attractions": (Attraction.attraction_name, Attraction.category, Attraction.destination, Attraction.area),
    "packages": (Package.name, Package.travel_style),
    "itinerary_templates": (ItineraryTemplate.package_name, ItineraryTemplate.from_place, ItineraryTemplate.to_place, ItineraryTemplate.night_stay),
    "routes": (Route.name, Route.start_city, Route.end_city),
    "suppliers": (MasterSupplier.supplier_name, MasterSupplier.supplier_type, MasterSupplier.area, MasterSupplier.phone),
    "crm_leads": (MasterCrmLead.customer_name, MasterCrmLead.destination, MasterCrmLead.phone, MasterCrmLead.email),
    "customer_bookings": (MasterBooking.customer_name, MasterBooking.destination, MasterBooking.whatsapp, MasterBooking.email),
    "customer_documents": (MasterCustomerDocument.document_id, MasterCustomerDocument.customer_reference, MasterCustomerDocument.booking_reference),
    "customer_quotations": (MasterQuotation.quotation_id, MasterQuotation.booking_reference, MasterQuotation.customer_name),
    "invoices": (MasterInvoice.invoice_id, MasterInvoice.booking_reference, MasterInvoice.customer_reference, MasterInvoice.status),
    "operations": (MasterOperation.operation_id, MasterOperation.booking_reference, MasterOperation.destination, MasterOperation.current_status),
    "ai_knowledge_base": (AiKnowledgeRule.category, AiKnowledgeRule.trigger_text, AiKnowledgeRule.recommendation, AiKnowledgeRule.destination),
    "cost_engine_configs": (CostEngineConfig.component, CostEngineConfig.selection, CostEngineConfig.linked_master),
}

SORT_FIELDS = {
    "countries": {"name": Country.name, "created_at": Country.created_at},
    "states": {"name": State.name, "created_at": State.created_at},
    "cities": {"name": City.name, "created_at": City.created_at},
    "airports": {"name": Airport.name, "city": Airport.city, "created_at": Airport.created_at},
    "destinations": {"name": Destination.destination_name, "created_at": Destination.created_at},
    "monasteries": {"name": Monastery.destination_name, "created_at": Monastery.created_at},
    "lakes": {"name": Lake.destination_name, "created_at": Lake.created_at},
    "hotels": {"name": Hotel.name, "destination": Hotel.destination, "created_at": Hotel.created_at},
    "hotel_room_rates": {"name": HotelRoomRate.hotel_name, "b2b_rate_inr": HotelRoomRate.b2b_rate_inr, "created_at": HotelRoomRate.created_at},
    "vehicles": {"name": Vehicle.name, "vehicle_type": Vehicle.vehicle_type, "daily_rate": Vehicle.daily_rate, "created_at": Vehicle.created_at},
    "drivers": {"name": Driver.driver_name, "rating": Driver.rating, "created_at": Driver.created_at},
    "restaurants": {"name": Restaurant.name, "area": Restaurant.area, "price_per_person": Restaurant.price_per_person, "created_at": Restaurant.created_at},
    "guides": {"name": Guide.name, "daily_fee": Guide.daily_fee, "created_at": Guide.created_at},
    "activities": {"name": Activity.name, "location": Activity.location, "price": Activity.price, "created_at": Activity.created_at},
    "attractions": {"name": Attraction.attraction_name, "created_at": Attraction.created_at},
    "packages": {"name": Package.name, "days": Package.days, "estimated_cost": Package.estimated_cost, "created_at": Package.created_at},
    "itinerary_templates": {"name": ItineraryTemplate.package_name, "created_at": ItineraryTemplate.created_at},
    "routes": {"name": Route.name, "start_city": Route.start_city, "created_at": Route.created_at},
    "suppliers": {"name": MasterSupplier.supplier_name, "rating": MasterSupplier.rating, "created_at": MasterSupplier.created_at},
    "crm_leads": {"name": MasterCrmLead.customer_name, "created_at": MasterCrmLead.created_at},
    "customer_bookings": {"name": MasterBooking.customer_name, "created_at": MasterBooking.created_at},
    "customer_documents": {"name": MasterCustomerDocument.document_id, "created_at": MasterCustomerDocument.created_at},
    "customer_quotations": {"name": MasterQuotation.quotation_id, "total_inr": MasterQuotation.total_inr, "created_at": MasterQuotation.created_at},
    "invoices": {"name": MasterInvoice.invoice_id, "total_inr": MasterInvoice.total_inr, "created_at": MasterInvoice.created_at},
    "operations": {"name": MasterOperation.operation_id, "travel_date": MasterOperation.travel_date, "created_at": MasterOperation.created_at},
    "ai_knowledge_base": {"name": AiKnowledgeRule.category, "priority": AiKnowledgeRule.priority, "created_at": AiKnowledgeRule.created_at},
    "cost_engine_configs": {"name": CostEngineConfig.component, "final_cost_inr": CostEngineConfig.final_cost_inr, "created_at": CostEngineConfig.created_at},
}

FILTER_FIELDS = {
    "airports": {"city": Airport.city, "country": Airport.country},
    "destinations": {"destination": Destination.destination_name, "area": Destination.region, "is_active": Destination.is_active},
    "monasteries": {"destination": Monastery.destination_name, "area": Monastery.region, "is_active": Monastery.is_active},
    "lakes": {"destination": Lake.destination_name, "area": Lake.region, "is_active": Lake.is_active},
    "hotels": {"destination": Hotel.destination, "stars": Hotel.star_rating, "is_active": Hotel.is_active},
    "hotel_room_rates": {"destination": HotelRoomRate.hotel_name, "is_active": HotelRoomRate.is_active},
    "vehicles": {"destination": Vehicle.destination, "vehicle_type": Vehicle.vehicle_type, "is_active": Vehicle.is_active},
    "drivers": {"vehicle_type": Driver.vehicle_assigned, "is_active": Driver.is_active},
    "restaurants": {"area": Restaurant.area, "cuisine": Restaurant.cuisine, "is_active": Restaurant.is_active},
    "guides": {"availability_status": Guide.availability_status, "is_active": Guide.is_active},
    "activities": {"location": Activity.location, "is_active": Activity.is_active},
    "attractions": {"destination": Attraction.destination, "area": Attraction.area, "is_active": Attraction.is_active},
    "packages": {"days": Package.days, "nights": Package.nights, "travel_style": Package.travel_style, "is_active": Package.is_active},
    "itinerary_templates": {"destination": ItineraryTemplate.night_stay, "is_active": ItineraryTemplate.is_active},
    "routes": {"start_city": Route.start_city, "end_city": Route.end_city, "permit_required": Route.permit_required},
    "suppliers": {"area": MasterSupplier.area, "is_active": MasterSupplier.is_active},
    "crm_leads": {"destination": MasterCrmLead.destination},
    "customer_bookings": {"destination": MasterBooking.destination},
    "invoices": {"is_active": MasterInvoice.status},
    "operations": {"destination": MasterOperation.destination},
    "ai_knowledge_base": {"destination": AiKnowledgeRule.destination, "is_active": AiKnowledgeRule.is_active},
    "cost_engine_configs": {"is_active": CostEngineConfig.is_active},
}


@router.get("/{dataset_type}")
def search_catalog(
    dataset_type: str,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    destination: Optional[str] = Query(default=None),
    area: Optional[str] = Query(default=None),
    city: Optional[str] = Query(default=None),
    country: Optional[str] = Query(default=None),
    vehicle_type: Optional[str] = Query(default=None),
    travel_style: Optional[str] = Query(default=None),
    days: Optional[int] = Query(default=None, ge=1),
    nights: Optional[int] = Query(default=None, ge=0),
    is_active: Optional[bool] = Query(default=None),
) -> dict[str, Any]:
    model = DATASET_MODELS.get(dataset_type)
    if model is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unsupported catalog type")

    tenant = tenant_from_user(db, user)
    query = select(model)
    count_query = select(func.count()).select_from(model)
    if hasattr(model, "agency_id"):
        visibility = master_or_tenant_filter(model, tenant.agency_id)
        query = query.where(visibility)
        count_query = count_query.where(visibility)

    if search:
        pattern = f"%{search.strip()}%"
        criterion = or_(*[field.ilike(pattern) for field in SEARCH_FIELDS.get(dataset_type, ())])
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    if destination and dataset_type == "hotel_room_rates":
        pattern = f"%{destination.strip()}%"
        criterion = or_(
            HotelRoomRate.hotel_name.ilike(pattern),
            HotelRoomRate.import_metadata["destination"].as_string().ilike(pattern),
            HotelRoomRate.import_metadata["area"].as_string().ilike(pattern),
        )
        query = query.where(criterion)
        count_query = count_query.where(criterion)
        destination = None

    filter_values = {
        "destination": destination,
        "area": area,
        "city": city,
        "country": country,
        "vehicle_type": vehicle_type,
        "travel_style": travel_style,
        "days": days,
        "nights": nights,
        "is_active": is_active,
    }
    for name, value in filter_values.items():
        field = FILTER_FIELDS.get(dataset_type, {}).get(name)
        if field is None or value is None:
            continue
        criterion = field == value if isinstance(value, (bool, int)) else field.ilike(f"%{str(value).strip()}%")
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    sort_column = SORT_FIELDS.get(dataset_type, {}).get(sort_by)
    if sort_column is None:
        sort_column = SORT_FIELDS.get(dataset_type, {}).get("created_at")
    if sort_column is not None:
        query = query.order_by(asc(sort_column) if sort_dir == "asc" else desc(sort_column))

    total = db.scalar(count_query) or 0
    rows = db.scalars(query.offset((page - 1) * page_size).limit(page_size)).all()
    return {
        "dataset_type": dataset_type,
        "items": [serialize_row(row) for row in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": ceil(total / page_size) if total else 0,
    }


def serialize_row(row: Any) -> dict[str, Any]:
    data: dict[str, Any] = {}
    for attribute in row.__mapper__.column_attrs:
        key = attribute.key
        value = getattr(row, key)
        if key == "import_metadata":
            key = "metadata"
        data[key] = serialize_value(value)
    return data


def serialize_value(value: Any) -> Any:
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value
