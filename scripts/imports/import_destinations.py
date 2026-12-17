from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Destination


class DestinationImporter(DatasetImporter):
    dataset_type = "destinations"
    model = Destination
    unique_fields = ("destination_id",)
    required_fields = ("destination_id", "destination_name")
    aliases = {
        "id": "destination_id",
        "name": "destination_name",
        "destination": "destination_name",
        "type": "destination_type",
        "area": "region",
        "altitude_m": "altitude_m",
        "altitude": "altitude_m",
        "lat": "latitude",
        "lng": "longitude",
        "lon": "longitude",
        "permit": "permit_required",
        "season": "best_season",
        "description": "notes",
    }
    defaults = {"permit_required": False, "import_metadata": {}, "is_active": True}
    integer_fields = ("altitude_m",)
    decimal_fields = ("latitude", "longitude")
    boolean_fields = ("permit_required", "is_active")
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(DestinationImporter)
