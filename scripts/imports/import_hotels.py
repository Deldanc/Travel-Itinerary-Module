from __future__ import annotations

try:
    from .base import DatasetImporter, parse_date, run_importer
except ImportError:
    from base import DatasetImporter, parse_date, run_importer
from app.models.lead import Hotel, HotelImage, HotelRoomType, HotelSeasonalRate


class HotelImporter(DatasetImporter):
    dataset_type = "hotels"
    model = Hotel
    unique_fields = ("name", "destination")
    required_fields = ("name", "destination")
    aliases = {
        "area": "destination",
        "location": "destination",
        "hotel_name": "name",
        "property_name": "name",
        "stars": "star_rating",
        "star": "star_rating",
        "hotel_category": "star_rating",
        "star_category": "star_rating",
        "category": "star_rating",
        "facilities": "amenities",
        "hotel_id": "source_hotel_id",
        "image": "image_url",
        "photo": "image_url",
        "room": "room_type",
        "rooms": "room_type",
        "occupancy": "room_occupancy",
        "rate": "base_rate",
        "price": "base_rate",
        "currency_code": "currency",
        "markup": "markup_percent",
    }
    defaults = {"amenities": [], "is_active": True}
    list_fields = ("amenities",)
    decimal_fields = ("star_rating",)
    boolean_fields = ("is_active",)
    passthrough_fields = ("image_url", "room_type", "room_occupancy", "base_rate", "currency", "markup_percent", "availability", "starts_on", "ends_on")

    def normalize_row(self, row):
        payload = super().normalize_row(row)
        extra = {}
        for key in ("image_url", "room_type", "room_occupancy", "base_rate", "currency", "markup_percent", "availability", "starts_on", "ends_on"):
            if key in payload:
                extra[key] = payload.pop(key)
        payload["_extra"] = extra
        return payload

    def validate_payload(self, payload):
        extra = payload.pop("_extra", {})
        super().validate_payload(payload)
        payload["_extra"] = extra

    def process_batch(self, db, rows, summary, offset):
        from datetime import date
        from decimal import Decimal

        for index, raw_row in enumerate(rows, start=offset + 1):
            summary.processed_rows += 1
            try:
                with db.begin_nested():
                    payload = self.normalize_row(raw_row)
                    extra = payload.pop("_extra", {})
                    self.validate_payload({**payload, "_extra": extra})
                    existing = self.find_existing(db, payload)
                    if existing is not None:
                        hotel = existing
                        if self.update_existing:
                            for field_name, value in payload.items():
                                setattr(hotel, field_name, value)
                            summary.updated_rows += 1
                        else:
                            summary.duplicate_rows += 1
                            continue
                    else:
                        hotel = Hotel(**payload)
                        db.add(hotel)
                        db.flush()
                        summary.inserted_rows += 1

                    if extra.get("image_url"):
                        db.add(HotelImage(agency_id=payload["agency_id"], hotel_id=hotel.id, url=str(extra["image_url"]), alt_text=hotel.name, position=0))

                    if extra.get("room_type"):
                        room = HotelRoomType(
                            agency_id=payload["agency_id"],
                            hotel_id=hotel.id,
                            name=str(extra["room_type"]),
                            occupancy=parse_occupancy(extra.get("room_occupancy")),
                        )
                        db.add(room)
                        db.flush()
                        if extra.get("base_rate"):
                            db.add(
                                HotelSeasonalRate(
                                    agency_id=payload["agency_id"],
                                    room_type_id=room.id,
                                    starts_on=parse_date(extra["starts_on"]) if extra.get("starts_on") else date(date.today().year, 1, 1),
                                    ends_on=parse_date(extra["ends_on"]) if extra.get("ends_on") else date(date.today().year, 12, 31),
                                    currency=str(extra.get("currency") or "INR").upper()[:3],
                                    base_rate=Decimal(str(extra["base_rate"]).replace(",", "")),
                                    markup_percent=Decimal(str(extra.get("markup_percent") or 0)),
                                    availability=int(float(extra["availability"])) if extra.get("availability") else None,
                                )
                            )
            except Exception as exc:
                summary.error_rows += 1
                if len(summary.errors) < 500:
                    summary.errors.append({"row": index, "error": str(exc), "data": raw_row})

def parse_occupancy(value):
    if value in (None, ""):
        return 2
    text = str(value).strip().lower()
    labels = {"single": 1, "double": 2, "twin": 2, "triple": 3, "quad": 4, "family": 4}
    if text in labels:
        return labels[text]
    try:
        return int(float(text))
    except ValueError:
        return 2


if __name__ == "__main__":
    run_importer(HotelImporter)
