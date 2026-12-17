from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Driver


class DriverImporter(DatasetImporter):
    dataset_type = "drivers"
    model = Driver
    unique_fields = ("driver_id",)
    required_fields = ("driver_id", "driver_name")
    aliases = {
        "id": "driver_id",
        "name": "driver_name",
        "driver": "driver_name",
        "mobile": "phone",
        "contact": "phone",
        "license": "license_no",
        "licence_no": "license_no",
        "vehicle": "vehicle_assigned",
        "routes": "route_expertise",
        "daily_rate": "daily_fee",
        "fee": "daily_fee",
        "status": "availability_status",
    }
    defaults = {"route_expertise": [], "availability_status": "available", "import_metadata": {}, "is_active": True}
    list_fields = ("route_expertise",)
    decimal_fields = ("daily_fee", "rating")
    boolean_fields = ("is_active",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(DriverImporter)
