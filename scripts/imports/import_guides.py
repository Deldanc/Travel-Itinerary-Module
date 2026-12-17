from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Guide


class GuideImporter(DatasetImporter):
    dataset_type = "guides"
    model = Guide
    unique_fields = ("name", "phone")
    required_fields = ("name",)
    aliases = {
        "guide_name": "name",
        "guide": "name",
        "language": "languages",
        "destinations_covered": "routes",
        "route": "routes",
        "full_day_rate": "daily_fee",
        "full_day_rate_inr": "daily_fee",
        "daily_rate": "daily_fee",
        "rate": "daily_fee",
        "availability": "availability_status",
        "license": "license_number",
        "license_no": "license_number",
        "license_no.": "license_number",
        "experience": "experience_years",
        "experience_years": "experience_years",
    }
    defaults = {"currency": "INR", "languages": [], "routes": [], "availability_status": "available", "import_metadata": {}, "is_active": True}
    list_fields = ("languages", "routes")
    decimal_fields = ("daily_fee", "experience_years")
    boolean_fields = ("is_active",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(GuideImporter)
