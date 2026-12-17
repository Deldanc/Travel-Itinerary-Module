from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Activity


class ActivityImporter(DatasetImporter):
    dataset_type = "activities"
    model = Activity
    unique_fields = ("name", "location")
    required_fields = ("name", "location")
    aliases = {
        "activity": "name",
        "activity_name": "name",
        "destination": "location",
        "supplier": "supplier_name",
        "b2b_cost": "price",
        "b2b_cost_inr": "price",
        "selling_price": "price",
        "selling_price_inr": "price",
        "cost": "price",
        "rate": "price",
        "min_age": "age_limits",
        "age_limit": "age_limits",
        "cancellation_policy": "cancellation_terms",
    }
    defaults = {"currency": "INR", "import_metadata": {}, "is_active": True}
    decimal_fields = ("price",)
    boolean_fields = ("is_active",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(ActivityImporter)
