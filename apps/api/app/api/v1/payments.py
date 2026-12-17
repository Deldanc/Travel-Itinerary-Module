from __future__ import annotations

from decimal import Decimal
from math import ceil
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.crm import DEVELOPMENT_AGENCY_ID, ensure_development_agency
from app.core.config import get_settings
from app.db.session import get_db
from app.models.lead import CustomerLedgerEntry, Invoice, InvoiceStatus as ModelInvoiceStatus, SupplierLedgerEntry
from app.schemas.payments import (
    CustomerLedgerRead,
    InvoiceCreate,
    InvoiceFromQuotationCreate,
    InvoiceListResponse,
    InvoiceRead,
    InvoiceStatus,
    InvoiceUpdate,
    PaymentCreate,
    PaymentRecordRead,
    PaymentsSummaryRead,
    StripeCheckoutCreate,
    StripeCheckoutRead,
)
from app.schemas.suppliers import SupplierLedgerEntryRead
from app.services.payments import (
    create_invoice,
    create_invoice_from_quotation,
    create_stripe_checkout_session,
    get_invoice_for_update,
    record_payment,
    record_stripe_payment,
    recalculate_invoice,
)

router = APIRouter()


def get_invoice_or_404(db: Session, invoice_id: UUID) -> Invoice:
    invoice = get_invoice_for_update(db, invoice_id)
    if invoice is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")
    return invoice


@router.get("", response_model=InvoiceListResponse)
def list_invoices(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: Optional[InvoiceStatus] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None, min_length=1),
    customer_id: Optional[UUID] = None,
    outstanding_only: bool = False,
) -> InvoiceListResponse:
    query = (
        select(Invoice)
        .options(selectinload(Invoice.line_items), selectinload(Invoice.payments))
        .where(Invoice.agency_id == DEVELOPMENT_AGENCY_ID)
    )
    count_query = select(func.count()).select_from(Invoice).where(Invoice.agency_id == DEVELOPMENT_AGENCY_ID)
    filters = []
    if status_filter is not None:
        filters.append(Invoice.status == ModelInvoiceStatus(status_filter.value))
    if customer_id is not None:
        filters.append(Invoice.customer_id == customer_id)
    if search:
        filters.append(Invoice.invoice_number.ilike(f"%{search.strip()}%"))
    if outstanding_only:
        filters.append(Invoice.balance_due > 0)
        filters.append(Invoice.status != ModelInvoiceStatus.void)

    for criterion in filters:
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    total = db.scalar(count_query) or 0
    invoices = db.scalars(query.order_by(Invoice.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return InvoiceListResponse(
        items=list(invoices),
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size) if total else 0,
    )


@router.get("/summary", response_model=PaymentsSummaryRead)
def payments_summary(db: Session = Depends(get_db)) -> PaymentsSummaryRead:
    row = db.execute(
        select(
            func.count(Invoice.id),
            func.coalesce(func.sum(Invoice.balance_due), 0),
            func.coalesce(func.sum(Invoice.total_amount), 0),
            func.coalesce(func.sum(Invoice.amount_paid), 0),
        ).where(Invoice.agency_id == DEVELOPMENT_AGENCY_ID, Invoice.status != ModelInvoiceStatus.void)
    ).one()
    return PaymentsSummaryRead(
        invoice_count=row[0] or 0,
        outstanding_balance=row[1] or Decimal("0"),
        total_invoiced=row[2] or Decimal("0"),
        total_collected=row[3] or Decimal("0"),
    )


@router.post("", response_model=InvoiceRead, status_code=status.HTTP_201_CREATED)
def create_manual_invoice(payload: InvoiceCreate, db: Session = Depends(get_db)) -> Invoice:
    ensure_development_agency(db)
    return create_invoice(db, payload)


@router.post("/from-quotation/{quotation_id}", response_model=InvoiceRead, status_code=status.HTTP_201_CREATED)
def create_invoice_for_quotation(quotation_id: UUID, payload: InvoiceFromQuotationCreate, db: Session = Depends(get_db)) -> Invoice:
    ensure_development_agency(db)
    return create_invoice_from_quotation(db, quotation_id, payload)


@router.get("/customer-ledger/{customer_id}", response_model=CustomerLedgerRead)
def get_customer_ledger(customer_id: UUID, db: Session = Depends(get_db)) -> CustomerLedgerRead:
    entries = db.scalars(
        select(CustomerLedgerEntry)
        .where(CustomerLedgerEntry.agency_id == DEVELOPMENT_AGENCY_ID, CustomerLedgerEntry.customer_id == customer_id)
        .order_by(CustomerLedgerEntry.posted_at.desc())
    ).all()
    balance = sum((entry.debit - entry.credit for entry in entries), Decimal("0"))
    return CustomerLedgerRead(customer_id=customer_id, balance=balance, entries=list(entries))


@router.get("/supplier-ledger", response_model=list[SupplierLedgerEntryRead])
def get_supplier_ledger(
    db: Session = Depends(get_db),
    supplier_id: Optional[UUID] = None,
    limit: int = Query(default=100, ge=1, le=500),
) -> list[SupplierLedgerEntry]:
    query = select(SupplierLedgerEntry).where(SupplierLedgerEntry.agency_id == DEVELOPMENT_AGENCY_ID)
    if supplier_id is not None:
        query = query.where(SupplierLedgerEntry.supplier_id == supplier_id)
    return list(db.scalars(query.order_by(SupplierLedgerEntry.posted_at.desc()).limit(limit)).all())


@router.post("/stripe/webhook")
async def stripe_webhook(
    request: Request,
    stripe_signature: Optional[str] = Header(default=None, alias="Stripe-Signature"),
    db: Session = Depends(get_db),
) -> Response:
    payload = await request.body()
    settings = get_settings()
    if settings.stripe_webhook_secret:
        if not stripe_signature:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing Stripe signature")
        import stripe

        try:
            event = stripe.Webhook.construct_event(payload, stripe_signature, settings.stripe_webhook_secret)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Stripe payload") from exc
        except stripe.SignatureVerificationError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Stripe signature") from exc
    else:
        event = await request.json()

    if event.get("type") == "checkout.session.completed":
        record_stripe_payment(db, event.get("data", {}).get("object", {}))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{invoice_id}", response_model=InvoiceRead)
def get_invoice(invoice_id: UUID, db: Session = Depends(get_db)) -> Invoice:
    return get_invoice_or_404(db, invoice_id)


@router.patch("/{invoice_id}", response_model=InvoiceRead)
def update_invoice(invoice_id: UUID, payload: InvoiceUpdate, db: Session = Depends(get_db)) -> Invoice:
    invoice = get_invoice_or_404(db, invoice_id)
    values = payload.model_dump(exclude_unset=True)
    if "status" in values and values["status"] is not None:
        invoice.status = ModelInvoiceStatus(values.pop("status").value)
    for field, value in values.items():
        setattr(invoice, field, value)
    recalculate_invoice(invoice)
    db.commit()
    db.refresh(invoice)
    return get_invoice_or_404(db, invoice.id)


@router.post("/{invoice_id}/payments", response_model=PaymentRecordRead, status_code=status.HTTP_201_CREATED)
def create_payment(invoice_id: UUID, payload: PaymentCreate, db: Session = Depends(get_db)) -> PaymentRecordRead:
    invoice = get_invoice_or_404(db, invoice_id)
    payment = record_payment(db, invoice, payload)
    return PaymentRecordRead.model_validate(payment)


@router.post("/{invoice_id}/stripe-checkout", response_model=StripeCheckoutRead)
def create_checkout(invoice_id: UUID, payload: StripeCheckoutCreate, db: Session = Depends(get_db)) -> StripeCheckoutRead:
    invoice = get_invoice_or_404(db, invoice_id)
    session_id, checkout_url = create_stripe_checkout_session(db, invoice, payload)
    return StripeCheckoutRead(checkout_session_id=session_id, checkout_url=checkout_url)
