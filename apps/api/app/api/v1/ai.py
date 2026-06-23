from uuid import uuid4

from fastapi import APIRouter

from app.schemas.ai import AIJobRead, AIJobStatus, ItineraryGenerationRequest, LeadExtractionRequest, LeadExtractionResult

router = APIRouter()


@router.post("/leads/extract", response_model=LeadExtractionResult)
def extract_lead(payload: LeadExtractionRequest) -> LeadExtractionResult:
    text = payload.message.lower()
    destination = None
    for candidate in ["bali", "dubai", "switzerland", "thailand", "singapore", "maldives"]:
        if candidate in text:
            destination = candidate.title()
            break

    return LeadExtractionResult(
        destination=destination,
        traveler_count=2 if "couple" in text else None,
        confidence=0.42 if destination else 0.15,
    )


@router.post("/itineraries/generate", response_model=AIJobRead)
def generate_itinerary(payload: ItineraryGenerationRequest) -> AIJobRead:
    return AIJobRead(
        id=uuid4(),
        status=AIJobStatus.queued,
        result={
            "message": "Itinerary generation job queued.",
            "destination": payload.destination,
            "travel_style": payload.travel_style,
        },
    )
