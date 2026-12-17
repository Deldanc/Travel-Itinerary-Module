from __future__ import annotations

from pathlib import Path
from uuid import uuid4

from openpyxl import load_workbook

try:
    from .base import DatasetImporter, normalize_header, run_importer
except ImportError:
    from base import DatasetImporter, normalize_header, run_importer
from app.models.datasets import MasterQuotation


class MasterQuotationImporter(DatasetImporter):
    dataset_type = "customer_quotations"
    model = MasterQuotation
    unique_fields = ("quotation_id",)
    required_fields = ("quotation_id",)
    aliases = {
        "id": "quotation_id",
        "quotation": "quotation_id",
        "booking_id": "booking_reference",
        "booking": "booking_reference",
        "customer": "customer_name",
        "customer_name": "customer_name",
        "total": "total_inr",
        "status": "status",
    }
    defaults = {"status": "draft", "fields": {}, "import_metadata": {}}
    decimal_fields = ("total_inr",)
    json_fields = ("fields", "import_metadata")

    def read_rows(self, path: Path) -> list[dict]:
        rows = super().read_rows(path)
        if rows and set(rows[0].keys()) == {"Field", "Value"}:
            fields = {normalize_header(str(row.get("Field"))): row.get("Value") for row in rows if row.get("Field")}
            return [{
                "quotation_id": str(fields.get("quotation_id") or fields.get("quote_id") or path.stem or uuid4()),
                "booking_reference": fields.get("booking_id"),
                "customer_name": fields.get("customer_name"),
                "total_inr": fields.get("total_inr") or fields.get("total"),
                "status": fields.get("status") or "draft",
                "fields": fields,
            }]
        return rows


if __name__ == "__main__":
    run_importer(MasterQuotationImporter)
