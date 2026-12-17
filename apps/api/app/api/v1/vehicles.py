from __future__ import annotations

from math import ceil
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.auth import optional_current_user
from app.core.tenancy import is_master_catalog_row, master_or_tenant_filter, tenant_from_user
from app.db.session import get_db
from app.models.datasets import Vehicle
from app.models.lead import User
from app.models.vehicle import VehicleCategory

router = APIRouter()


@router.get("")
def list_vehicles(
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None),
    vehicle_type: Optional[str] = Query(default=None),
    destination: Optional[str] = Query(default=None),
    min_capacity: Optional[int] = Query(default=None, ge=1),
    sort_by: str = Query(default="created_at", pattern="^(created_at|name|vehicle_type|capacity|daily_rate)$"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
):
    tenant = tenant_from_user(db, user)
    query = select(Vehicle).where(master_or_tenant_filter(Vehicle, tenant.agency_id))
    count_query = select(func.count()).select_from(Vehicle).where(master_or_tenant_filter(Vehicle, tenant.agency_id))
    filters = []
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(or_(Vehicle.name.ilike(pattern), Vehicle.vehicle_type.ilike(pattern), Vehicle.destination.ilike(pattern)))
    if vehicle_type:
        filters.append(Vehicle.vehicle_type.ilike(f"%{vehicle_type.strip()}%"))
    if destination:
        filters.append(Vehicle.destination.ilike(f"%{destination.strip()}%"))
    if min_capacity:
        filters.append(Vehicle.capacity >= min_capacity)

    for criterion in filters:
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    total = db.scalar(count_query) or 0
    sort_column = getattr(Vehicle, sort_by)
    query = query.order_by(asc(sort_column) if sort_dir == "asc" else desc(sort_column))
    items = db.scalars(query.offset((page - 1) * page_size).limit(page_size)).all()
    return {
        "items": [serialize_vehicle(item) for item in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": ceil(total / page_size) if total else 0,
    }


@router.get("/categories")
def get_categories(
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
):
    tenant = tenant_from_user(db, user)
    return db.scalars(
        select(VehicleCategory)
        .where(master_or_tenant_filter(VehicleCategory, tenant.agency_id))
        .order_by(VehicleCategory.name.asc())
    ).all()


def serialize_vehicle(vehicle: Vehicle) -> dict:
    return {
        "id": str(vehicle.id),
        "name": vehicle.name,
        "vehicle_type": vehicle.vehicle_type,
        "destination": vehicle.destination,
        "capacity": vehicle.capacity,
        "luggage_capacity": vehicle.luggage_capacity,
        "driver_cost": str(vehicle.driver_cost) if vehicle.driver_cost is not None else None,
        "daily_rate": str(vehicle.daily_rate) if vehicle.daily_rate is not None else None,
        "currency": vehicle.currency,
        "permit_notes": vehicle.permit_notes,
        "route_pricing": vehicle.route_pricing,
        "metadata": vehicle.import_metadata,
        "is_active": vehicle.is_active,
        "created_at": vehicle.created_at.isoformat(),
        "updated_at": vehicle.updated_at.isoformat(),
        "scope": "master" if is_master_catalog_row(vehicle) else "agency",
    }
