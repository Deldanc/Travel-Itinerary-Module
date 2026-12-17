from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.crm import DEVELOPMENT_AGENCY_ID
from app.db.session import get_db
from app.models.lead import Quotation
from app.schemas.quotations import QuotationPreviewRead, QuotationPricingInput, QuotationRead, QuotationUpdate, ShareLinkRead
from app.services.quotations import (
    create_or_update_from_itinerary,
    ensure_share_token,
    get_itinerary_for_quote,
    preview_quotation,
    quotation_to_pdf_bytes,
)

router = APIRouter()


def get_quotation_or_404(db: Session, quotation_id: UUID) -> Quotation:
    quotation = db.scalar(
        select(Quotation)
        .options(selectinload(Quotation.line_items))
        .where(Quotation.id == quotation_id, Quotation.agency_id == DEVELOPMENT_AGENCY_ID)
    )
    if quotation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quotation not found")
    return quotation


def get_quotation_by_token_or_404(db: Session, token: str) -> Quotation:
    quotation = db.scalar(select(Quotation).options(selectinload(Quotation.line_items)).where(Quotation.share_token == token))
    if quotation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared quotation not found")
    return quotation


@router.post("/itineraries/{itinerary_id}/preview", response_model=QuotationPreviewRead)
def preview_from_itinerary(itinerary_id: UUID, payload: QuotationPricingInput, db: Session = Depends(get_db)) -> QuotationPreviewRead:
    itinerary = get_itinerary_for_quote(db, itinerary_id)
    if itinerary is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary not found")
    return preview_quotation(itinerary, payload)


@router.post("/itineraries/{itinerary_id}", response_model=QuotationRead, status_code=status.HTTP_201_CREATED)
def create_from_itinerary(itinerary_id: UUID, payload: QuotationPricingInput, db: Session = Depends(get_db)) -> Quotation:
    itinerary = get_itinerary_for_quote(db, itinerary_id)
    if itinerary is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary not found")
    return create_or_update_from_itinerary(db, itinerary, payload)


@router.get("", response_model=list[QuotationRead])
def list_quotations(db: Session = Depends(get_db)) -> list[Quotation]:
    return list(
        db.scalars(
            select(Quotation)
            .options(selectinload(Quotation.line_items))
            .where(Quotation.agency_id == DEVELOPMENT_AGENCY_ID)
            .order_by(Quotation.created_at.desc())
        )
    )


@router.get("/{quotation_id}", response_model=QuotationRead)
def get_quotation(quotation_id: UUID, db: Session = Depends(get_db)) -> Quotation:
    return get_quotation_or_404(db, quotation_id)


@router.patch("/{quotation_id}", response_model=QuotationRead)
def update_quotation(quotation_id: UUID, payload: QuotationUpdate, db: Session = Depends(get_db)) -> Quotation:
    quotation = get_quotation_or_404(db, quotation_id)
    if payload.status is not None:
        quotation.status = payload.status

    if quotation.itinerary_id is not None:
        itinerary = get_itinerary_for_quote(db, quotation.itinerary_id)
        if itinerary is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary not found")
        pricing = QuotationPricingInput(
            currency=payload.currency or quotation.currency,
            hotel_markup_percent=payload.hotel_markup_percent if payload.hotel_markup_percent is not None else quotation.hotel_markup_percent,
            transport_markup_percent=payload.transport_markup_percent if payload.transport_markup_percent is not None else quotation.transport_markup_percent,
            activity_markup_percent=payload.activity_markup_percent if payload.activity_markup_percent is not None else quotation.activity_markup_percent,
            default_markup_percent=payload.default_markup_percent if payload.default_markup_percent is not None else quotation.default_markup_percent,
            gst_percent=payload.gst_percent if payload.gst_percent is not None else quotation.gst_percent,
            discount_amount=payload.discount_amount if payload.discount_amount is not None else quotation.discount_amount,
            inclusions=payload.inclusions if payload.inclusions is not None else quotation.inclusions,
            exclusions=payload.exclusions if payload.exclusions is not None else quotation.exclusions,
            terms=payload.terms if payload.terms is not None else quotation.terms,
        )
        quotation = create_or_update_from_itinerary(db, itinerary, pricing)
        if payload.status is not None:
            quotation.status = payload.status
            db.commit()
            db.refresh(quotation)
    return quotation


@router.post("/{quotation_id}/share", response_model=ShareLinkRead)
def create_share_link(quotation_id: UUID, request: Request, db: Session = Depends(get_db)) -> ShareLinkRead:
    quotation = get_quotation_or_404(db, quotation_id)
    token = ensure_share_token(quotation)
    db.commit()
    base_url = str(request.base_url).rstrip("/")
    return ShareLinkRead(share_token=token, share_url=f"{base_url}/api/v1/quotations/share/{token}")


@router.get("/share/{token}", response_model=QuotationRead)
def get_shared_quotation(token: str, db: Session = Depends(get_db)) -> Quotation:
    return get_quotation_by_token_or_404(db, token)


@router.get("/{quotation_id}/pdf")
def get_quotation_pdf(quotation_id: UUID, db: Session = Depends(get_db)) -> Response:
    quotation = get_quotation_or_404(db, quotation_id)
    pdf = quotation_to_pdf_bytes(quotation)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{quotation.quote_number}.pdf"'},
    )
