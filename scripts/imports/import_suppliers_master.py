from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import MasterSupplier


class MasterSupplierImporter(DatasetImporter):
    dataset_type = "suppliers"
    model = MasterSupplier
    unique_fields = ("supplier_id",)
    required_fields = ("supplier_id", "supplier_name")
    aliases = {
        "id": "supplier_id",
        "name": "supplier_name",
        "supplier": "supplier_name",
        "type": "supplier_type",
        "category": "supplier_type",
        "location": "area",
        "contact": "contact_person",
        "mobile": "phone",
        "commission": "commission_percent",
    }
    defaults = {"import_metadata": {}, "is_active": True}
    decimal_fields = ("commission_percent", "rating")
    boolean_fields = ("is_active",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(MasterSupplierImporter)
