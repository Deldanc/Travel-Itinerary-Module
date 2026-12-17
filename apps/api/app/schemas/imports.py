from __future__ import annotations

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


class ImportSummaryRead(BaseModel):
    dataset_type: str
    source_name: str
    total_rows: int
    processed_rows: int
    inserted_rows: int
    updated_rows: int
    duplicate_rows: int
    error_rows: int
    errors: list[dict] = Field(default_factory=list)


class DatasetImportRead(BaseModel):
    id: UUID
    dataset_type: str
    source_name: str
    status: str
    total_rows: int
    processed_rows: int
    inserted_rows: int
    updated_rows: int
    duplicate_rows: int
    error_rows: int
    created_at: datetime
    completed_at: Optional[datetime]

    model_config = {"from_attributes": True}


class DatasetStatsRead(BaseModel):
    countries: int
    states: int
    cities: int
    destinations: int
    monasteries: int
    lakes: int
    hotels: int
    hotel_room_rates: int
    vehicles: int
    drivers: int
    restaurants: int
    guides: int
    activities: int
    attractions: int
    packages: int
    itinerary_templates: int
    routes: int
    airports: int
    suppliers: int
    crm_leads: int
    customer_bookings: int
    customer_documents: int
    customer_quotations: int
    invoices: int
    operations: int
    ai_knowledge_base: int
    cost_engine_configs: int
    imports: list[DatasetImportRead]
