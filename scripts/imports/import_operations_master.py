from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import MasterOperation


class MasterOperationImporter(DatasetImporter):
    dataset_type = "operations"
    model = MasterOperation
    unique_fields = ("operation_id",)
    required_fields = ("operation_id",)
    aliases = {
        "id": "operation_id",
        "booking_id": "booking_reference",
        "booking": "booking_reference",
        "date": "travel_date",
        "assigned_vehicle": "vehicle_name",
        "assigned_hotel": "destination",
        "driver": "driver_name",
        "vehicle": "vehicle_name",
        "guide": "guide_name",
        "permit": "permit_status",
        "status": "current_status",
    }
    defaults = {"current_status": "pending", "import_metadata": {}}
    date_fields = ("travel_date",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(MasterOperationImporter)
