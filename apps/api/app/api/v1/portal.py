from __future__ import annotations

from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.crm import DEVELOPMENT_AGENCY_ID
from app.db.session import get_db
from app.models.lead import Customer, CustomerDocument, Invoice, Itinerary, ItineraryDay, ItineraryItem, PortalMessage, PortalMessageSender
from app.schemas.portal import (
    CustomerPortalRead,
    PortalCustomerRead,
    PortalDocumentRead,
    PortalItineraryDayRead,
    PortalItineraryItemRead,
    PortalItineraryRead,
    PortalMessageCreate,
    PortalMessageRead,
    PortalPaymentStatusRead,
    PortalInvoiceRead,
)

router = APIRouter()


def get_portal_itinerary_or_404(db: Session, booking_id: UUID) -> Itinerary:
    itinerary = db.scalar(
        select(Itinerary)
        .options(selectinload(Itinerary.days).selectinload(ItineraryDay.items))
        .where(Itinerary.id == booking_id, Itinerary.agency_id == DEVELOPMENT_AGENCY_ID)
    )
    if itinerary is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found")
    return itinerary


def voucher_url(booking_id: UUID, item_id: UUID | None = None) -> str:
    if item_id is None:
        return f"/api/v1/portal/trips/{booking_id}/vouchers"
    return f"/api/v1/portal/trips/{booking_id}/vouchers/{item_id}"


def itinerary_to_portal(itinerary: Itinerary) -> PortalItineraryRead:
    return PortalItineraryRead(
        id=itinerary.id,
        title=itinerary.title,
        destination=itinerary.destination,
        start_date=itinerary.start_date,
        end_date=itinerary.end_date,
        traveler_count=itinerary.traveler_count,
        status=itinerary.status,
        vouchers_download_url=voucher_url(itinerary.id),
        days=[
            PortalItineraryDayRead(
                id=day.id,
                day_number=day.day_number,
                title=day.title,
                date=day.date,
                items=[
                    PortalItineraryItemRead(
                        id=item.id,
                        type=item.type.value,
                        title=item.title,
                        description=item.description,
                        starts_at=item.starts_at,
                        ends_at=item.ends_at,
                        voucher_url=voucher_url(itinerary.id, item.id),
                    )
                    for item in sorted(day.items, key=lambda row: row.position)
                ],
            )
            for day in sorted(itinerary.days, key=lambda row: row.day_number)
        ],
    )


def payment_status_for(db: Session, itinerary: Itinerary) -> PortalPaymentStatusRead:
    invoices = db.scalars(
        select(Invoice)
        .where(Invoice.agency_id == DEVELOPMENT_AGENCY_ID, Invoice.quotation.has(itinerary_id=itinerary.id))
        .order_by(Invoice.created_at.desc())
    ).all()
    currency = invoices[0].currency if invoices else "USD"
    total = sum((invoice.total_amount for invoice in invoices), Decimal("0"))
    paid = sum((invoice.amount_paid for invoice in invoices), Decimal("0"))
    balance = sum((invoice.balance_due for invoice in invoices), Decimal("0"))
    if not invoices:
        payment_status = "not_invoiced"
    elif balance == 0:
        payment_status = "paid"
    elif paid > 0:
        payment_status = "partially_paid"
    else:
        payment_status = "pending"
    return PortalPaymentStatusRead(
        currency=currency,
        total_amount=total,
        amount_paid=paid,
        balance_due=balance,
        status=payment_status,
        invoices=[
            PortalInvoiceRead(
                id=invoice.id,
                invoice_number=invoice.invoice_number,
                status=invoice.status.value,
                currency=invoice.currency,
                total_amount=invoice.total_amount,
                amount_paid=invoice.amount_paid,
                balance_due=invoice.balance_due,
                due_at=invoice.due_at,
                stripe_checkout_url=invoice.stripe_checkout_url,
            )
            for invoice in invoices
        ],
    )


def documents_for(db: Session, itinerary: Itinerary) -> list[PortalDocumentRead]:
    if itinerary.customer_id is None:
        return []
    documents = db.scalars(
        select(CustomerDocument)
        .where(CustomerDocument.agency_id == DEVELOPMENT_AGENCY_ID, CustomerDocument.customer_id == itinerary.customer_id)
        .order_by(CustomerDocument.created_at.desc())
    ).all()
    return [
        PortalDocumentRead(
            id=document.id,
            document_type=document.document_type,
            file_name=document.file_name,
            expires_at=document.expires_at,
            download_url=f"/api/v1/portal/trips/{itinerary.id}/documents/{document.id}/download",
        )
        for document in documents
    ]


def messages_for(db: Session, itinerary: Itinerary) -> list[PortalMessage]:
    return list(
        db.scalars(
            select(PortalMessage)
            .where(PortalMessage.agency_id == DEVELOPMENT_AGENCY_ID, PortalMessage.itinerary_id == itinerary.id)
            .order_by(PortalMessage.created_at.asc())
        ).all()
    )


def portal_response(db: Session, itinerary: Itinerary) -> CustomerPortalRead:
    customer = db.get(Customer, itinerary.customer_id) if itinerary.customer_id else None
    return CustomerPortalRead(
        booking_id=itinerary.id,
        customer=PortalCustomerRead(id=customer.id, full_name=customer.full_name, email=customer.email, phone=customer.phone) if customer else None,
        itinerary=itinerary_to_portal(itinerary),
        payment_status=payment_status_for(db, itinerary),
        documents=documents_for(db, itinerary),
        messages=messages_for(db, itinerary),
    )


@router.get("/trips/{booking_id}", response_model=CustomerPortalRead)
def get_customer_portal(booking_id: UUID, db: Session = Depends(get_db)) -> CustomerPortalRead:
    return portal_response(db, get_portal_itinerary_or_404(db, booking_id))


@router.post("/trips/{booking_id}/messages", response_model=PortalMessageRead, status_code=status.HTTP_201_CREATED)
def create_portal_message(booking_id: UUID, payload: PortalMessageCreate, db: Session = Depends(get_db)) -> PortalMessage:
    itinerary = get_portal_itinerary_or_404(db, booking_id)
    sender_name = payload.sender_name or "Traveler"
    message = PortalMessage(
        agency_id=DEVELOPMENT_AGENCY_ID,
        itinerary_id=itinerary.id,
        customer_id=itinerary.customer_id,
        sender_type=PortalMessageSender.customer,
        sender_name=sender_name,
        body=payload.body.strip(),
    )
    db.add(message)
    db.commit()
    db.refresh(message)
    return message


@router.get("/trips/{booking_id}/documents/{document_id}/download")
def download_portal_document(booking_id: UUID, document_id: UUID, db: Session = Depends(get_db)) -> Response:
    itinerary = get_portal_itinerary_or_404(db, booking_id)
    if itinerary.customer_id is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    document = db.scalar(
        select(CustomerDocument).where(
            CustomerDocument.id == document_id,
            CustomerDocument.customer_id == itinerary.customer_id,
            CustomerDocument.agency_id == DEVELOPMENT_AGENCY_ID,
        )
    )
    if document is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    if document.storage_key.startswith("http://") or document.storage_key.startswith("https://"):
        return RedirectResponse(document.storage_key)
    return Response(
        content=f"Document storage key: {document.storage_key}\n",
        media_type="text/plain",
        headers={"Content-Disposition": f'attachment; filename="{document.file_name}"'},
    )


@router.get("/trips/{booking_id}/vouchers")
def download_all_vouchers(booking_id: UUID, db: Session = Depends(get_db)) -> Response:
    itinerary = get_portal_itinerary_or_404(db, booking_id)
    pdf = vouchers_pdf(itinerary)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="trip-{booking_id}-vouchers.pdf"'},
    )


@router.get("/trips/{booking_id}/vouchers/{item_id}")
def download_item_voucher(booking_id: UUID, item_id: UUID, db: Session = Depends(get_db)) -> Response:
    itinerary = get_portal_itinerary_or_404(db, booking_id)
    item = next((row for day in itinerary.days for row in day.items if row.id == item_id), None)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Voucher not found")
    pdf = vouchers_pdf(itinerary, item)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="voucher-{item_id}.pdf"'},
    )


def vouchers_pdf(itinerary: Itinerary, single_item: ItineraryItem | None = None) -> bytes:
    from io import BytesIO

    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    buffer = BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=A4, title=f"{itinerary.title} Vouchers")
    styles = getSampleStyleSheet()
    story = [
        Paragraph("Travel Vouchers", styles["Title"]),
        Paragraph(f"{itinerary.title} - {itinerary.destination}", styles["Heading2"]),
        Paragraph(f"Booking ID: {itinerary.id}", styles["Normal"]),
        Spacer(1, 16),
    ]
    rows = [["Day", "Date", "Service", "Time", "Details"]]
    for day in sorted(itinerary.days, key=lambda row: row.day_number):
        for item in sorted(day.items, key=lambda row: row.position):
            if single_item is not None and item.id != single_item.id:
                continue
            time_label = ""
            if item.starts_at:
                time_label = item.starts_at.strftime("%H:%M")
                if item.ends_at:
                    time_label = f"{time_label} - {item.ends_at.strftime('%H:%M')}"
            rows.append(
                [
                    f"Day {day.day_number}",
                    day.date.isoformat() if day.date else "",
                    f"{item.type.value.title()}: {item.title}",
                    time_label,
                    item.description or "",
                ]
            )
    table = Table(rows, repeatRows=1, colWidths=[55, 70, 145, 75, 170])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eff6ff")),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#cbd5e1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
            ]
        )
    )
    story.append(table)
    document.build(story)
    return buffer.getvalue()
