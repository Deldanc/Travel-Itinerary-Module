from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import CostEngineConfig


class CostEngineConfigImporter(DatasetImporter):
    dataset_type = "cost_engine_configs"
    model = CostEngineConfig
    unique_fields = ("engine_id",)
    required_fields = ("engine_id", "component", "selection")
    aliases = {
        "id": "engine_id",
        "cost_id": "engine_id",
        "category": "component",
        "item": "selection",
        "quantity_rule": "quantity_rule",
        "quantity": "quantity_rule",
        "rule": "quantity_rule",
        "base_cost": "base_cost_inr",
        "base_cost_inr": "base_cost_inr",
        "selling_price": "final_cost_inr",
        "final_cost": "final_cost_inr",
        "gst": "gst_percent",
        "markup": "markup_percent",
        "discount": "discount_percent",
        "remarks": "notes",
    }
    defaults = {"import_metadata": {}, "is_active": True}
    decimal_fields = ("base_cost_inr", "gst_percent", "markup_percent", "discount_percent", "final_cost_inr")
    boolean_fields = ("is_active",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(CostEngineConfigImporter)
