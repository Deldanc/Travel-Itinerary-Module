from __future__ import annotations

from math import ceil
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.tenancy import DEVELOPMENT_AGENCY_ID, ensure_development_agency
from app.db.session import get_db
from app.models.lead import Agency, Itinerary, Lead, LeadSource
from app.models.lead import LeadStage as ModelLeadStage
from app.schemas.crm import (
    LeadCreate,
    LeadListResponse,
    LeadRead,
    LeadSourceCreate,
    LeadSourceRead,
    LeadSourceSummary,
    LeadStage,
    LeadStatusUpdate,
    LeadUpdate,
    PackageSuggestionRead,
)

router = APIRouter()


def ensure_default_sources(db: Session) -> None:
    ensure_development_agency(db)
    defaults = [
        ("Direct Call", "direct"),
        ("Website / Referral", "website"),
        ("Instagram Ads", "ads"),
        ("B2B Agent", "agent"),
        ("Online Marketplace", "marketplace"),
        ("Walk-in", "offline"),
    ]
    existing_names = set(
        db.scalars(select(LeadSource.name).where(LeadSource.agency_id == DEVELOPMENT_AGENCY_ID)).all()
    )
    missing = [
        LeadSource(agency_id=DEVELOPMENT_AGENCY_ID, name=name, channel=channel)
        for name, channel in defaults
        if name not in existing_names
    ]
    if not missing:
        return
    db.add_all(missing)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()


def get_lead_or_404(db: Session, lead_id: UUID) -> Lead:
    lead = db.scalar(select(Lead).where(Lead.id == lead_id, Lead.agency_id == DEVELOPMENT_AGENCY_ID))
    if lead is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    return lead


@router.get("/lead-sources", response_model=list[LeadSourceRead])
def list_lead_sources(db: Session = Depends(get_db)) -> list[LeadSource]:
    ensure_default_sources(db)
    return list(db.scalars(select(LeadSource).where(LeadSource.agency_id == DEVELOPMENT_AGENCY_ID).order_by(LeadSource.name.asc())).all())


@router.post("/lead-sources", response_model=LeadSourceRead, status_code=status.HTTP_201_CREATED)
def create_lead_source(payload: LeadSourceCreate, db: Session = Depends(get_db)) -> LeadSource:
    ensure_development_agency(db)
    source = LeadSource(agency_id=DEVELOPMENT_AGENCY_ID, name=payload.name.strip(), channel=payload.channel.strip())
    db.add(source)
    db.commit()
    db.refresh(source)
    return source


@router.get("/lead-sources/summary", response_model=list[LeadSourceSummary])
def lead_source_summary(db: Session = Depends(get_db)) -> list[LeadSourceSummary]:
    ensure_default_sources(db)
    rows = db.execute(
        select(
            LeadSource.id,
            LeadSource.name,
            LeadSource.channel,
            func.count(Lead.id).label("query_count"),
            func.count(Lead.id).filter(Lead.stage == ModelLeadStage.won).label("won_count"),
            func.max(Lead.created_at).label("latest_query_at"),
        )
        .outerjoin(Lead, (Lead.source_id == LeadSource.id) & (Lead.agency_id == DEVELOPMENT_AGENCY_ID))
        .where(LeadSource.agency_id == DEVELOPMENT_AGENCY_ID)
        .group_by(LeadSource.id, LeadSource.name, LeadSource.channel)
        .order_by(func.count(Lead.id).desc(), LeadSource.name.asc())
    ).all()
    summary = [
        LeadSourceSummary(
            source_id=row.id,
            name=row.name,
            channel=row.channel,
            query_count=row.query_count or 0,
            won_count=row.won_count or 0,
            latest_query_at=row.latest_query_at,
        )
        for row in rows
    ]

    unassigned = db.execute(
        select(
            func.count(Lead.id).label("query_count"),
            func.count(Lead.id).filter(Lead.stage == ModelLeadStage.won).label("won_count"),
            func.max(Lead.created_at).label("latest_query_at"),
        ).where(Lead.agency_id == DEVELOPMENT_AGENCY_ID, Lead.source_id.is_(None))
    ).one()
    if unassigned.query_count:
        summary.append(
            LeadSourceSummary(
                source_id=None,
                name="Unassigned",
                channel="unknown",
                query_count=unassigned.query_count or 0,
                won_count=unassigned.won_count or 0,
                latest_query_at=unassigned.latest_query_at,
            )
        )
    return summary


@router.get("/package-suggestions", response_model=list[PackageSuggestionRead])
def package_suggestions(
    db: Session = Depends(get_db),
    destination: Optional[str] = Query(default=None, min_length=1),
    days: Optional[int] = Query(default=None, ge=1, le=31),
    nights: Optional[int] = Query(default=None, ge=0, le=30),
    traveler_count: Optional[int] = Query(default=None, ge=1),
) -> list[PackageSuggestionRead]:
    query = (
        select(Itinerary)
        .options(selectinload(Itinerary.days))
        .where(Itinerary.agency_id == DEVELOPMENT_AGENCY_ID)
        .order_by(Itinerary.created_at.desc())
        .limit(40)
    )
    if destination:
        query = query.where(Itinerary.destination.ilike(f"%{destination.strip()}%"))
    itineraries = db.scalars(query).all()

    target_days = days or ((nights + 1) if nights is not None else None)
    suggestions: list[PackageSuggestionRead] = []
    for itinerary in itineraries:
        itinerary_days = len(itinerary.days)
        if target_days and abs(itinerary_days - target_days) > 1:
            continue
        reason_parts = []
        if destination:
            reason_parts.append(f"destination matches {destination.strip()}")
        if target_days:
            reason_parts.append(f"{itinerary_days} days close to requested {target_days} days")
        if traveler_count:
            reason_parts.append(f"built for {itinerary.traveler_count} traveler(s), editable for {traveler_count}")
        suggestions.append(
            PackageSuggestionRead(
                id=itinerary.id,
                title=itinerary.title,
                destination=itinerary.destination,
                days=itinerary_days,
                nights=max(itinerary_days - 1, 0),
                traveler_count=itinerary.traveler_count,
                status=itinerary.status,
                match_reason=", ".join(reason_parts) or "recent reusable itinerary package",
            )
        )
    return suggestions[:8]


@router.get("/leads", response_model=LeadListResponse)
def list_leads(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None, min_length=1),
    stage: Optional[LeadStage] = None,
    destination: Optional[str] = Query(default=None, min_length=1),
    assigned_to_user_id: Optional[UUID] = None,
    source_id: Optional[UUID] = None,
) -> LeadListResponse:
    query = select(Lead).where(Lead.agency_id == DEVELOPMENT_AGENCY_ID)
    count_query = select(func.count()).select_from(Lead).where(Lead.agency_id == DEVELOPMENT_AGENCY_ID)

    filters = []
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                Lead.full_name.ilike(pattern),
                Lead.email.ilike(pattern),
                Lead.phone.ilike(pattern),
                Lead.destination.ilike(pattern),
            )
        )
    if stage:
        filters.append(Lead.stage == ModelLeadStage(stage.value))
    if destination:
        filters.append(Lead.destination.ilike(f"%{destination.strip()}%"))
    if assigned_to_user_id:
        filters.append(Lead.assigned_to_user_id == assigned_to_user_id)
    if source_id:
        filters.append(Lead.source_id == source_id)

    for criterion in filters:
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    total = db.scalar(count_query) or 0
    items = db.scalars(
        query.order_by(Lead.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()

    return LeadListResponse(
        items=list(items),
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size) if total else 0,
    )


@router.post("/leads", response_model=LeadRead)
def create_lead(payload: LeadCreate, db: Session = Depends(get_db)) -> Lead:
    ensure_default_sources(db)
    lead = Lead(
        agency_id=DEVELOPMENT_AGENCY_ID,
        stage=ModelLeadStage.new,
        **payload.model_dump(),
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return lead


@router.get("/leads/{lead_id}", response_model=LeadRead)
def get_lead(lead_id: UUID, db: Session = Depends(get_db)) -> Lead:
    return get_lead_or_404(db, lead_id)


@router.patch("/leads/{lead_id}", response_model=LeadRead)
def update_lead(lead_id: UUID, payload: LeadUpdate, db: Session = Depends(get_db)) -> Lead:
    lead = get_lead_or_404(db, lead_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(lead, field, value)

    db.commit()
    db.refresh(lead)
    return lead


@router.patch("/leads/{lead_id}/status", response_model=LeadRead)
def update_lead_status(lead_id: UUID, payload: LeadStatusUpdate, db: Session = Depends(get_db)) -> Lead:
    lead = get_lead_or_404(db, lead_id)
    lead.stage = ModelLeadStage(payload.stage.value)
    db.commit()
    db.refresh(lead)
    return lead


@router.delete("/leads/{lead_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_lead(lead_id: UUID, db: Session = Depends(get_db)) -> Response:
    lead = get_lead_or_404(db, lead_id)
    db.delete(lead)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
