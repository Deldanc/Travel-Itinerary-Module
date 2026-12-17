from __future__ import annotations

from math import ceil
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.auth import optional_current_user
from app.api.v1.crm import DEVELOPMENT_AGENCY_ID, ensure_development_agency
from app.db.session import get_db
from app.models.lead import Itinerary, ItineraryDay, ItineraryItem, User
from app.models.lead import ItineraryItemType as ModelItineraryItemType
from app.schemas.itineraries import (
    ItineraryCreate,
    ItineraryDayCreate,
    ItineraryDayRead,
    ItineraryDayUpdate,
    ItineraryItemCreate,
    ItineraryItemRead,
    ItineraryItemUpdate,
    ItineraryListResponse,
    ItineraryRead,
    ItineraryUpdate,
    MoveItemRequest,
    ReorderDaysRequest,
    ReorderItemsRequest,
)

router = APIRouter()


def request_agency_id(user: Optional[User]) -> UUID:
    return user.agency_id if user else DEVELOPMENT_AGENCY_ID


def item_to_read(item: ItineraryItem) -> ItineraryItemRead:
    return ItineraryItemRead(
        id=item.id,
        itinerary_day_id=item.itinerary_day_id,
        type=item.type.value,
        position=item.position,
        title=item.title,
        description=item.description,
        starts_at=item.starts_at,
        ends_at=item.ends_at,
        supplier_id=item.supplier_id,
        cost_amount=item.cost_amount,
        cost_currency=item.cost_currency,
        metadata=item.item_metadata,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def day_to_read(day: ItineraryDay) -> ItineraryDayRead:
    return ItineraryDayRead(
        id=day.id,
        itinerary_id=day.itinerary_id,
        day_number=day.day_number,
        title=day.title,
        date=day.date,
        items=[item_to_read(item) for item in sorted(day.items, key=lambda item: item.position)],
        created_at=day.created_at,
        updated_at=day.updated_at,
    )


def itinerary_to_read(itinerary: Itinerary) -> ItineraryRead:
    return ItineraryRead(
        id=itinerary.id,
        title=itinerary.title,
        destination=itinerary.destination,
        start_date=itinerary.start_date,
        end_date=itinerary.end_date,
        traveler_count=itinerary.traveler_count,
        status=itinerary.status,
        lead_id=itinerary.lead_id,
        customer_id=itinerary.customer_id,
        days=[day_to_read(day) for day in sorted(itinerary.days, key=lambda day: day.day_number)],
        created_at=itinerary.created_at,
        updated_at=itinerary.updated_at,
    )


def get_itinerary_or_404(db: Session, itinerary_id: UUID, agency_id: UUID = DEVELOPMENT_AGENCY_ID) -> Itinerary:
    itinerary = db.scalar(
        select(Itinerary)
        .options(selectinload(Itinerary.days).selectinload(ItineraryDay.items))
        .where(Itinerary.id == itinerary_id, Itinerary.agency_id == agency_id)
    )
    if itinerary is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary not found")
    return itinerary


def get_day_or_404(db: Session, itinerary_id: UUID, day_id: UUID, agency_id: UUID = DEVELOPMENT_AGENCY_ID) -> ItineraryDay:
    day = db.scalar(
        select(ItineraryDay)
        .options(selectinload(ItineraryDay.items))
        .where(
            ItineraryDay.id == day_id,
            ItineraryDay.itinerary_id == itinerary_id,
            ItineraryDay.agency_id == agency_id,
        )
    )
    if day is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary day not found")
    return day


def get_item_or_404(db: Session, itinerary_id: UUID, item_id: UUID, agency_id: UUID = DEVELOPMENT_AGENCY_ID) -> ItineraryItem:
    item = db.scalar(
        select(ItineraryItem)
        .join(ItineraryDay, ItineraryDay.id == ItineraryItem.itinerary_day_id)
        .where(
            ItineraryItem.id == item_id,
            ItineraryDay.itinerary_id == itinerary_id,
            ItineraryItem.agency_id == agency_id,
        )
    )
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary item not found")
    return item


@router.get("", response_model=ItineraryListResponse)
def list_itineraries(
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None, min_length=1),
    destination: Optional[str] = Query(default=None, min_length=1),
    status_filter: Optional[str] = Query(default=None, alias="status"),
) -> ItineraryListResponse:
    agency_id = request_agency_id(user)
    query = select(Itinerary).options(selectinload(Itinerary.days).selectinload(ItineraryDay.items)).where(Itinerary.agency_id == agency_id)
    count_query = select(func.count()).select_from(Itinerary).where(Itinerary.agency_id == agency_id)

    filters = []
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(or_(Itinerary.title.ilike(pattern), Itinerary.destination.ilike(pattern)))
    if destination:
        filters.append(Itinerary.destination.ilike(f"%{destination.strip()}%"))
    if status_filter:
        filters.append(Itinerary.status == status_filter)

    for criterion in filters:
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    total = db.scalar(count_query) or 0
    itineraries = db.scalars(query.order_by(Itinerary.updated_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return ItineraryListResponse(
        items=[itinerary_to_read(itinerary) for itinerary in itineraries],
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size) if total else 0,
    )


@router.post("", response_model=ItineraryRead, status_code=status.HTTP_201_CREATED)
def create_itinerary(payload: ItineraryCreate, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryRead:
    agency_id = request_agency_id(user)
    if user is None:
        ensure_development_agency(db)
    itinerary = Itinerary(agency_id=agency_id, **payload.model_dump())
    db.add(itinerary)
    db.commit()
    db.refresh(itinerary)
    return itinerary_to_read(get_itinerary_or_404(db, itinerary.id, agency_id))


@router.get("/{itinerary_id}", response_model=ItineraryRead)
def get_itinerary(itinerary_id: UUID, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryRead:
    return itinerary_to_read(get_itinerary_or_404(db, itinerary_id, request_agency_id(user)))


@router.patch("/{itinerary_id}", response_model=ItineraryRead)
def update_itinerary(itinerary_id: UUID, payload: ItineraryUpdate, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryRead:
    agency_id = request_agency_id(user)
    itinerary = get_itinerary_or_404(db, itinerary_id, agency_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(itinerary, field, value)

    db.commit()
    return itinerary_to_read(get_itinerary_or_404(db, itinerary_id, agency_id))


@router.delete("/{itinerary_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_itinerary(itinerary_id: UUID, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> Response:
    itinerary = get_itinerary_or_404(db, itinerary_id, request_agency_id(user))
    db.delete(itinerary)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{itinerary_id}/days", response_model=ItineraryDayRead, status_code=status.HTTP_201_CREATED)
def create_day(itinerary_id: UUID, payload: ItineraryDayCreate, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryDayRead:
    agency_id = request_agency_id(user)
    get_itinerary_or_404(db, itinerary_id, agency_id)
    next_day_number = (db.scalar(select(func.max(ItineraryDay.day_number)).where(ItineraryDay.itinerary_id == itinerary_id)) or 0) + 1
    day = ItineraryDay(
        agency_id=agency_id,
        itinerary_id=itinerary_id,
        day_number=next_day_number,
        **payload.model_dump(),
    )
    db.add(day)
    db.commit()
    db.refresh(day)
    return day_to_read(day)


@router.patch("/{itinerary_id}/days/{day_id}", response_model=ItineraryDayRead)
def update_day(itinerary_id: UUID, day_id: UUID, payload: ItineraryDayUpdate, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryDayRead:
    day = get_day_or_404(db, itinerary_id, day_id, request_agency_id(user))
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(day, field, value)

    db.commit()
    db.refresh(day)
    return day_to_read(day)


@router.delete("/{itinerary_id}/days/{day_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_day(itinerary_id: UUID, day_id: UUID, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> Response:
    day = get_day_or_404(db, itinerary_id, day_id, request_agency_id(user))
    db.delete(day)
    db.commit()
    renumber_days(db, itinerary_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{itinerary_id}/days/reorder", response_model=ItineraryRead)
def reorder_days(itinerary_id: UUID, payload: ReorderDaysRequest, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryRead:
    agency_id = request_agency_id(user)
    itinerary = get_itinerary_or_404(db, itinerary_id, agency_id)
    days_by_id = {day.id: day for day in itinerary.days}
    if set(payload.day_ids) != set(days_by_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="day_ids must include every itinerary day exactly once")

    for index, day_id in enumerate(payload.day_ids, start=1):
        days_by_id[day_id].day_number = 10000 + index

    db.flush()

    for index, day_id in enumerate(payload.day_ids, start=1):
        days_by_id[day_id].day_number = index

    db.commit()
    return itinerary_to_read(get_itinerary_or_404(db, itinerary_id, agency_id))


@router.post("/{itinerary_id}/days/{day_id}/items", response_model=ItineraryItemRead, status_code=status.HTTP_201_CREATED)
def create_item(
    itinerary_id: UUID,
    day_id: UUID,
    payload: ItineraryItemCreate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> ItineraryItemRead:
    agency_id = request_agency_id(user)
    get_day_or_404(db, itinerary_id, day_id, agency_id)
    next_position = (db.scalar(select(func.max(ItineraryItem.position)).where(ItineraryItem.itinerary_day_id == day_id)) or -1) + 1
    values = payload.model_dump()
    metadata = values.pop("metadata")
    item = ItineraryItem(
        agency_id=agency_id,
        itinerary_day_id=day_id,
        position=next_position,
        item_metadata=metadata,
        type=ModelItineraryItemType(values.pop("type").value),
        **values,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item_to_read(item)


@router.patch("/{itinerary_id}/items/{item_id}", response_model=ItineraryItemRead)
def update_item(itinerary_id: UUID, item_id: UUID, payload: ItineraryItemUpdate, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryItemRead:
    item = get_item_or_404(db, itinerary_id, item_id, request_agency_id(user))
    values = payload.model_dump(exclude_unset=True)
    if "metadata" in values:
        item.item_metadata = values.pop("metadata") or {}
    if "type" in values and values["type"] is not None:
        item.type = ModelItineraryItemType(values.pop("type").value)
    for field, value in values.items():
        setattr(item, field, value)

    db.commit()
    db.refresh(item)
    return item_to_read(item)


@router.delete("/{itinerary_id}/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(itinerary_id: UUID, item_id: UUID, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> Response:
    item = get_item_or_404(db, itinerary_id, item_id, request_agency_id(user))
    day_id = item.itinerary_day_id
    db.delete(item)
    db.commit()
    renumber_items(db, day_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{itinerary_id}/items/reorder", response_model=ItineraryRead)
def reorder_items(itinerary_id: UUID, payload: ReorderItemsRequest, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryRead:
    agency_id = request_agency_id(user)
    day = get_day_or_404(db, itinerary_id, payload.day_id, agency_id)
    items_by_id = {item.id: item for item in day.items}
    if set(payload.item_ids) != set(items_by_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="item_ids must include every item in the day exactly once")

    for index, item_id in enumerate(payload.item_ids):
        items_by_id[item_id].position = index

    db.commit()
    return itinerary_to_read(get_itinerary_or_404(db, itinerary_id, agency_id))


@router.post("/{itinerary_id}/items/{item_id}/move", response_model=ItineraryRead)
def move_item(itinerary_id: UUID, item_id: UUID, payload: MoveItemRequest, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryRead:
    agency_id = request_agency_id(user)
    item = get_item_or_404(db, itinerary_id, item_id, agency_id)
    source_day_id = item.itinerary_day_id
    target_day = get_day_or_404(db, itinerary_id, payload.target_day_id, agency_id)
    target_items = {day_item.id: day_item for day_item in target_day.items if day_item.id != item_id}

    if item_id not in payload.item_ids:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Moved item must be present in item_ids")
    if set(payload.item_ids) != set(target_items) | {item_id}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="item_ids must describe the complete target day order")

    item.itinerary_day_id = target_day.id
    for index, ordered_item_id in enumerate(payload.item_ids):
        if ordered_item_id == item_id:
            item.position = index
        else:
            target_items[ordered_item_id].position = index

    db.commit()
    renumber_items(db, source_day_id)
    return itinerary_to_read(get_itinerary_or_404(db, itinerary_id, agency_id))


def renumber_days(db: Session, itinerary_id: UUID) -> None:
    days = db.scalars(select(ItineraryDay).where(ItineraryDay.itinerary_id == itinerary_id).order_by(ItineraryDay.day_number)).all()
    for index, day in enumerate(days, start=1):
        day.day_number = 10000 + index
    db.flush()
    for index, day in enumerate(days, start=1):
        day.day_number = index
    db.commit()


def renumber_items(db: Session, day_id: UUID) -> None:
    items = db.scalars(select(ItineraryItem).where(ItineraryItem.itinerary_day_id == day_id).order_by(ItineraryItem.position)).all()
    for index, item in enumerate(items):
        item.position = index
    db.commit()
