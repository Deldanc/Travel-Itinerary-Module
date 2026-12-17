from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import State


class StateImporter(DatasetImporter):
    dataset_type = "states"
    model = State
    unique_fields = ("name",)
    required_fields = ("name",)
    aliases = {
        "state": "name",
        "state_name": "name",
        "province": "name",
        "region": "name",
        "state_code": "code",
        "province_code": "code",
    }


if __name__ == "__main__":
    run_importer(StateImporter)
