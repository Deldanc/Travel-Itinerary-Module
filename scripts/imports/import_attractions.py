from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import Attraction


class AttractionImporter(DatasetImporter):
    dataset_type = "attractions"
    model = Attraction
    unique_fields = ("attraction_id",)
    required_fields = ("attraction_id", "attraction_name")
    aliases = {
        "id": "attraction_id",
        "name": "attraction_name",
        "attraction": "attraction_name",
        "altitude": "altitude_m",
        "permit": "permit_required",
        "entry_fee": "entry_fee_inr",
        "duration": "recommended_duration",
        "nearby": "nearby_hotels",
    }
    defaults = {"nearby_hotels": [], "permit_required": False, "import_metadata": {}, "is_active": True}
    list_fields = ("nearby_hotels",)
    integer_fields = ("altitude_m",)
    decimal_fields = ("entry_fee_inr",)
    boolean_fields = ("permit_required", "is_active")
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(AttractionImporter)
