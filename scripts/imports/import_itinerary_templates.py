from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import ItineraryTemplate


class ItineraryTemplateImporter(DatasetImporter):
    dataset_type = "itinerary_templates"
    model = ItineraryTemplate
    unique_fields = ("template_id", "day_number")
    required_fields = ("template_id", "package_name", "day_number")
    aliases = {
        "id": "template_id",
        "template": "template_id",
        "template_id": "template_id",
        "package": "package_name",
        "day": "day_number",
        "from": "from_place",
        "to": "to_place",
        "night": "night_stay",
        "night_stay": "night_stay",
        "hotel": "suggested_hotel",
    }
    defaults = {"import_metadata": {}, "is_active": True}
    integer_fields = ("day_number",)
    boolean_fields = ("is_active",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(ItineraryTemplateImporter)
