from __future__ import annotations

from math import ceil
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.auth import optional_current_user
from app.core.tenancy import DEVELOPMENT_AGENCY_ID, master_or_tenant_filter, tenant_filter, tenant_from_user
from app.db.session import get_db
from app.models.lead import Hotel, HotelAvailability, HotelImage, HotelRoomType, HotelSeasonalRate, User
from app.schemas.hotels import (
    HotelAvailabilityCreate,
    HotelAvailabilityRead,
    HotelAvailabilityUpdate,
    HotelCreate,
    HotelImageCreate,
    HotelImageRead,
    HotelImageUpdate,
    HotelListResponse,
    HotelProfileRead,
    HotelRead,
    HotelRoomTypeCreate,
    HotelRoomTypeRead,
    HotelRoomTypeUpdate,
    HotelSeasonalRateCreate,
    HotelSeasonalRateRead,
    HotelSeasonalRateUpdate,
    HotelUpdate,
)

router = APIRouter()


def get_hotel_or_404(db: Session, hotel_id: UUID, agency_id: UUID = DEVELOPMENT_AGENCY_ID, writable: bool = False) -> Hotel:
    visibility = tenant_filter(Hotel, agency_id) if writable else master_or_tenant_filter(Hotel, agency_id)
    hotel = db.scalar(
        select(Hotel)
        .options(
            selectinload(Hotel.images),
            selectinload(Hotel.room_types).selectinload(HotelRoomType.seasonal_rates),
            selectinload(Hotel.room_types).selectinload(HotelRoomType.availability),
        )
        .where(Hotel.id == hotel_id, visibility)
    )
    if hotel is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hotel not found")
    return hotel


def get_room_type_or_404(
    db: Session,
    hotel_id: UUID,
    room_type_id: UUID,
    agency_id: UUID = DEVELOPMENT_AGENCY_ID,
) -> HotelRoomType:
    room_type = db.scalar(
        select(HotelRoomType).where(
            HotelRoomType.id == room_type_id,
            HotelRoomType.hotel_id == hotel_id,
            HotelRoomType.agency_id == agency_id,
        )
    )
    if room_type is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room type not found")
    return room_type


def get_rate_or_404(
    db: Session,
    room_type_id: UUID,
    rate_id: UUID,
    agency_id: UUID = DEVELOPMENT_AGENCY_ID,
) -> HotelSeasonalRate:
    rate = db.scalar(
        select(HotelSeasonalRate).where(
            HotelSeasonalRate.id == rate_id,
            HotelSeasonalRate.room_type_id == room_type_id,
            HotelSeasonalRate.agency_id == agency_id,
        )
    )
    if rate is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Seasonal rate not found")
    return rate


def get_image_or_404(
    db: Session,
    hotel_id: UUID,
    image_id: UUID,
    agency_id: UUID = DEVELOPMENT_AGENCY_ID,
) -> HotelImage:
    image = db.scalar(
        select(HotelImage).where(
            HotelImage.id == image_id,
            HotelImage.hotel_id == hotel_id,
            HotelImage.agency_id == agency_id,
        )
    )
    if image is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hotel image not found")
    return image


def get_availability_or_404(
    db: Session,
    room_type_id: UUID,
    availability_id: UUID,
    agency_id: UUID = DEVELOPMENT_AGENCY_ID,
) -> HotelAvailability:
    availability = db.scalar(
        select(HotelAvailability).where(
            HotelAvailability.id == availability_id,
            HotelAvailability.room_type_id == room_type_id,
            HotelAvailability.agency_id == agency_id,
        )
    )
    if availability is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Availability record not found")
    return availability


@router.get("", response_model=HotelListResponse)
def list_hotels(
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None, min_length=1),
    destination: Optional[str] = Query(default=None, min_length=1),
    is_active: Optional[bool] = None,
) -> HotelListResponse:
    tenant = tenant_from_user(db, user)
    query = select(Hotel).where(master_or_tenant_filter(Hotel, tenant.agency_id))
    count_query = select(func.count()).select_from(Hotel).where(master_or_tenant_filter(Hotel, tenant.agency_id))

    filters = []
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(or_(Hotel.name.ilike(pattern), Hotel.destination.ilike(pattern), Hotel.address.ilike(pattern)))
    if destination:
        filters.append(Hotel.destination.ilike(f"%{destination.strip()}%"))
    if is_active is not None:
        filters.append(Hotel.is_active == is_active)

    for criterion in filters:
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    total = db.scalar(count_query) or 0
    hotels = db.scalars(query.order_by(Hotel.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return HotelListResponse(
        items=list(hotels),
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size) if total else 0,
    )


@router.post("", response_model=HotelRead, status_code=status.HTTP_201_CREATED)
def create_hotel(
    payload: HotelCreate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> Hotel:
    tenant = tenant_from_user(db, user)
    hotel = Hotel(agency_id=tenant.agency_id, **payload.model_dump())
    db.add(hotel)
    db.commit()
    db.refresh(hotel)
    return hotel


@router.get("/{hotel_id}", response_model=HotelProfileRead)
def get_hotel(
    hotel_id: UUID,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> Hotel:
    tenant = tenant_from_user(db, user)
    return get_hotel_or_404(db, hotel_id, tenant.agency_id)


@router.patch("/{hotel_id}", response_model=HotelRead)
def update_hotel(
    hotel_id: UUID,
    payload: HotelUpdate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> Hotel:
    tenant = tenant_from_user(db, user)
    hotel = get_hotel_or_404(db, hotel_id, tenant.agency_id, writable=True)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(hotel, field, value)

    db.commit()
    db.refresh(hotel)
    return hotel


@router.delete("/{hotel_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_hotel(
    hotel_id: UUID,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> Response:
    tenant = tenant_from_user(db, user)
    hotel = get_hotel_or_404(db, hotel_id, tenant.agency_id, writable=True)
    db.delete(hotel)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{hotel_id}/room-types", response_model=HotelRoomTypeRead, status_code=status.HTTP_201_CREATED)
def create_room_type(
    hotel_id: UUID,
    payload: HotelRoomTypeCreate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> HotelRoomType:
    tenant = tenant_from_user(db, user)
    get_hotel_or_404(db, hotel_id, tenant.agency_id, writable=True)
    room_type = HotelRoomType(agency_id=tenant.agency_id, hotel_id=hotel_id, **payload.model_dump())
    db.add(room_type)
    db.commit()
    db.refresh(room_type)
    return room_type


@router.patch("/{hotel_id}/room-types/{room_type_id}", response_model=HotelRoomTypeRead)
def update_room_type(
    hotel_id: UUID,
    room_type_id: UUID,
    payload: HotelRoomTypeUpdate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> HotelRoomType:
    tenant = tenant_from_user(db, user)
    room_type = get_room_type_or_404(db, hotel_id, room_type_id, tenant.agency_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(room_type, field, value)

    db.commit()
    db.refresh(room_type)
    return room_type


@router.delete("/{hotel_id}/room-types/{room_type_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_room_type(
    hotel_id: UUID,
    room_type_id: UUID,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> Response:
    tenant = tenant_from_user(db, user)
    room_type = get_room_type_or_404(db, hotel_id, room_type_id, tenant.agency_id)
    db.delete(room_type)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{hotel_id}/room-types/{room_type_id}/rates", response_model=HotelSeasonalRateRead, status_code=status.HTTP_201_CREATED)
def create_rate(
    hotel_id: UUID,
    room_type_id: UUID,
    payload: HotelSeasonalRateCreate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> HotelSeasonalRate:
    tenant = tenant_from_user(db, user)
    get_room_type_or_404(db, hotel_id, room_type_id, tenant.agency_id)
    rate = HotelSeasonalRate(agency_id=tenant.agency_id, room_type_id=room_type_id, **payload.model_dump())
    db.add(rate)
    db.commit()
    db.refresh(rate)
    return rate


@router.patch("/{hotel_id}/room-types/{room_type_id}/rates/{rate_id}", response_model=HotelSeasonalRateRead)
def update_rate(
    hotel_id: UUID,
    room_type_id: UUID,
    rate_id: UUID,
    payload: HotelSeasonalRateUpdate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> HotelSeasonalRate:
    tenant = tenant_from_user(db, user)
    get_room_type_or_404(db, hotel_id, room_type_id, tenant.agency_id)
    rate = get_rate_or_404(db, room_type_id, rate_id, tenant.agency_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(rate, field, value)

    db.commit()
    db.refresh(rate)
    return rate


@router.delete("/{hotel_id}/room-types/{room_type_id}/rates/{rate_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_rate(
    hotel_id: UUID,
    room_type_id: UUID,
    rate_id: UUID,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> Response:
    tenant = tenant_from_user(db, user)
    get_room_type_or_404(db, hotel_id, room_type_id, tenant.agency_id)
    rate = get_rate_or_404(db, room_type_id, rate_id, tenant.agency_id)
    db.delete(rate)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{hotel_id}/images", response_model=HotelImageRead, status_code=status.HTTP_201_CREATED)
def create_image(
    hotel_id: UUID,
    payload: HotelImageCreate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> HotelImage:
    tenant = tenant_from_user(db, user)
    get_hotel_or_404(db, hotel_id, tenant.agency_id, writable=True)
    image = HotelImage(agency_id=tenant.agency_id, hotel_id=hotel_id, **payload.model_dump())
    db.add(image)
    db.commit()
    db.refresh(image)
    return image


@router.delete("/{hotel_id}/images/{image_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_image(
    hotel_id: UUID,
    image_id: UUID,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> Response:
    tenant = tenant_from_user(db, user)
    image = get_image_or_404(db, hotel_id, image_id, tenant.agency_id)
    db.delete(image)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{hotel_id}/room-types/{room_type_id}/availability", response_model=HotelAvailabilityRead, status_code=status.HTTP_201_CREATED)
def create_availability(
    hotel_id: UUID,
    room_type_id: UUID,
    payload: HotelAvailabilityCreate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> HotelAvailability:
    tenant = tenant_from_user(db, user)
    get_room_type_or_404(db, hotel_id, room_type_id, tenant.agency_id)
    availability = HotelAvailability(agency_id=tenant.agency_id, room_type_id=room_type_id, **payload.model_dump())
    db.add(availability)
    db.commit()
    db.refresh(availability)
    return availability


@router.patch("/{hotel_id}/room-types/{room_type_id}/availability/{availability_id}", response_model=HotelAvailabilityRead)
def update_availability(
    hotel_id: UUID,
    room_type_id: UUID,
    availability_id: UUID,
    payload: HotelAvailabilityUpdate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> HotelAvailability:
    tenant = tenant_from_user(db, user)
    get_room_type_or_404(db, hotel_id, room_type_id, tenant.agency_id)
    availability = get_availability_or_404(db, room_type_id, availability_id, tenant.agency_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(availability, field, value)

    db.commit()
    db.refresh(availability)
    return availability


@router.delete("/{hotel_id}/room-types/{room_type_id}/availability/{availability_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_availability(
    hotel_id: UUID,
    room_type_id: UUID,
    availability_id: UUID,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> Response:
    tenant = tenant_from_user(db, user)
    get_room_type_or_404(db, hotel_id, room_type_id, tenant.agency_id)
    availability = get_availability_or_404(db, room_type_id, availability_id, tenant.agency_id)
    db.delete(availability)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
