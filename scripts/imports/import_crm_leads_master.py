from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import MasterCrmLead


class MasterCrmLeadImporter(DatasetImporter):
    dataset_type = "crm_leads"
    model = MasterCrmLead
    unique_fields = ("lead_id",)
    required_fields = ("lead_id", "customer_name")
    aliases = {
        "id": "lead_id",
        "name": "customer_name",
        "customer": "customer_name",
        "whatsapp": "phone",
        "mobile": "phone",
        "enquiry_date": "travel_date",
        "travel_on": "travel_date",
        "date": "travel_date",
        "budget": "budget_inr",
        "pax": "traveler_count",
        "travellers": "traveler_count",
        "travelers": "traveler_count",
        "source": "lead_source",
        "status": "lead_status",
    }
    defaults = {"lead_status": "new", "import_metadata": {}}
    decimal_fields = ("budget_inr",)
    integer_fields = ("traveler_count",)
    date_fields = ("travel_date",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(MasterCrmLeadImporter)
