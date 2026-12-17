from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.v1.auth import optional_current_user
from app.api.v1.itineraries import get_itinerary_or_404, itinerary_to_read
from app.db.session import get_db
from app.models.lead import User
from app.schemas.ai import (
    CopilotChatRequest,
    CopilotChatResponse,
    ItineraryGenerationRead,
    ItineraryGenerationRequest,
    LeadExtractionRequest,
    LeadExtractionResult,
    LeadParseCreateRead,
)
from app.services.ai_copilot import ask_copilot
from app.services.ai_leads import parse_and_create_lead, parse_lead_message
from app.services.ai_itineraries import generate_and_store_itinerary

router = APIRouter()


@router.post("/leads/extract", response_model=LeadExtractionResult)
def extract_lead(payload: LeadExtractionRequest) -> LeadExtractionResult:
    return parse_lead_message(payload)


@router.post("/leads/parse-and-create", response_model=LeadParseCreateRead)
def create_lead_from_message(payload: LeadExtractionRequest, db: Session = Depends(get_db)) -> LeadParseCreateRead:
    extracted, lead = parse_and_create_lead(db, payload)
    return LeadParseCreateRead(extracted=extracted, lead=lead)


@router.post("/chat", response_model=CopilotChatResponse)
def chat_with_copilot(payload: CopilotChatRequest, user: Optional[User] = Depends(optional_current_user)) -> CopilotChatResponse:
    answer, model = ask_copilot(payload.message, user)
    return CopilotChatResponse(answer=answer, model=model)


@router.post("/itineraries/generate", response_model=ItineraryGenerationRead)
def generate_itinerary(
    payload: ItineraryGenerationRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(optional_current_user),
) -> ItineraryGenerationRead:
    itinerary, model = generate_and_store_itinerary(db, payload, agency_id=user.agency_id if user else None)
    persisted = get_itinerary_or_404(db, itinerary.id, agency_id=itinerary.agency_id)
    return ItineraryGenerationRead(
        model=model,
        itinerary=itinerary_to_read(persisted),
    )
