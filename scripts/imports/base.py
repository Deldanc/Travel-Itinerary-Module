from __future__ import annotations

import argparse
import csv
import hashlib
import logging
import re
import sys
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any, Iterable, Optional
from uuid import UUID

from openpyxl import load_workbook
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from tqdm import tqdm

ROOT = Path(__file__).resolve().parents[2]
API_ROOT = ROOT / "apps" / "api"
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.core.tenancy import MASTER_CATALOG_AGENCY_ID, ensure_system_agencies  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.models.datasets import DatasetImport  # noqa: E402

logger = logging.getLogger("voyageos.imports")


@dataclass
class ImportSummary:
    dataset_type: str
    source_name: str
    total_rows: int = 0
    processed_rows: int = 0
    inserted_rows: int = 0
    updated_rows: int = 0
    duplicate_rows: int = 0
    error_rows: int = 0
    errors: list[dict[str, Any]] = field(default_factory=list)


class DatasetImporter:
    dataset_type = "dataset"
    model = None
    unique_fields: tuple[str, ...] = ()
    required_fields: tuple[str, ...] = ()
    aliases: dict[str, str] = {}
    defaults: dict[str, Any] = {}
    list_fields: tuple[str, ...] = ()
    json_fields: tuple[str, ...] = ()
    decimal_fields: tuple[str, ...] = ()
    integer_fields: tuple[str, ...] = ()
    boolean_fields: tuple[str, ...] = ()
    date_fields: tuple[str, ...] = ()
    passthrough_fields: tuple[str, ...] = ()

    def __init__(
        self,
        batch_size: int = 1000,
        update_existing: bool = False,
        resume: bool = True,
        agency_id: Optional[str] = None,
    ) -> None:
        if self.model is None:
            raise ValueError("DatasetImporter subclasses must define model")
        self.batch_size = batch_size
        self.update_existing = update_existing
        self.resume = resume
        self.agency_id = UUID(str(agency_id)) if agency_id else MASTER_CATALOG_AGENCY_ID

    def import_path(self, path: Path, db: Session | None = None) -> ImportSummary:
        owns_session = db is None
        session = db or SessionLocal()
        path = path.expanduser().resolve()
        summary = ImportSummary(dataset_type=self.dataset_type, source_name=path.name)
        checksum = file_checksum(path)
        import_run: DatasetImport | None = None

        try:
            ensure_system_agencies(session)
            if self.resume:
                previous = session.scalar(
                    select(DatasetImport).where(
                        DatasetImport.agency_id == self.agency_id,
                        DatasetImport.dataset_type == self.dataset_type,
                        DatasetImport.source_checksum == checksum,
                        DatasetImport.status == "succeeded",
                    )
                )
                if previous:
                    logger.info("Source already imported successfully, duplicate detection will skip existing rows: %s", path.name)

            import_run = DatasetImport(
                agency_id=self.agency_id,
                dataset_type=self.dataset_type,
                source_name=path.name,
                source_checksum=checksum,
                status="running",
                total_rows=0,
                processed_rows=0,
                inserted_rows=0,
                updated_rows=0,
                duplicate_rows=0,
                error_rows=0,
                errors=[],
                options={"batch_size": self.batch_size, "update_existing": self.update_existing},
            )
            session.add(import_run)
            session.commit()

            rows = self.read_rows(path)
            summary.total_rows = len(rows)
            import_run.total_rows = summary.total_rows
            session.commit()

            with tqdm(total=summary.total_rows, desc=f"Import {self.dataset_type}", unit="rows") as progress:
                for offset in range(0, summary.total_rows, self.batch_size):
                    batch = rows[offset : offset + self.batch_size]
                    self.process_batch(session, batch, summary, offset)
                    import_run.processed_rows = summary.processed_rows
                    import_run.inserted_rows = summary.inserted_rows
                    import_run.updated_rows = summary.updated_rows
                    import_run.duplicate_rows = summary.duplicate_rows
                    import_run.error_rows = summary.error_rows
                    import_run.errors = summary.errors[-100:]
                    session.commit()
                    progress.update(len(batch))

            import_run.status = "succeeded"
            import_run.completed_at = datetime.now(timezone.utc)
            session.commit()
            return summary
        except Exception:
            session.rollback()
            if import_run is not None:
                import_run.status = "failed"
                import_run.completed_at = datetime.now(timezone.utc)
                import_run.errors = [*summary.errors[-99:], {"row": None, "error": "fatal import failure"}]
                session.add(import_run)
                session.commit()
            raise
        finally:
            if owns_session:
                session.close()

    def process_batch(self, db: Session, rows: list[dict[str, Any]], summary: ImportSummary, offset: int) -> None:
        for index, raw_row in enumerate(rows, start=offset + 1):
            summary.processed_rows += 1
            try:
                with db.begin_nested():
                    payload = self.normalize_row(raw_row)
                    self.validate_payload(payload)
                    existing = self.find_existing(db, payload)
                    if existing is not None:
                        if self.update_existing:
                            for field_name, value in payload.items():
                                setattr(existing, field_name, value)
                            summary.updated_rows += 1
                        else:
                            summary.duplicate_rows += 1
                        continue
                    db.add(self.model(**payload))
                    db.flush()
                    summary.inserted_rows += 1
            except (ValueError, IntegrityError) as exc:
                summary.error_rows += 1
                if len(summary.errors) < 500:
                    summary.errors.append({"row": index, "error": str(exc), "data": compact_row(raw_row)})

    def find_existing(self, db: Session, payload: dict[str, Any]) -> Any | None:
        if not self.unique_fields:
            return None
        filters = [getattr(self.model, field) == payload.get(field) for field in self.unique_fields]
        if hasattr(self.model, "agency_id") and "agency_id" in payload:
            filters.append(getattr(self.model, "agency_id") == payload["agency_id"])
        return db.scalar(select(self.model).where(*filters))

    def normalize_row(self, row: dict[str, Any]) -> dict[str, Any]:
        normalized = {**self.defaults}
        extra_metadata: dict[str, Any] = {}
        allowed_fields = model_field_names(self.model)
        for raw_key, value in row.items():
            key = normalize_header(raw_key)
            key = self.aliases.get(key, key)
            if key == "metadata" and hasattr(self.model, "import_metadata"):
                key = "import_metadata"
            if value is None or value == "":
                continue
            cleaned_value = value.strip() if isinstance(value, str) else value
            if key in allowed_fields or key in self.passthrough_fields:
                normalized[key] = cleaned_value
            else:
                extra_metadata[key] = cleaned_value

        if has_agency(self.model):
            normalized["agency_id"] = self.agency_id

        if extra_metadata and "import_metadata" in allowed_fields:
            existing_metadata = normalized.get("import_metadata")
            if not isinstance(existing_metadata, dict):
                existing_metadata = {}
            normalized["import_metadata"] = {**existing_metadata, **extra_metadata}

        for field_name in self.list_fields:
            if field_name in normalized:
                normalized[field_name] = parse_list(normalized[field_name])
        for field_name in self.json_fields:
            if field_name in normalized and not isinstance(normalized[field_name], (dict, list)):
                normalized[field_name] = {"value": normalized[field_name]}
        for field_name in self.decimal_fields:
            if field_name in normalized:
                normalized[field_name] = parse_decimal(normalized[field_name], required=False)
        for field_name in self.integer_fields:
            if field_name in normalized:
                normalized[field_name] = parse_integer(normalized[field_name])
        for field_name in self.boolean_fields:
            if field_name in normalized:
                normalized[field_name] = parse_bool(normalized[field_name])
        for field_name in self.date_fields:
            if field_name in normalized:
                normalized[field_name] = parse_date(normalized[field_name])
        return normalized

    def validate_payload(self, payload: dict[str, Any]) -> None:
        missing = [field for field in self.required_fields if payload.get(field) in (None, "")]
        if missing:
            raise ValueError(f"Missing required fields: {', '.join(missing)}")

    def read_rows(self, path: Path) -> list[dict[str, Any]]:
        suffix = path.suffix.lower()
        if suffix == ".csv":
            return read_csv(path)
        if suffix in {".xlsx", ".xlsm"}:
            return read_xlsx(path)
        raise ValueError(f"Unsupported import file type: {suffix}. Use CSV or XLSX.")


def read_csv(path: Path) -> list[dict[str, Any]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        return [dict(row) for row in csv.DictReader(handle)]


def read_xlsx(path: Path) -> list[dict[str, Any]]:
    workbook = load_workbook(path, read_only=True, data_only=True)
    sheet = workbook.active
    rows = sheet.iter_rows(values_only=True)
    headers = [str(value) if value is not None else "" for value in next(rows)]
    return [dict(zip(headers, values)) for values in rows if any(value is not None for value in values)]


def file_checksum(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def normalize_header(value: str) -> str:
    normalized = re.sub(r"[^a-z0-9]+", "_", value.strip().lower())
    return normalized.strip("_")


def parse_list(value: Any) -> list[str]:
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    return [item.strip() for item in str(value).replace("|", ",").split(",") if item.strip()]


def parse_decimal(value: Any, required: bool = True) -> Decimal | None:
    try:
        cleaned = str(value).replace(",", "").strip()
        match = re.search(r"-?\d+(?:\.\d+)?", cleaned)
        if not match:
            raise ValueError
        return Decimal(match.group(0))
    except (InvalidOperation, ValueError) as exc:
        if not required:
            return None
        raise ValueError(f"Invalid decimal value: {value}") from exc


def parse_integer(value: Any) -> int | None:
    cleaned = str(value).replace(",", "").strip().lower()
    priority_map = {"urgent": 1, "critical": 1, "high": 10, "medium": 50, "normal": 50, "low": 100}
    if cleaned in priority_map:
        return priority_map[cleaned]
    match = re.search(r"-?\d+", cleaned)
    if not match:
        return None
    return int(match.group(0))


def parse_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() in {"1", "true", "yes", "y", "active", "available"}


def parse_date(value: Any):
    if hasattr(value, "date"):
        return value.date()
    if isinstance(value, date):
        return value
    return datetime.fromisoformat(str(value)).date()


def compact_row(row: dict[str, Any]) -> dict[str, Any]:
    return {str(key): str(value)[:160] for key, value in list(row.items())[:20]}


def has_agency(model: Any) -> bool:
    return hasattr(model, "agency_id")


def model_field_names(model: Any) -> set[str]:
    return {attribute.key for attribute in model.__mapper__.column_attrs}


def configure_logging() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


def run_importer(importer_cls: type[DatasetImporter]) -> None:
    parser = argparse.ArgumentParser(description=f"Import {importer_cls.dataset_type} dataset")
    parser.add_argument("file", nargs="?", help="CSV/XLSX file path. Defaults to scripts/imports/data/<dataset>.csv or .xlsx")
    parser.add_argument("--batch-size", type=int, default=1000)
    parser.add_argument("--update-existing", action="store_true")
    parser.add_argument("--no-resume", action="store_true")
    parser.add_argument(
        "--agency-id",
        default=str(MASTER_CATALOG_AGENCY_ID),
        help="Agency UUID that owns imported records. Defaults to the shared VoyageOS master catalog.",
    )
    args = parser.parse_args()

    configure_logging()
    path = Path(args.file) if args.file else default_path(importer_cls.dataset_type)
    importer = importer_cls(
        batch_size=args.batch_size,
        update_existing=args.update_existing,
        resume=not args.no_resume,
        agency_id=args.agency_id,
    )
    summary = importer.import_path(path)
    logger.info(
        "Imported %s: total=%s inserted=%s updated=%s duplicates=%s errors=%s",
        summary.dataset_type,
        summary.total_rows,
        summary.inserted_rows,
        summary.updated_rows,
        summary.duplicate_rows,
        summary.error_rows,
    )


def default_path(dataset_type: str) -> Path:
    data_dir = Path(__file__).resolve().parent / "data"
    csv_path = data_dir / f"{dataset_type}.csv"
    xlsx_path = data_dir / f"{dataset_type}.xlsx"
    if csv_path.exists():
        return csv_path
    return xlsx_path
