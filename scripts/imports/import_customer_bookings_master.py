from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import MasterBooking


class MasterBookingImporter(DatasetImporter):
    dataset_type = "customer_bookings"
    model = MasterBooking
    unique_fields = ("booking_id",)
    required_fields = ("booking_id", "customer_name")
    aliases = {
        "id": "booking_id",
        "booking": "booking_id",
        "date": "booking_date",
        "phone": "whatsapp",
        "mobile": "whatsapp",
        "travellers": "adults",
        "travelers": "adults",
        "child_0_5": "child_0_5",
        "child_6_11": "child_6_11",
        "child_12": "child_12",
        "booking_status": "status",
    }
    defaults = {"adults": 0, "children": 0, "status": "draft", "import_metadata": {}}
    integer_fields = ("adults", "children")
    date_fields = ("booking_date",)
    json_fields = ("import_metadata",)

    def normalize_row(self, row):
        payload = super().normalize_row(row)
        child_total = 0
        metadata = payload.get("import_metadata") if isinstance(payload.get("import_metadata"), dict) else {}
        for key in ("child_0_5", "child_6_11", "child_12"):
            value = metadata.get(key)
            if value not in (None, ""):
                child_total += int(float(value))
        if child_total:
            payload["children"] = child_total
        return payload


if __name__ == "__main__":
    run_importer(MasterBookingImporter)
