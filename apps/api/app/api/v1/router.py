from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import (
    ai,
    auth,
    bookings,
    catalog,
    crm,
    customers,
    health,
    hotels,
    imports,
    itineraries,
    operations,
    packages,
    payments,
    portal,
    quotations,
    suppliers,
    trips,
    vehicles,
)

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(crm.router, prefix="/crm", tags=["crm"])
api_router.include_router(customers.router, prefix="/customers", tags=["customers"])
api_router.include_router(bookings.router, prefix="/bookings", tags=["bookings"])
api_router.include_router(trips.router, prefix="/trips", tags=["trips"])
api_router.include_router(catalog.router, prefix="/catalog", tags=["catalog"])
api_router.include_router(suppliers.router, prefix="/suppliers", tags=["suppliers"])
api_router.include_router(hotels.router, prefix="/hotels", tags=["hotels"])
api_router.include_router(itineraries.router, prefix="/itineraries", tags=["itineraries"])
api_router.include_router(quotations.router, prefix="/quotations", tags=["quotations"])
api_router.include_router(payments.router, prefix="/payments", tags=["payments"])
api_router.include_router(portal.router, prefix="/portal", tags=["portal"])
api_router.include_router(ai.router, prefix="/ai", tags=["ai"])
api_router.include_router(operations.router, prefix="/operations", tags=["operations"])
api_router.include_router(imports.router, prefix="/import", tags=["imports"])
api_router.include_router(packages.router, prefix="/packages", tags=["packages"])

# NEW
api_router.include_router(
    vehicles.router,
    prefix="/vehicles",
    tags=["vehicles"],
)
