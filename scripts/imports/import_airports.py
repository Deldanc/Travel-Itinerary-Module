from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Airport


class AirportImporter(DatasetImporter):
    dataset_type = "airports"
    model = Airport
    unique_fields = ("iata_code",)
    required_fields = ("name",)
    aliases = {
        "airport": "name",
        "airport_name": "name",
        "iata": "iata_code",
        "icao": "icao_code",
        "lat": "latitude",
        "lng": "longitude",
        "lon": "longitude",
        "tz": "timezone",
    }
    defaults = {"import_metadata": {}}
    decimal_fields = ("latitude", "longitude")
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(AirportImporter)
