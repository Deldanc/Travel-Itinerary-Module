from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import MasterCustomerDocument


class MasterCustomerDocumentImporter(DatasetImporter):
    dataset_type = "customer_documents"
    model = MasterCustomerDocument
    unique_fields = ("document_id",)
    required_fields = ("document_id",)
    aliases = {
        "id": "document_id",
        "customer_id": "customer_reference",
        "customer": "customer_reference",
        "booking_id": "booking_reference",
        "booking": "booking_reference",
        "type": "document_type",
        "name": "document_name",
        "passport": "passport_status",
        "visa": "visa_status",
        "ilp": "ilp_status",
        "url": "file_url",
        "file": "file_url",
    }
    defaults = {"import_metadata": {}}
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(MasterCustomerDocumentImporter)
