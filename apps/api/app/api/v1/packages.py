from __future__ import annotations

from math import ceil
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.auth import optional_current_user
from app.core.tenancy import is_master_catalog_row, master_or_tenant_filter, tenant_from_user
from app.db.session import get_db
from app.models.datasets import Package
from app.models.lead import User

router = APIRouter()


@router.get("")
def list_packages(
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None),
    days: Optional[int] = Query(default=None, ge=1),
    nights: Optional[int] = Query(default=None, ge=0),
    travel_style: Optional[str] = Query(default=None),
):
    tenant = tenant_from_user(db, user)
    query = select(Package).where(master_or_tenant_filter(Package, tenant.agency_id), Package.is_active.is_(True))
    count_query = select(func.count()).select_from(Package).where(master_or_tenant_filter(Package, tenant.agency_id), Package.is_active.is_(True))
    filters = []
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(or_(Package.name.ilike(pattern), Package.travel_style.ilike(pattern)))
    if days:
        filters.append(Package.days == days)
    if nights is not None:
        filters.append(Package.nights == nights)
    if travel_style:
        filters.append(Package.travel_style.ilike(f"%{travel_style.strip()}%"))
    for criterion in filters:
        query = query.where(criterion)
        count_query = count_query.where(criterion)
    total = db.scalar(count_query) or 0
    items = db.scalars(query.order_by(Package.days.asc(), Package.estimated_cost.asc()).offset((page - 1) * page_size).limit(page_size)).all()
    return {
        "items": [serialize_package(item) for item in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": ceil(total / page_size) if total else 0,
    }


def serialize_package(package: Package) -> dict:
    return {
        "id": str(package.id),
        "name": package.name,
        "destinations": package.destinations,
        "days": package.days,
        "nights": package.nights,
        "travel_style": package.travel_style,
        "estimated_cost": str(package.estimated_cost) if package.estimated_cost is not None else None,
        "currency": package.currency,
        "hotels": package.hotels,
        "vehicle": package.vehicle,
        "highlights": package.highlights,
        "inclusions": package.inclusions,
        "itinerary": package.itinerary,
        "valid_from": package.valid_from.isoformat() if package.valid_from else None,
        "valid_to": package.valid_to.isoformat() if package.valid_to else None,
        "scope": "master" if is_master_catalog_row(package) else "agency",
    }
