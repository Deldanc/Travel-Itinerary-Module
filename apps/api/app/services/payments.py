from __future__ import annotations

from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.crm import DEVELOPMENT_AGENCY_ID
from app.core.config import get_settings
from app.models.lead import (
    CustomerLedgerEntry,
    CustomerLedgerEntryType,
    Invoice,
    InvoiceLineItem,
    InvoiceStatus,
    PaymentMethod,
    PaymentRecord,
    PaymentStatus,
    Quotation,
)
from app.schemas.payments import InvoiceCreate, InvoiceFromQuotationCreate, PaymentCreate, StripeCheckoutCreate

MONEY = Decimal("0.01")


def money(value: Decimal) -> Decimal:
    return value.quantize(MONEY, rounding=ROUND_HALF_UP)


def next_invoice_number(db: Session) -> str:
    count = db.scalar(select(func.count()).select_from(Invoice).where(Invoice.agency_id == DEVELOPMENT_AGENCY_ID)) or 0
    return f"VOY-I-{count + 1:05d}"


def get_invoice_for_update(db: Session, invoice_id: UUID) -> Invoice | None:
    return db.scalar(
        select(Invoice)
        .options(selectinload(Invoice.line_items), selectinload(Invoice.payments), selectinload(Invoice.ledger_entries))
        .where(Invoice.id == invoice_id, Invoice.agency_id == DEVELOPMENT_AGENCY_ID)
    )


def recalculate_invoice(invoice: Invoice) -> None:
    paid = sum((payment.amount for payment in invoice.payments if payment.status == PaymentStatus.succeeded), Decimal("0"))
    invoice.amount_paid = money(paid)
    invoice.balance_due = money(max(Decimal("0"), invoice.total_amount - invoice.amount_paid))
    if invoice.status != InvoiceStatus.void:
        if invoice.balance_due == 0 and invoice.total_amount > 0:
            invoice.status = InvoiceStatus.paid
        elif invoice.amount_paid > 0:
            invoice.status = InvoiceStatus.partially_paid
        elif invoice.status == InvoiceStatus.paid:
            invoice.status = InvoiceStatus.issued


def post_invoice_ledger(invoice: Invoice) -> None:
    if invoice.customer_id is None:
        return
    existing = next((entry for entry in invoice.ledger_entries if entry.entry_type == CustomerLedgerEntryType.invoice), None)
    if existing:
        existing.debit = invoice.total_amount
        existing.credit = Decimal("0")
        existing.currency = invoice.currency
        existing.memo = f"Invoice {invoice.invoice_number}"
        return
    invoice.ledger_entries.append(
        CustomerLedgerEntry(
            agency_id=DEVELOPMENT_AGENCY_ID,
            customer_id=invoice.customer_id,
            entry_type=CustomerLedgerEntryType.invoice,
            debit=invoice.total_amount,
            credit=Decimal("0"),
            currency=invoice.currency,
            memo=f"Invoice {invoice.invoice_number}",
            posted_at=invoice.issued_at or datetime.utcnow(),
        )
    )


def create_invoice(db: Session, payload: InvoiceCreate) -> Invoice:
    line_items = []
    subtotal = Decimal("0")
    tax_total = Decimal("0")
    for position, row in enumerate(payload.line_items):
        unit_price = money(row.unit_price)
        quantity = row.quantity
        tax_amount = money(row.tax_amount)
        line_total = money(row.line_total if row.line_total is not None else (quantity * unit_price) + tax_amount)
        line_items.append(
            InvoiceLineItem(
                agency_id=DEVELOPMENT_AGENCY_ID,
                description=row.description,
                quantity=quantity,
                unit_price=unit_price,
                tax_amount=tax_amount,
                line_total=line_total,
                position=row.position if row.position else position,
            )
        )
        subtotal += money(quantity * unit_price)
        tax_total += tax_amount

    invoice = Invoice(
        agency_id=DEVELOPMENT_AGENCY_ID,
        customer_id=payload.customer_id,
        quotation_id=payload.quotation_id,
        invoice_number=next_invoice_number(db),
        status=InvoiceStatus(payload.status.value),
        currency=payload.currency.upper(),
        subtotal=money(subtotal),
        tax_total=money(tax_total),
        discount_total=Decimal("0"),
        total_amount=money(subtotal + tax_total),
        amount_paid=Decimal("0"),
        balance_due=money(subtotal + tax_total),
        issued_at=datetime.utcnow() if payload.status.value != "draft" else None,
        due_at=payload.due_at,
        notes=payload.notes,
        line_items=line_items,
    )
    post_invoice_ledger(invoice)
    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return get_invoice_for_update(db, invoice.id) or invoice


def create_invoice_from_quotation(db: Session, quotation_id: UUID, payload: InvoiceFromQuotationCreate) -> Invoice:
    quotation = db.scalar(
        select(Quotation)
        .options(selectinload(Quotation.line_items))
        .where(Quotation.id == quotation_id, Quotation.agency_id == DEVELOPMENT_AGENCY_ID)
    )
    if quotation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quotation not found")

    invoice = Invoice(
        agency_id=DEVELOPMENT_AGENCY_ID,
        customer_id=quotation.customer_id,
        quotation_id=quotation.id,
        invoice_number=next_invoice_number(db),
        status=InvoiceStatus(payload.status.value),
        currency=quotation.currency,
        subtotal=quotation.subtotal + quotation.markup_total,
        tax_total=quotation.tax_total,
        discount_total=quotation.discount_amount,
        total_amount=quotation.grand_total,
        amount_paid=Decimal("0"),
        balance_due=quotation.grand_total,
        issued_at=datetime.utcnow() if payload.status.value != "draft" else None,
        due_at=payload.due_at,
        notes=payload.notes,
    )
    for row in quotation.line_items:
        invoice.line_items.append(
            InvoiceLineItem(
                agency_id=DEVELOPMENT_AGENCY_ID,
                description=row.description,
                quantity=row.quantity,
                unit_price=row.unit_price + row.markup_amount,
                tax_amount=row.tax_amount,
                line_total=row.line_total,
                position=row.position,
            )
        )
    post_invoice_ledger(invoice)
    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return get_invoice_for_update(db, invoice.id) or invoice


def record_payment(db: Session, invoice: Invoice, payload: PaymentCreate) -> PaymentRecord:
    amount = money(payload.amount)
    if payload.status.value == "succeeded" and amount > invoice.balance_due:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Payment exceeds outstanding balance")
    payment = PaymentRecord(
        agency_id=DEVELOPMENT_AGENCY_ID,
        invoice_id=invoice.id,
        customer_id=invoice.customer_id,
        amount=amount,
        currency=(payload.currency or invoice.currency).upper(),
        method=PaymentMethod(payload.method.value),
        status=PaymentStatus(payload.status.value),
        reference=payload.reference,
        received_at=payload.received_at or datetime.utcnow(),
    )
    invoice.payments.append(payment)
    if payment.status == PaymentStatus.succeeded and invoice.customer_id is not None:
        payment.ledger_entries.append(
            CustomerLedgerEntry(
                agency_id=DEVELOPMENT_AGENCY_ID,
                customer_id=invoice.customer_id,
                invoice_id=invoice.id,
                entry_type=CustomerLedgerEntryType.payment,
                debit=Decimal("0"),
                credit=payment.amount,
                currency=payment.currency,
                memo=payment.reference or f"Payment for {invoice.invoice_number}",
                posted_at=payment.received_at,
            )
        )
    recalculate_invoice(invoice)
    db.commit()
    db.refresh(payment)
    return payment


def create_stripe_checkout_session(db: Session, invoice: Invoice, payload: StripeCheckoutCreate) -> tuple[str, str]:
    settings = get_settings()
    if not settings.stripe_secret_key:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Stripe is not configured")
    if invoice.balance_due <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invoice has no outstanding balance")

    import stripe

    stripe.api_key = settings.stripe_secret_key
    amount_cents = int((money(invoice.balance_due) * Decimal("100")).to_integral_value(rounding=ROUND_HALF_UP))
    session = stripe.checkout.Session.create(
        mode="payment",
        success_url=payload.success_url or settings.stripe_success_url,
        cancel_url=payload.cancel_url or settings.stripe_cancel_url,
        line_items=[
            {
                "quantity": 1,
                "price_data": {
                    "currency": invoice.currency.lower(),
                    "unit_amount": amount_cents,
                    "product_data": {"name": f"Invoice {invoice.invoice_number}"},
                },
            }
        ],
        metadata={"invoice_id": str(invoice.id), "agency_id": str(invoice.agency_id)},
        payment_intent_data={"metadata": {"invoice_id": str(invoice.id), "agency_id": str(invoice.agency_id)}},
    )
    invoice.stripe_checkout_session_id = session.id
    invoice.stripe_checkout_url = session.url
    db.commit()
    return session.id, session.url


def record_stripe_payment(db: Session, session_data: dict[str, Any]) -> PaymentRecord | None:
    invoice_id = session_data.get("metadata", {}).get("invoice_id")
    if not invoice_id:
        return None
    invoice = get_invoice_for_update(db, UUID(invoice_id))
    if invoice is None:
        return None
    session_id = session_data.get("id")
    existing = db.scalar(
        select(PaymentRecord).where(
            PaymentRecord.agency_id == DEVELOPMENT_AGENCY_ID,
            PaymentRecord.stripe_checkout_session_id == session_id,
            PaymentRecord.status == PaymentStatus.succeeded,
        )
    )
    if existing is not None:
        return existing

    amount_total = Decimal(str(session_data.get("amount_total") or 0)) / Decimal("100")
    if amount_total <= 0:
        amount_total = invoice.balance_due
    payment = PaymentRecord(
        agency_id=DEVELOPMENT_AGENCY_ID,
        invoice_id=invoice.id,
        customer_id=invoice.customer_id,
        amount=money(amount_total),
        currency=(session_data.get("currency") or invoice.currency).upper(),
        method=PaymentMethod.stripe,
        status=PaymentStatus.succeeded,
        reference=session_id,
        stripe_checkout_session_id=session_id,
        stripe_payment_intent_id=session_data.get("payment_intent"),
        received_at=datetime.utcnow(),
    )
    invoice.payments.append(payment)
    invoice.stripe_checkout_session_id = session_id
    invoice.stripe_payment_intent_id = session_data.get("payment_intent")
    if invoice.customer_id is not None:
        payment.ledger_entries.append(
            CustomerLedgerEntry(
                agency_id=DEVELOPMENT_AGENCY_ID,
                customer_id=invoice.customer_id,
                invoice_id=invoice.id,
                entry_type=CustomerLedgerEntryType.payment,
                debit=Decimal("0"),
                credit=payment.amount,
                currency=payment.currency,
                memo=f"Stripe payment {session_id}",
                posted_at=payment.received_at,
            )
        )
    recalculate_invoice(invoice)
    db.commit()
    db.refresh(payment)
    return payment
