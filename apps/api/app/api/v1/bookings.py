from __future__ import annotations

from datetime import date
from math import ceil
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.crm import DEVELOPMENT_AGENCY_ID, ensure_development_agency
from app.db.session import get_db
from app.models.lead import Booking
from app.models.lead import BookingStatus as ModelBookingStatus
from app.models.lead import BookingType as ModelBookingType
from app.schemas.bookings import (
    BookingCreate,
    BookingListResponse,
    BookingRead,
    BookingStatus,
    BookingStatusUpdate,
    BookingSummary,
    BookingType,
    BookingUpdate,
)

router = APIRouter()


def get_booking_or_404(db: Session, booking_id: UUID) -> Booking:
    booking = db.scalar(select(Booking).where(Booking.id == booking_id, Booking.agency_id == DEVELOPMENT_AGENCY_ID))
    if booking is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
    return booking


@router.get("", response_model=BookingListResponse)
def list_bookings(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None, min_length=1),
    type: Optional[BookingType] = None,
    status_filter: Optional[BookingStatus] = Query(default=None, alias="status"),
    destination: Optional[str] = Query(default=None, min_length=1),
    travel_from: Optional[date] = None,
    travel_to: Optional[date] = None,
) -> BookingListResponse:
    query = select(Booking).where(Booking.agency_id == DEVELOPMENT_AGENCY_ID)
    count_query = select(func.count()).select_from(Booking).where(Booking.agency_id == DEVELOPMENT_AGENCY_ID)

    filters = []
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                Booking.guest_name.ilike(pattern),
                Booking.service_name.ilike(pattern),
                Booking.supplier_name.ilike(pattern),
                Booking.confirmation_number.ilike(pattern),
                Booking.destination.ilike(pattern),
            )
        )
    if type:
        filters.append(Booking.type == ModelBookingType(type.value))
    if status_filter:
        filters.append(Booking.status == ModelBookingStatus(status_filter.value))
    if destination:
        filters.append(Booking.destination.ilike(f"%{destination.strip()}%"))
    if travel_from:
        filters.append(Booking.travel_date >= travel_from)
    if travel_to:
        filters.append(Booking.travel_date <= travel_to)

    for criterion in filters:
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    total = db.scalar(count_query) or 0
    bookings = db.scalars(
        query.order_by(Booking.travel_date.asc().nullslast(), Booking.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return BookingListResponse(
        items=list(bookings),
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size) if total else 0,
    )


@router.get("/summary", response_model=BookingSummary)
def booking_summary(db: Session = Depends(get_db)) -> BookingSummary:
    counts = dict(
        db.execute(
            select(Booking.status, func.count()).where(Booking.agency_id == DEVELOPMENT_AGENCY_ID).group_by(Booking.status)
        ).all()
    )
    upcoming = db.scalar(
        select(func.count())
        .select_from(Booking)
        .where(
            Booking.agency_id == DEVELOPMENT_AGENCY_ID,
            Booking.travel_date >= date.today(),
            Booking.status.notin_([ModelBookingStatus.cancelled, ModelBookingStatus.completed]),
        )
    ) or 0
    total = sum(counts.values())
    return BookingSummary(
        total=total,
        pending=counts.get(ModelBookingStatus.pending, 0) + counts.get(ModelBookingStatus.requested, 0),
        confirmed=counts.get(ModelBookingStatus.confirmed, 0),
        voucher_sent=counts.get(ModelBookingStatus.voucher_sent, 0),
        cancelled=counts.get(ModelBookingStatus.cancelled, 0),
        completed=counts.get(ModelBookingStatus.completed, 0),
        upcoming=upcoming,
    )


@router.post("", response_model=BookingRead, status_code=status.HTTP_201_CREATED)
def create_booking(payload: BookingCreate, db: Session = Depends(get_db)) -> Booking:
    ensure_development_agency(db)
    values = payload.model_dump()
    booking = Booking(
        agency_id=DEVELOPMENT_AGENCY_ID,
        type=ModelBookingType(values.pop("type").value),
        status=ModelBookingStatus(values.pop("status").value),
        **values,
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking


@router.get("/{booking_id}", response_model=BookingRead)
def get_booking(booking_id: UUID, db: Session = Depends(get_db)) -> Booking:
    return get_booking_or_404(db, booking_id)


@router.patch("/{booking_id}", response_model=BookingRead)
def update_booking(booking_id: UUID, payload: BookingUpdate, db: Session = Depends(get_db)) -> Booking:
    booking = get_booking_or_404(db, booking_id)
    values = payload.model_dump(exclude_unset=True)
    if "type" in values and values["type"] is not None:
        booking.type = ModelBookingType(values.pop("type").value)
    if "status" in values and values["status"] is not None:
        booking.status = ModelBookingStatus(values.pop("status").value)
    for field, value in values.items():
        setattr(booking, field, value)
    db.commit()
    db.refresh(booking)
    return booking


@router.patch("/{booking_id}/status", response_model=BookingRead)
def update_booking_status(booking_id: UUID, payload: BookingStatusUpdate, db: Session = Depends(get_db)) -> Booking:
    booking = get_booking_or_404(db, booking_id)
    booking.status = ModelBookingStatus(payload.status.value)
    db.commit()
    db.refresh(booking)
    return booking


@router.delete("/{booking_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_booking(booking_id: UUID, db: Session = Depends(get_db)) -> Response:
    booking = get_booking_or_404(db, booking_id)
    db.delete(booking)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
