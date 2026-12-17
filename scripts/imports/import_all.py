from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
API_ROOT = ROOT / "apps" / "api"
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.core.tenancy import MASTER_CATALOG_AGENCY_ID
from scripts.imports.base import configure_logging
from scripts.imports.registry import get_importers

SUPPORTED_EXTENSIONS = {".csv", ".xlsx", ".xlsm"}


def discover_files(data_dir: Path, dataset_type: str) -> list[Path]:
    files: list[Path] = []
    accepted_stems = {dataset_type, f"master_{dataset_type}"}
    category_dir = data_dir / dataset_type
    if category_dir.exists():
        files.extend(path for path in category_dir.iterdir() if path.suffix.lower() in SUPPORTED_EXTENSIONS and path.is_file())
    files.extend(
        path
        for path in data_dir.iterdir()
        if path.is_file() and path.stem in accepted_stems and path.suffix.lower() in SUPPORTED_EXTENSIONS
    )
    return sorted(set(files))


def main() -> None:
    parser = argparse.ArgumentParser(description="Import every dataset file under scripts/imports/data")
    parser.add_argument("--data-dir", default=str(Path(__file__).resolve().parent / "data"))
    parser.add_argument("--agency-id", default=str(MASTER_CATALOG_AGENCY_ID))
    parser.add_argument("--update-existing", action="store_true")
    parser.add_argument("--no-resume", action="store_true")
    parser.add_argument("--batch-size", type=int, default=1000)
    parser.add_argument("--only", nargs="*", help="Optional dataset types to import, e.g. hotels vehicles routes")
    args = parser.parse_args()

    configure_logging()
    logger = logging.getLogger("voyageos.imports")
    data_dir = Path(args.data_dir).expanduser().resolve()
    if not data_dir.exists():
        raise SystemExit(f"Data directory does not exist: {data_dir}")

    importers = get_importers()
    selected = args.only or list(importers.keys())
    unknown = [item for item in selected if item not in importers]
    if unknown:
        raise SystemExit(f"Unsupported dataset type(s): {', '.join(unknown)}")

    total_files = 0
    for dataset_type in selected:
        files = discover_files(data_dir, dataset_type)
        if not files:
            logger.info("No %s files found in %s", dataset_type, data_dir)
            continue
        importer_cls = importers[dataset_type]
        importer = importer_cls(
            batch_size=args.batch_size,
            update_existing=args.update_existing,
            resume=not args.no_resume,
            agency_id=args.agency_id,
        )
        for path in files:
            total_files += 1
            logger.info("Importing %s from %s", dataset_type, path)
            summary = importer.import_path(path)
            logger.info(
                "Done %s/%s: total=%s inserted=%s updated=%s duplicates=%s errors=%s",
                dataset_type,
                path.name,
                summary.total_rows,
                summary.inserted_rows,
                summary.updated_rows,
                summary.duplicate_rows,
                summary.error_rows,
            )
    logger.info("Import run complete. Files processed: %s", total_files)


if __name__ == "__main__":
    main()
