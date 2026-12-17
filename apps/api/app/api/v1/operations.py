from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.get("/today")
def today() -> dict[str, list[dict[str, str]]]:
    return {
        "arrivals": [{"booking": "VOY-1042", "guest": "Mehta Family", "time": "10:30"}],
        "departures": [{"booking": "VOY-1038", "guest": "Rao Group", "time": "18:00"}],
        "driver_assignments": [{"driver": "Imran Khan", "vehicle": "Tempo Traveller", "route": "Airport to hotel"}],
    }
