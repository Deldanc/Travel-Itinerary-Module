from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Vehicle


class VehicleImporter(DatasetImporter):
    dataset_type = "vehicles"
    model = Vehicle
    unique_fields = ("name", "vehicle_type")
    required_fields = ("name", "vehicle_type")
    aliases = {
        "type": "vehicle_type",
        "category": "vehicle_type",
        "car_type": "vehicle_type",
        "make": "name",
        "model": "name",
        "seats": "capacity",
        "passenger_capacity": "capacity",
        "luggage": "luggage_capacity",
        "destination_coverage": "destination",
        "driver_allowance": "driver_cost",
        "driver_allowance_inr": "driver_cost",
        "rate": "daily_rate",
        "price": "daily_rate",
        "permits": "permit_notes",
        "route_rates": "route_pricing",
    }
    defaults = {"currency": "INR", "capacity": 4, "route_pricing": {}, "import_metadata": {}, "is_active": True}
    decimal_fields = ("driver_cost", "daily_rate")
    integer_fields = ("capacity",)
    boolean_fields = ("is_active",)
    json_fields = ("route_pricing", "import_metadata")


if __name__ == "__main__":
    run_importer(VehicleImporter)
