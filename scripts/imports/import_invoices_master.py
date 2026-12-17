from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import MasterInvoice


class MasterInvoiceImporter(DatasetImporter):
    dataset_type = "invoices"
    model = MasterInvoice
    unique_fields = ("invoice_id",)
    required_fields = ("invoice_id",)
    aliases = {
        "id": "invoice_id",
        "number": "invoice_id",
        "booking_id": "booking_reference",
        "booking": "booking_reference",
        "customer_id": "customer_reference",
        "customer": "customer_reference",
        "invoice_date": "issued_on",
        "due_date": "due_on",
        "subtotal": "subtotal_inr",
        "gst": "gst_inr",
        "gst_inr": "gst_inr",
        "total": "total_inr",
        "total_inr": "total_inr",
        "paid": "paid_inr",
        "outstanding": "outstanding_inr",
        "outstanding_inr": "outstanding_inr",
        "profit": "profit_inr",
        "profit_inr": "profit_inr",
        "invoice_status": "status",
        "issued": "issued_on",
        "due": "due_on",
    }
    defaults = {"status": "pending", "import_metadata": {}}
    decimal_fields = ("subtotal_inr", "gst_inr", "total_inr", "paid_inr", "outstanding_inr", "profit_inr")
    date_fields = ("issued_on", "due_on")
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(MasterInvoiceImporter)
