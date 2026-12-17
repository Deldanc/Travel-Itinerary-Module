from __future__ import annotations

from dataclasses import dataclass
from typing import Optional
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.lead import Agency, User

DEVELOPMENT_AGENCY_ID = UUID("00000000-0000-0000-0000-000000000001")
MASTER_CATALOG_AGENCY_ID = UUID("00000000-0000-0000-0000-000000000002")


@dataclass(frozen=True)
class TenantContext:
    agency_id: UUID
    user_id: Optional[UUID] = None
    is_authenticated: bool = False


def ensure_development_agency(db: Session) -> None:
    agency = db.get(Agency, DEVELOPMENT_AGENCY_ID)
    if agency is None:
        db.add(Agency(id=DEVELOPMENT_AGENCY_ID, name="Demo Travel Co", slug="demo-travel-co"))
        db.commit()


def ensure_master_catalog_agency(db: Session) -> None:
    agency = db.get(Agency, MASTER_CATALOG_AGENCY_ID)
    if agency is None:
        db.add(
            Agency(
                id=MASTER_CATALOG_AGENCY_ID,
                name="VoyageOS Master Catalog",
                slug="voyageos-master-catalog",
                agency_type="master_catalog",
                country="India",
            )
        )
        db.commit()


def ensure_system_agencies(db: Session) -> None:
    ensure_development_agency(db)
    ensure_master_catalog_agency(db)


def tenant_from_user(db: Session, user: Optional[User]) -> TenantContext:
    if user is not None:
        return TenantContext(agency_id=user.agency_id, user_id=user.id, is_authenticated=True)
    ensure_development_agency(db)
    return TenantContext(agency_id=DEVELOPMENT_AGENCY_ID)


def master_or_tenant_filter(model, agency_id: UUID):
    return or_(model.agency_id == agency_id, model.agency_id == MASTER_CATALOG_AGENCY_ID)


def tenant_filter(model, agency_id: UUID):
    return model.agency_id == agency_id


def visible_catalog_agency_ids(agency_id: UUID) -> tuple[UUID, UUID]:
    return (MASTER_CATALOG_AGENCY_ID, agency_id)


def is_master_catalog_row(row) -> bool:
    return getattr(row, "agency_id", None) == MASTER_CATALOG_AGENCY_ID


def agency_exists(db: Session, agency_id: UUID) -> bool:
    return db.scalar(select(Agency.id).where(Agency.id == agency_id).limit(1)) is not None
