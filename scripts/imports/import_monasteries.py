from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Monastery


class MonasteryImporter(DatasetImporter):
    dataset_type = "monasteries"
    model = Monastery
    unique_fields = ("destination_id",)
    required_fields = ("destination_id", "destination_name")
    aliases = {
        "id": "destination_id",
        "name": "destination_name",
        "destination": "destination_name",
        "monastery": "destination_name",
        "type": "region",
        "area": "region",
        "altitude_m": "altitude_m",
        "altitude": "altitude_m",
        "hours": "opening_hours",
        "entry_fee": "entry_fee_inr",
        "fee": "entry_fee_inr",
        "description": "notes",
    }
    defaults = {"import_metadata": {}, "is_active": True}
    integer_fields = ("altitude_m",)
    decimal_fields = ("entry_fee_inr",)
    boolean_fields = ("is_active",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(MonasteryImporter)
