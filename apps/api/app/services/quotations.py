from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from secrets import token_urlsafe
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.lead import Itinerary, ItineraryDay, ItineraryItem, ItineraryItemType, Quotation, QuotationLineItem
from app.schemas.quotations import QuotationLineItemRead, QuotationPreviewRead, QuotationPricingInput

MONEY = Decimal("0.01")


@dataclass(frozen=True)
class PricingTotals:
    subtotal: Decimal
    markup_total: Decimal
    tax_total: Decimal
    grand_total: Decimal


def money(value: Decimal) -> Decimal:
    return value.quantize(MONEY, rounding=ROUND_HALF_UP)


def category_for_item(item: ItineraryItem) -> str:
    if item.type == ItineraryItemType.hotel:
        return "hotel"
    if item.type in {ItineraryItemType.transfer, ItineraryItemType.flight}:
        return "transport"
    if item.type in {ItineraryItemType.activity, ItineraryItemType.meal}:
        return "activity"
    return "other"


def markup_for_category(category: str, pricing: QuotationPricingInput) -> Decimal:
    if category == "hotel":
        return pricing.hotel_markup_percent
    if category == "transport":
        return pricing.transport_markup_percent
    if category == "activity":
        return pricing.activity_markup_percent
    return pricing.default_markup_percent


def next_quote_number(db: Session, agency_id) -> str:
    count = db.scalar(select(func.count()).select_from(Quotation).where(Quotation.agency_id == agency_id)) or 0
    return f"VOY-Q-{count + 1:05d}"


def build_line_items(itinerary: Itinerary, pricing: QuotationPricingInput) -> tuple[list[QuotationLineItemRead], PricingTotals]:
    line_items: list[QuotationLineItemRead] = []
    subtotal = Decimal("0")
    markup_total = Decimal("0")
    tax_total = Decimal("0")

    sorted_days = sorted(itinerary.days, key=lambda day: day.day_number)
    position = 0
    for day in sorted_days:
        for item in sorted(day.items, key=lambda row: row.position):
            base = money(item.cost_amount or Decimal("0"))
            if base == 0:
                continue

            category = category_for_item(item)
            markup_percent = markup_for_category(category, pricing)
            markup_amount = money(base * markup_percent / Decimal("100"))
            taxable = base + markup_amount
            tax_amount = money(taxable * pricing.gst_percent / Decimal("100"))
            line_total = money(taxable + tax_amount)

            line_items.append(
                QuotationLineItemRead(
                    itinerary_item_id=item.id,
                    category=category,
                    description=f"Day {day.day_number}: {item.title}",
                    quantity=Decimal("1"),
                    unit_price=base,
                    markup_percent=markup_percent,
                    markup_amount=markup_amount,
                    tax_rate=pricing.gst_percent,
                    tax_amount=tax_amount,
                    line_total=line_total,
                    position=position,
                )
            )
            position += 1
            subtotal += base
            markup_total += markup_amount
            tax_total += tax_amount

    grand_total = money(max(Decimal("0"), subtotal + markup_total + tax_total - pricing.discount_amount))
    return line_items, PricingTotals(money(subtotal), money(markup_total), money(tax_total), grand_total)


def preview_quotation(itinerary: Itinerary, pricing: QuotationPricingInput, quote_number: str = "PREVIEW") -> QuotationPreviewRead:
    line_items, totals = build_line_items(itinerary, pricing)
    return QuotationPreviewRead(
        itinerary_id=itinerary.id,
        quote_number=quote_number,
        currency=pricing.currency,
        subtotal=totals.subtotal,
        markup_total=totals.markup_total,
        tax_total=totals.tax_total,
        discount_amount=money(pricing.discount_amount),
        grand_total=totals.grand_total,
        line_items=line_items,
    )


def get_itinerary_for_quote(db: Session, itinerary_id: UUID) -> Itinerary | None:
    return db.scalar(
        select(Itinerary)
        .options(selectinload(Itinerary.days).selectinload(ItineraryDay.items))
        .where(Itinerary.id == itinerary_id)
    )


def apply_pricing_to_quotation(quotation: Quotation, itinerary: Itinerary, pricing: QuotationPricingInput) -> None:
    preview = preview_quotation(itinerary, pricing, quotation.quote_number)
    quotation.currency = pricing.currency
    quotation.hotel_markup_percent = pricing.hotel_markup_percent
    quotation.transport_markup_percent = pricing.transport_markup_percent
    quotation.activity_markup_percent = pricing.activity_markup_percent
    quotation.default_markup_percent = pricing.default_markup_percent
    quotation.gst_percent = pricing.gst_percent
    quotation.discount_amount = money(pricing.discount_amount)
    quotation.subtotal = preview.subtotal
    quotation.markup_total = preview.markup_total
    quotation.tax_total = preview.tax_total
    quotation.grand_total = preview.grand_total
    quotation.inclusions = pricing.inclusions
    quotation.exclusions = pricing.exclusions
    quotation.terms = pricing.terms
    quotation.line_items.clear()

    for row in preview.line_items:
        quotation.line_items.append(
            QuotationLineItem(
                agency_id=itinerary.agency_id,
                itinerary_item_id=row.itinerary_item_id,
                category=row.category,
                description=row.description,
                quantity=row.quantity,
                unit_price=row.unit_price,
                markup_percent=row.markup_percent,
                markup_amount=row.markup_amount,
                tax_rate=row.tax_rate,
                tax_amount=row.tax_amount,
                line_total=row.line_total,
                position=row.position,
            )
        )


def create_or_update_from_itinerary(db: Session, itinerary: Itinerary, pricing: QuotationPricingInput) -> Quotation:
    quotation = db.scalar(
        select(Quotation)
        .options(selectinload(Quotation.line_items))
        .where(Quotation.itinerary_id == itinerary.id, Quotation.agency_id == itinerary.agency_id)
        .order_by(Quotation.created_at.desc())
    )
    if quotation is None:
        quotation = Quotation(
            agency_id=itinerary.agency_id,
            itinerary_id=itinerary.id,
            lead_id=itinerary.lead_id,
            customer_id=itinerary.customer_id,
            quote_number=next_quote_number(db, itinerary.agency_id),
            status="draft",
        )
        db.add(quotation)

    apply_pricing_to_quotation(quotation, itinerary, pricing)
    db.commit()
    db.refresh(quotation)
    return quotation


def ensure_share_token(quotation: Quotation) -> str:
    if not quotation.share_token:
        quotation.share_token = token_urlsafe(24)
    return quotation.share_token


def quotation_to_pdf_bytes(quotation: Quotation) -> bytes:
    from io import BytesIO

    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    buffer = BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=A4, title=quotation.quote_number)
    styles = getSampleStyleSheet()
    rows = [["Description", "Category", "Base", "Markup", "GST", "Total"]]
    for item in quotation.line_items:
        rows.append(
            [
                item.description,
                item.category.title(),
                f"{quotation.currency} {item.unit_price}",
                f"{item.markup_percent}%",
                f"{item.tax_rate}%",
                f"{quotation.currency} {item.line_total}",
            ]
        )

    story = [
        Paragraph(f"Quotation {quotation.quote_number}", styles["Title"]),
        Paragraph(f"Generated {datetime.utcnow().strftime('%Y-%m-%d')}", styles["Normal"]),
        Spacer(1, 16),
        Table(rows, repeatRows=1, colWidths=[170, 70, 70, 60, 50, 70]),
        Spacer(1, 16),
        Paragraph(f"Subtotal: {quotation.currency} {quotation.subtotal}", styles["Normal"]),
        Paragraph(f"Markup: {quotation.currency} {quotation.markup_total}", styles["Normal"]),
        Paragraph(f"GST: {quotation.currency} {quotation.tax_total}", styles["Normal"]),
        Paragraph(f"Discount: {quotation.currency} {quotation.discount_amount}", styles["Normal"]),
        Paragraph(f"Grand Total: {quotation.currency} {quotation.grand_total}", styles["Heading2"]),
    ]
    if quotation.inclusions:
        story.extend([Spacer(1, 12), Paragraph("Inclusions", styles["Heading3"]), Paragraph(quotation.inclusions, styles["Normal"])])
    if quotation.exclusions:
        story.extend([Spacer(1, 12), Paragraph("Exclusions", styles["Heading3"]), Paragraph(quotation.exclusions, styles["Normal"])])
    if quotation.terms:
        story.extend([Spacer(1, 12), Paragraph("Terms", styles["Heading3"]), Paragraph(quotation.terms, styles["Normal"])])

    table = story[3]
    if isinstance(table, Table):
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

    document.build(story)
    return buffer.getvalue()
