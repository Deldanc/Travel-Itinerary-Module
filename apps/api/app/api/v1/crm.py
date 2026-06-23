from uuid import UUID, uuid4

from fastapi import APIRouter

from app.schemas.crm import LeadCreate, LeadRead, LeadStage

router = APIRouter()


@router.get("/leads")
def list_leads() -> list[dict[str, str]]:
    return [
        {"id": "demo-lead-1", "full_name": "Aarav Mehta", "stage": "quotation_sent", "destination": "Bali"},
        {"id": "demo-lead-2", "full_name": "Sophia Rao", "stage": "follow_up", "destination": "Switzerland"},
    ]


@router.post("/leads", response_model=LeadRead)
def create_lead(payload: LeadCreate) -> LeadRead:
    return LeadRead(
        id=uuid4(),
        stage=LeadStage.new,
        created_at=__import__("datetime").datetime.now(__import__("datetime").UTC),
        **payload.model_dump(),
    )


@router.get("/leads/{lead_id}")
def get_lead(lead_id: UUID) -> dict[str, str]:
    return {"id": str(lead_id), "status": "stub", "message": "Wire this to SQLAlchemy repositories in Phase 1."}
