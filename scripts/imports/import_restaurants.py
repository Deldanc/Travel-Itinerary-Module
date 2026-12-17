from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Restaurant


class RestaurantImporter(DatasetImporter):
    dataset_type = "restaurants"
    model = Restaurant
    unique_fields = ("name", "area")
    required_fields = ("name", "area")
    aliases = {
        "restaurant_name": "name",
        "restaurant": "name",
        "destination": "area",
        "location": "area",
        "serves_breakfast": "meal_types",
        "serves_lunch": "meal_types",
        "serves_dinner": "meal_types",
        "meal_plan": "meal_types",
        "meal_plans": "meal_types",
        "price": "price_per_person",
        "cost": "price_per_person",
        "contact": "phone",
        "facilities": "amenities",
    }
    defaults = {"currency": "INR", "meal_types": [], "amenities": [], "import_metadata": {}, "is_active": True}
    list_fields = ("meal_types", "amenities")
    decimal_fields = ("price_per_person",)
    boolean_fields = ("is_active",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(RestaurantImporter)
