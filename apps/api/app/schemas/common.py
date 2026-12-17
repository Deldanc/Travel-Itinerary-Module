from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class APIMessage(BaseModel):
    message: str


class Timestamped(BaseModel):
    id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
