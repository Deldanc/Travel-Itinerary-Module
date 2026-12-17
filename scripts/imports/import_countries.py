from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Country


class CountryImporter(DatasetImporter):
    dataset_type = "countries"
    model = Country
    unique_fields = ("name",)
    required_fields = ("name",)
    aliases = {
        "country": "name",
        "country_name": "name",
        "iso_2": "iso2",
        "iso_3": "iso3",
        "dial_code": "phone_code",
        "calling_code": "phone_code",
    }


if __name__ == "__main__":
    run_importer(CountryImporter)
