from __future__ import annotations

try:
    from .base import DatasetImporter, normalize_header, run_importer
except ImportError:
    from base import DatasetImporter, normalize_header, run_importer
from app.models.datasets import HotelRoomRate


class HotelRoomRateImporter(DatasetImporter):
    dataset_type = "hotel_room_rates"
    model = HotelRoomRate
    unique_fields = ("inventory_id",)
    required_fields = ("inventory_id", "hotel_name", "room_type")
    aliases = {
        "id": "inventory_id",
        "rate_id": "inventory_id",
        "inventory": "inventory_id",
        "hotel": "hotel_name",
        "hotel_id": "source_hotel_id",
        "room": "room_type",
        "category": "room_type",
        "plan": "meal_plan",
        "season": "season_name",
        "from": "starts_on",
        "to": "ends_on",
        "start_date": "starts_on",
        "end_date": "ends_on",
        "date": "starts_on",
        "b2b_rate": "b2b_rate_inr",
        "base_b2b": "b2b_rate_inr",
        "base_cost": "b2b_rate_inr",
        "ep": "b2b_rate_inr",
        "cost": "b2b_rate_inr",
        "price": "selling_rate_inr",
        "selling_rate": "selling_rate_inr",
        "available_rooms": "availability",
        "total_rooms": "total_rooms",
        "cancellation": "cancellation_policy",
    }
    defaults = {"meal_plan": "CP", "currency": "INR", "import_metadata": {}, "is_active": True}
    decimal_fields = ("b2b_rate_inr", "selling_rate_inr")
    integer_fields = ("availability",)
    boolean_fields = ("is_active",)
    date_fields = ("starts_on", "ends_on")
    json_fields = ("import_metadata",)

    def read_rows(self, path):
        rows = super().read_rows(path)
        expanded = []
        for row in rows:
            normalized_keys = {normalize_header(str(key)): key for key in row}
            plan_keys = [plan for plan in ("ep", "cp", "map", "ap") if plan in normalized_keys and row.get(normalized_keys[plan]) not in (None, "")]
            if not plan_keys or normalized_keys.get("meal_plan"):
                expanded.append(row)
                continue
            for plan in plan_keys:
                source_key = normalized_keys[plan]
                expanded_row = dict(row)
                expanded_row["Meal Plan"] = plan.upper()
                expanded_row["B2B Rate"] = row[source_key]
                expanded.append(expanded_row)
        return expanded

    def normalize_row(self, row):
        payload = super().normalize_row(row)
        if not payload.get("ends_on") and payload.get("starts_on"):
            payload["ends_on"] = payload["starts_on"]
        if not payload.get("inventory_id"):
            hotel = str(payload.get("source_hotel_id") or payload.get("hotel_name") or "hotel").strip().lower().replace(" ", "-")
            room = str(payload.get("room_type") or "room").strip().lower().replace(" ", "-")
            meal = str(payload.get("meal_plan") or "CP").strip().lower()
            season = str(payload.get("season_name") or payload.get("starts_on") or "standard").strip().lower().replace(" ", "-")
            payload["inventory_id"] = f"{hotel}:{room}:{meal}:{season}"
        return payload


if __name__ == "__main__":
    run_importer(HotelRoomRateImporter)
