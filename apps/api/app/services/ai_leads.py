from __future__ import annotations

from datetime import date

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.api.v1.crm import DEVELOPMENT_AGENCY_ID, ensure_development_agency
from app.core.config import get_settings
from app.models.lead import Lead, LeadStage
from app.schemas.ai import LeadExtractionRequest, LeadExtractionResult


def parse_lead_message(payload: LeadExtractionRequest) -> LeadExtractionResult:
    settings = get_settings()
    if not settings.openai_api_key:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="OpenAI is not configured")

    from openai import OpenAI, OpenAIError

    client = OpenAI(api_key=settings.openai_api_key, timeout=min(settings.openai_timeout_seconds, 6), max_retries=0)
    try:
        response = client.responses.parse(
            model=settings.openai_model,
            input=[
                {
                    "role": "system",
                    "content": (
                        "Extract structured travel lead details from a customer inquiry. "
                        f"Today is {date.today().isoformat()}. Interpret Indian budget expressions such as "
                        "'1 lakh' as 100000 INR and '50k' as 50000. If a month is provided without a year, "
                        "choose the next reasonable future occurrence of that month. If only a month is known, "
                        "use the first and last day of that month. Never invent contact details or a customer "
                        "name. Use null for information not present. Confidence must reflect extraction certainty."
                    ),
                },
                {"role": "user", "content": payload.message},
            ],
            text_format=LeadExtractionResult,
        )
    except OpenAIError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="OpenAI lead parsing failed") from exc

    extracted = response.output_parsed
    if extracted is None:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="OpenAI returned no lead data")
    if extracted.traveler_count is not None and extracted.traveler_count <= 0:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="OpenAI returned an invalid traveler count")
    if extracted.travel_end_date and extracted.travel_start_date and extracted.travel_end_date < extracted.travel_start_date:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="OpenAI returned an invalid travel date range")
    extracted.budget_currency = extracted.budget_currency.upper()
    return extracted


def parse_and_create_lead(db: Session, payload: LeadExtractionRequest) -> tuple[LeadExtractionResult, Lead]:
    extracted = parse_lead_message(payload)
    ensure_development_agency(db)
    fallback_name = f"{extracted.destination} inquiry" if extracted.destination else "New travel inquiry"
    lead = Lead(
        agency_id=DEVELOPMENT_AGENCY_ID,
        stage=LeadStage.new,
        full_name=(extracted.full_name or fallback_name).strip(),
        destination=extracted.destination,
        travel_start_date=extracted.travel_start_date,
        travel_end_date=extracted.travel_end_date,
        budget_amount=extracted.budget_amount,
        budget_currency=extracted.budget_currency,
        traveler_count=extracted.traveler_count or 1,
        travel_style=extracted.travel_style,
        raw_message=payload.message.strip(),
        ai_confidence=extracted.confidence,
    )
    db.add(lead)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(lead)
    return extracted, lead
