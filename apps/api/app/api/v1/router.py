from fastapi import APIRouter

from app.api.v1 import ai, crm, health, operations

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router, tags=["health"])
api_router.include_router(crm.router, prefix="/crm", tags=["crm"])
api_router.include_router(ai.router, prefix="/ai", tags=["ai"])
api_router.include_router(operations.router, prefix="/operations", tags=["operations"])
