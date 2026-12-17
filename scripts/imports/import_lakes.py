from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Lake


class LakeImporter(DatasetImporter):
    dataset_type = "lakes"
    model = Lake
    unique_fields = ("destination_id",)
    required_fields = ("destination_id", "destination_name")
    aliases = {
        "id": "destination_id",
        "name": "destination_name",
        "destination": "destination_name",
        "lake": "destination_name",
        "type": "region",
        "area": "region",
        "altitude_m": "altitude_m",
        "altitude": "altitude_m",
        "permit": "permit_required",
        "road_status": "road_status_notes",
        "backup": "backup_route",
        "description": "notes",
    }
    defaults = {"permit_required": True, "import_metadata": {}, "is_active": True}
    integer_fields = ("altitude_m",)
    boolean_fields = ("permit_required", "is_active")
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(LakeImporter)
