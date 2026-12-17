from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Route


class RouteImporter(DatasetImporter):
    dataset_type = "routes"
    model = Route
    unique_fields = ("name",)
    required_fields = ("name", "start_city", "end_city")
    aliases = {
        "route_id": "name",
        "origin": "start_city",
        "from": "start_city",
        "from_city": "start_city",
        "destination": "end_city",
        "to": "end_city",
        "to_city": "end_city",
        "distance": "distance_km",
        "duration": "duration_minutes",
        "duration_mins": "duration_minutes",
        "permit": "permit_required",
        "permit_notes": "permit_type",
        "road_advisory": "advisory",
    }
    defaults = {"permit_required": False, "import_metadata": {}}
    decimal_fields = ("distance_km",)
    integer_fields = ("duration_minutes",)
    boolean_fields = ("permit_required",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(RouteImporter)
