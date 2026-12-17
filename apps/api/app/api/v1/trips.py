from __future__ import annotations

from datetime import timedelta
from decimal import Decimal
from math import ceil
from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.auth import optional_current_user
from app.api.v1.itineraries import itinerary_to_read, request_agency_id
from app.core.tenancy import master_or_tenant_filter
from app.db.session import get_db
from app.models.datasets import Activity, Airport, Attraction, CostEngineConfig, Guide, HotelRoomRate, ItineraryTemplate, Package, Restaurant, Route, Vehicle
from app.models.lead import Booking, BookingStatus, BookingType, Customer, Hotel, Itinerary, ItineraryDay, ItineraryItem, ItineraryItemType, User
from app.schemas.bookings import BookingRead
from app.schemas.itineraries import ItineraryListResponse, ItineraryRead
from app.schemas.quotations import QuotationPricingInput
from app.schemas.trips import SuggestedItineraryListResponse, SuggestedItineraryRead, TripCatalogItemAdd, TripConfirmResponse, TripCreate, TripCustomerUpdate, TripQuotationResponse, TripWorkspaceRead
from app.services.quotations import create_or_update_from_itinerary, preview_quotation

router = APIRouter()

CATALOG_MODELS = {
    "hotels": Hotel,
    "hotel_room_rates": HotelRoomRate,
    "vehicles": Vehicle,
    "activities": Activity,
    "attractions": Attraction,
    "restaurants": Restaurant,
    "guides": Guide,
    "packages": Package,
    "routes": Route,
    "airports": Airport,
    "cost_engine_configs": CostEngineConfig,
}

TYPE_BY_DATASET = {
    "hotels": ItineraryItemType.hotel,
    "hotel_room_rates": ItineraryItemType.hotel,
    "vehicles": ItineraryItemType.transfer,
    "activities": ItineraryItemType.activity,
    "attractions": ItineraryItemType.activity,
    "restaurants": ItineraryItemType.meal,
    "guides": ItineraryItemType.activity,
    "packages": ItineraryItemType.note,
    "routes": ItineraryItemType.transfer,
    "airports": ItineraryItemType.transfer,
    "cost_engine_configs": ItineraryItemType.note,
}


@router.get("", response_model=ItineraryListResponse)
def list_trips(
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
) -> ItineraryListResponse:
    agency_id = request_agency_id(user)
    query = select(Itinerary).options(selectinload(Itinerary.days).selectinload(ItineraryDay.items)).where(Itinerary.agency_id == agency_id)
    count_query = select(func.count()).select_from(Itinerary).where(Itinerary.agency_id == agency_id)
    if search:
        pattern = f"%{search.strip()}%"
        criterion = or_(Itinerary.title.ilike(pattern), Itinerary.destination.ilike(pattern))
        query = query.where(criterion)
        count_query = count_query.where(criterion)
    if status_filter:
        query = query.where(Itinerary.status == status_filter)
        count_query = count_query.where(Itinerary.status == status_filter)
    total = db.scalar(count_query) or 0
    rows = db.scalars(query.order_by(Itinerary.updated_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return ItineraryListResponse(
        items=[itinerary_to_read(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size) if total else 0,
    )


@router.post("", response_model=ItineraryRead, status_code=status.HTTP_201_CREATED)
def create_trip(payload: TripCreate, db: Session = Depends(get_db), user: Optional[User] = Depends(optional_current_user)) -> ItineraryRead:
    agency_id = request_agency_id(user)
    trip = Itinerary(agency_id=agency_id, **payload.model_dump())
    db.add(trip)
    db.flush()
    if payload.start_date and payload.end_date and payload.end_date >= payload.start_date:
        days = (payload.end_date - payload.start_date).days + 1
        for index in range(days):
            db.add(
                ItineraryDay(
                    agency_id=agency_id,
                    itinerary_id=trip.id,
                    day_number=index + 1,
                    title=f"Day {index + 1}",
                    date=payload.start_date + timedelta(days=index),
                )
            )
    else:
        db.add(ItineraryDay(agency_id=agency_id, itinerary_id=trip.id, day_number=1, title="Day 1"))
    db.commit()
    return itinerary_to_read(get_trip_or_404(db, trip.id, agency_id))


@router.get("/{trip_id}/workspace", response_model=TripWorkspaceRead)
def get_workspace(
    trip_id: UUID,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> TripWorkspaceRead:
    agency_id = request_agency_id(user)
    trip = get_trip_or_404(db, trip_id, agency_id)
    return build_workspace_read(db, trip, agency_id)


@router.patch("/{trip_id}/customer", response_model=TripWorkspaceRead)
def update_trip_customer(
    trip_id: UUID,
    payload: TripCustomerUpdate,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> TripWorkspaceRead:
    agency_id = request_agency_id(user)
    trip = get_trip_or_404(db, trip_id, agency_id)
    customer = db.get(Customer, trip.customer_id) if trip.customer_id else None
    if customer is None:
        customer = Customer(agency_id=agency_id, full_name=payload.full_name)
        db.add(customer)
        db.flush()
        trip.customer_id = customer.id
    customer.full_name = payload.full_name
    customer.email = payload.email
    customer.phone = payload.phone
    customer.nationality = payload.nationality
    customer.passport_number = payload.passport_number
    db.commit()
    return build_workspace_read(db, get_trip_or_404(db, trip_id, agency_id), agency_id)


def build_workspace_read(db: Session, trip: Itinerary, agency_id: UUID) -> TripWorkspaceRead:
    pricing = default_pricing()
    preview = preview_quotation(trip, pricing)
    bookings = db.scalars(
        select(Booking).where(Booking.agency_id == agency_id, Booking.itinerary_id == trip.id).order_by(Booking.created_at.desc())
    ).all()
    customer = db.get(Customer, trip.customer_id) if trip.customer_id else None
    return TripWorkspaceRead(
        trip=itinerary_to_read(trip),
        customer=serialize_customer(customer),
        bookings=[BookingRead.model_validate(row) for row in bookings],
        quotation_preview=preview,
        totals={
            "supplier_cost": preview.subtotal,
            "markup": preview.markup_total,
            "tax": preview.tax_total,
            "selling_price": preview.grand_total,
        },
    )


@router.post("/{trip_id}/catalog-items", response_model=ItineraryRead, status_code=status.HTTP_201_CREATED)
def add_catalog_item(
    trip_id: UUID,
    payload: TripCatalogItemAdd,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> ItineraryRead:
    agency_id = request_agency_id(user)
    trip = get_trip_or_404(db, trip_id, agency_id)
    day = choose_day(db, trip, payload.day_id, agency_id)
    catalog = get_catalog_or_404(db, payload.dataset_type, payload.catalog_id, agency_id)
    item_type = ItineraryItemType(payload.service_type) if payload.service_type else TYPE_BY_DATASET[payload.dataset_type]
    title = catalog_title(catalog, payload.dataset_type)
    description = payload.notes or catalog_description(catalog, payload.dataset_type)
    next_position = db.scalar(select(func.max(ItineraryItem.position)).where(ItineraryItem.itinerary_day_id == day.id)) or -1
    selling_price = payload.selling_price
    if selling_price is None:
        selling_price = payload.supplier_cost + (payload.supplier_cost * payload.markup_percent / Decimal("100"))
    item = ItineraryItem(
        agency_id=agency_id,
        itinerary_day_id=day.id,
        type=item_type,
        position=next_position + 1,
        title=title,
        description=description,
        supplier_id=getattr(catalog, "supplier_id", None),
        cost_amount=payload.supplier_cost,
        cost_currency=payload.currency.upper(),
        item_metadata={
            "dataset_type": payload.dataset_type,
            "catalog_id": str(payload.catalog_id),
            "quantity": str(payload.quantity),
            "supplier_cost": str(payload.supplier_cost),
            "selling_price": str(selling_price),
            "markup_percent": str(payload.markup_percent),
            "tax_percent": str(payload.tax_percent),
            "supplier_name": payload.supplier_name or getattr(catalog, "supplier_name", None),
            "meal_plan": payload.meal_plan,
            "room_type": payload.room_type,
            "package_option_id": payload.package_option_id,
            "package_option_name": payload.package_option_name,
            "family_group_id": payload.family_group_id,
            "family_group_name": payload.family_group_name,
            "room_count": payload.room_count,
            "adult_count": payload.adult_count,
            "child_count": payload.child_count,
            "extra_bed_count": payload.extra_bed_count,
            "child_with_bed_count": payload.child_with_bed_count,
            "child_no_bed_count": payload.child_no_bed_count,
            "net_rate": str(payload.net_rate) if payload.net_rate is not None else str(payload.supplier_cost),
            "given_rate": str(payload.given_rate) if payload.given_rate is not None else str(selling_price),
            "notes": payload.notes,
        },
    )
    db.add(item)
    db.commit()
    return itinerary_to_read(get_trip_or_404(db, trip_id, agency_id))


@router.get("/{trip_id}/suggested-itineraries", response_model=SuggestedItineraryListResponse)
def suggested_itineraries(
    trip_id: UUID,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> SuggestedItineraryListResponse:
    agency_id = request_agency_id(user)
    trip = get_trip_or_404(db, trip_id, agency_id)
    templates = db.scalars(
        select(ItineraryTemplate)
        .where(master_or_tenant_filter(ItineraryTemplate, agency_id))
        .order_by(ItineraryTemplate.package_name.asc(), ItineraryTemplate.day_number.asc())
    ).all()
    grouped: dict[str, list[ItineraryTemplate]] = {}
    for row in templates:
        haystack = " ".join([row.package_name, row.night_stay or "", row.from_place or "", row.to_place or ""]).lower()
        if trip.destination and trip.destination.lower() not in haystack:
            continue
        grouped.setdefault(row.template_id, []).append(row)
    if not grouped:
        for row in templates:
            grouped.setdefault(row.template_id, []).append(row)
    suggestions: list[SuggestedItineraryRead] = []
    for template_id, rows in grouped.items():
        rows = sorted(rows, key=lambda row: row.day_number)
        costs = [Decimal(str(row.import_metadata.get("estimated_day_cost") or 0)) for row in rows if row.import_metadata.get("estimated_day_cost")]
        average_cost = sum(costs, Decimal("0")) if costs else Decimal("0")
        suggestions.append(
            SuggestedItineraryRead(
                template_id=template_id,
                package_name=rows[0].package_name,
                days=len(rows),
                night_stays=list(dict.fromkeys([row.night_stay for row in rows if row.night_stay])),
                average_cost=average_cost,
                template_rows=len(rows),
                usage_count=0,
                customer_rating=None,
            )
        )
    suggestions.sort(key=lambda row: (abs(row.days - max(len(trip.days), 1)), row.average_cost))
    return SuggestedItineraryListResponse(items=suggestions[:6])


@router.post("/{trip_id}/suggested-itineraries/{template_id}/use", response_model=ItineraryRead)
def use_suggested_itinerary(
    trip_id: UUID,
    template_id: str,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> ItineraryRead:
    agency_id = request_agency_id(user)
    trip = get_trip_or_404(db, trip_id, agency_id)
    rows = db.scalars(
        select(ItineraryTemplate)
        .where(ItineraryTemplate.template_id == template_id, master_or_tenant_filter(ItineraryTemplate, agency_id))
        .order_by(ItineraryTemplate.day_number.asc())
    ).all()
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Suggested itinerary template not found")

    existing_days = {day.day_number: day for day in trip.days}
    for row in rows:
        day = existing_days.get(row.day_number)
        if day is None:
            day = ItineraryDay(agency_id=agency_id, itinerary_id=trip.id, day_number=row.day_number, title=f"Day {row.day_number}")
            db.add(day)
            db.flush()
            existing_days[row.day_number] = day
        day.title = f"Day {row.day_number}: {row.from_place or ''} to {row.to_place or row.night_stay or ''}".strip()
        existing_count = db.scalar(select(func.count()).select_from(ItineraryItem).where(ItineraryItem.itinerary_day_id == day.id)) or 0
        if existing_count:
            continue
        estimated_cost = Decimal(str(row.import_metadata.get("estimated_day_cost") or 0))
        template_items = [
            (ItineraryItemType.transfer, f"{row.from_place or 'Start'} to {row.to_place or row.night_stay or 'destination'}", row.vehicle),
            (ItineraryItemType.hotel, f"Stay in {row.night_stay}" if row.night_stay else "Hotel stay", row.suggested_hotel),
            (ItineraryItemType.activity, row.activities or "Sightseeing", row.notes),
            (ItineraryItemType.meal, "Meals", ", ".join(label for label, value in [("Breakfast", row.breakfast), ("Lunch", row.lunch), ("Dinner", row.dinner)] if value and str(value).lower() != "no")),
        ]
        for position, (item_type, title, description) in enumerate(template_items):
            if not title or title.lower() in {"none", "no"}:
                continue
            db.add(
                ItineraryItem(
                    agency_id=agency_id,
                    itinerary_day_id=day.id,
                    type=item_type,
                    position=position,
                    title=title,
                    description=description,
                    cost_amount=estimated_cost if position == 0 else Decimal("0"),
                    cost_currency="INR",
                    item_metadata={
                        "template_id": template_id,
                        "package_name": row.package_name,
                        "editable": True,
                        "guide": row.guide,
                        "source": "itinerary_template",
                    },
                )
            )
    trip.title = trip.title or rows[0].package_name
    db.commit()
    return itinerary_to_read(get_trip_or_404(db, trip_id, agency_id))


@router.post("/{trip_id}/quotation", response_model=TripQuotationResponse)
def generate_trip_quotation(
    trip_id: UUID,
    pricing: QuotationPricingInput,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> TripQuotationResponse:
    agency_id = request_agency_id(user)
    trip = get_trip_or_404(db, trip_id, agency_id)
    quotation = create_or_update_from_itinerary(db, trip, pricing)
    return TripQuotationResponse(quotation=quotation)


@router.post("/{trip_id}/confirm", response_model=TripConfirmResponse)
def confirm_trip(
    trip_id: UUID,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> TripConfirmResponse:
    agency_id = request_agency_id(user)
    trip = get_trip_or_404(db, trip_id, agency_id)
    existing_item_ids = set(
        db.scalars(select(Booking.notes).where(Booking.agency_id == agency_id, Booking.itinerary_id == trip_id)).all()
    )
    created: list[Booking] = []
    for day in sorted(trip.days, key=lambda row: row.day_number):
        for item in sorted(day.items, key=lambda row: row.position):
            marker = f"itinerary_item:{item.id}"
            if marker in existing_item_ids or item.type == ItineraryItemType.note:
                continue
            booking = Booking(
                agency_id=agency_id,
                itinerary_id=trip.id,
                customer_id=trip.customer_id,
                supplier_id=item.supplier_id,
                type=booking_type_for_item(item.type),
                status=BookingStatus.requested,
                guest_name=trip.title,
                service_name=item.title,
                destination=trip.destination,
                supplier_name=str(item.item_metadata.get("supplier_name") or "") or None,
                travel_date=day.date,
                cost_amount=item.cost_amount,
                currency=item.cost_currency,
                notes=marker,
            )
            db.add(booking)
            created.append(booking)
    trip.status = "confirmed"
    db.commit()
    for booking in created:
        db.refresh(booking)
    return TripConfirmResponse(trip=itinerary_to_read(get_trip_or_404(db, trip_id, agency_id)), bookings=[BookingRead.model_validate(row) for row in created])


def get_trip_or_404(db: Session, trip_id: UUID, agency_id: UUID) -> Itinerary:
    trip = db.scalar(
        select(Itinerary)
        .options(selectinload(Itinerary.days).selectinload(ItineraryDay.items))
        .where(Itinerary.id == trip_id, Itinerary.agency_id == agency_id)
    )
    if trip is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found")
    return trip


def choose_day(db: Session, trip: Itinerary, day_id: Optional[UUID], agency_id: UUID) -> ItineraryDay:
    if day_id:
        day = db.scalar(select(ItineraryDay).where(ItineraryDay.id == day_id, ItineraryDay.itinerary_id == trip.id, ItineraryDay.agency_id == agency_id))
        if day is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip day not found")
        return day
    if trip.days:
        return sorted(trip.days, key=lambda row: row.day_number)[0]
    day = ItineraryDay(agency_id=agency_id, itinerary_id=trip.id, day_number=1, title="Day 1")
    db.add(day)
    db.flush()
    return day


def get_catalog_or_404(db: Session, dataset_type: str, catalog_id: UUID, agency_id: UUID):
    model = CATALOG_MODELS.get(dataset_type)
    if model is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unsupported catalog type")
    query = select(model).where(model.id == catalog_id)
    if hasattr(model, "agency_id"):
        query = query.where(master_or_tenant_filter(model, agency_id))
    row = db.scalar(query)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Catalog item not found")
    return row


def default_pricing() -> QuotationPricingInput:
    return QuotationPricingInput(
        currency="INR",
        hotel_markup_percent=Decimal("10"),
        transport_markup_percent=Decimal("8"),
        activity_markup_percent=Decimal("10"),
        default_markup_percent=Decimal("10"),
        gst_percent=Decimal("5"),
        discount_amount=Decimal("0"),
    )


def booking_type_for_item(item_type: ItineraryItemType) -> BookingType:
    if item_type == ItineraryItemType.hotel:
        return BookingType.hotel
    if item_type == ItineraryItemType.activity:
        return BookingType.activity
    if item_type in {ItineraryItemType.transfer, ItineraryItemType.flight}:
        return BookingType.transfer if item_type == ItineraryItemType.transfer else BookingType.flight
    return BookingType.other


def catalog_title(row: Any, dataset_type: str) -> str:
    if dataset_type == "hotel_room_rates":
        return f"{row.hotel_name} · {row.room_type} · {row.meal_plan}"
    if dataset_type == "attractions":
        return row.attraction_name
    if dataset_type == "cost_engine_configs":
        return f"{row.component}: {row.selection}"
    if dataset_type == "routes":
        return f"{row.start_city} to {row.end_city}"
    if dataset_type == "airports":
        return f"{row.name} airport transfer"
    return str(getattr(row, "name", dataset_type.title()))


def catalog_description(row: Any, dataset_type: str) -> Optional[str]:
    for key in ("description", "destination", "location", "area", "vehicle_type", "travel_style", "advisory", "season_name", "category"):
        value = getattr(row, key, None)
        if value:
            return str(value)
    return None


def serialize_customer(customer: Optional[Customer]) -> Optional[dict[str, Any]]:
    if customer is None:
        return None
    return {
        "id": str(customer.id),
        "name": customer.full_name,
        "email": customer.email,
        "phone": customer.phone,
        "nationality": customer.nationality,
        "passport_number": customer.passport_number,
        "gst_number": getattr(customer, "gst_number", None),
    }
