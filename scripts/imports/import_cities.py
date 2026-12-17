from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import City


class CityImporter(DatasetImporter):
    dataset_type = "cities"
    model = City
    unique_fields = ("name",)
    required_fields = ("name",)
    aliases = {
        "city": "name",
        "city_name": "name",
        "town": "name",
        "destination": "name",
        "lat": "latitude",
        "lng": "longitude",
        "lon": "longitude",
    }
    decimal_fields = ("latitude", "longitude")


if __name__ == "__main__":
    run_importer(CityImporter)
