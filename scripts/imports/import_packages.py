from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Package


class PackageImporter(DatasetImporter):
    dataset_type = "packages"
    model = Package
    unique_fields = ("name", "days", "nights")
    required_fields = ("name", "days", "nights")
    aliases = {
        "package_name": "name",
        "package": "name",
        "destination": "destinations",
        "route": "destinations",
        "theme": "travel_style",
        "style": "travel_style",
        "base_cost": "estimated_cost",
        "estimated_cost_inr": "estimated_cost",
        "cost": "estimated_cost",
        "price": "estimated_cost",
        "hotel": "hotels",
        "hotel_category": "hotels",
        "recommended_vehicle": "vehicle",
        "vehicle_type": "vehicle",
        "highlight": "highlights",
        "inclusion": "inclusions",
        "valid_start": "valid_from",
        "valid_end": "valid_to",
    }
    defaults = {"currency": "INR", "destinations": [], "hotels": [], "highlights": [], "inclusions": [], "itinerary": [], "import_metadata": {}, "is_active": True}
    list_fields = ("destinations", "highlights", "inclusions")
    json_fields = ("hotels", "itinerary", "import_metadata")
    decimal_fields = ("estimated_cost",)
    integer_fields = ("days", "nights")
    boolean_fields = ("is_active",)
    date_fields = ("valid_from", "valid_to")


if __name__ == "__main__":
    run_importer(PackageImporter)
