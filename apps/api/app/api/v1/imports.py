from __future__ import annotations

import sys
import tempfile
from pathlib import Path
from typing import Annotated, Union

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.auth import current_user
from app.core.tenancy import MASTER_CATALOG_AGENCY_ID, ensure_system_agencies, tenant_from_user
from app.db.session import get_db
from app.models.datasets import DatasetImport
from app.models.lead import User, UserRole
from app.schemas.imports import DatasetImportRead, DatasetStatsRead, ImportSummaryRead

ROOT = Path(__file__).resolve().parents[5]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.imports.registry import DATASET_MODELS, get_importers  # noqa: E402

router = APIRouter()

IMPORTERS = get_importers()


@router.post("/{dataset_type}", response_model=ImportSummaryRead)
async def upload_dataset(
    dataset_type: str,
    file: Annotated[UploadFile, File()],
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
    update_existing: bool = Query(default=False),
    scope: str = Query(default="master", pattern="^(master|agency)$"),
) -> ImportSummaryRead:
    importer_cls = IMPORTERS.get(dataset_type)
    if importer_cls is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unsupported dataset type")

    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".csv", ".xlsx", ".xlsm"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Upload CSV or Excel (.xlsx/.xlsm)")
    ensure_dataset_admin(user, scope)

    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as handle:
        temp_path = Path(handle.name)
        while chunk := await file.read(1024 * 1024):
            handle.write(chunk)

    try:
        tenant = tenant_from_user(db, user)
        agency_id = MASTER_CATALOG_AGENCY_ID if scope == "master" else tenant.agency_id
        ensure_system_agencies(db)
        importer = importer_cls(update_existing=update_existing, agency_id=str(agency_id))
        summary = importer.import_path(temp_path, db=db)
        return ImportSummaryRead(**summary.__dict__)
    finally:
        temp_path.unlink(missing_ok=True)


@router.get("/stats/summary", response_model=DatasetStatsRead)
def dataset_stats(
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
) -> DatasetStatsRead:
    ensure_dataset_admin(user, "agency")
    ensure_system_agencies(db)
    tenant = tenant_from_user(db, user)
    imports = db.scalars(
        select(DatasetImport)
        .where(or_(DatasetImport.agency_id == MASTER_CATALOG_AGENCY_ID, DatasetImport.agency_id == tenant.agency_id))
        .order_by(DatasetImport.created_at.desc())
        .limit(20)
    ).all()
    counts = {name: count_model(db, model, tenant.agency_id) for name, model in DATASET_MODELS.items()}
    return DatasetStatsRead(imports=list(imports), **counts)


@router.delete("/{dataset_type}")
def delete_dataset(
    dataset_type: str,
    confirm: bool = Query(default=False),
    scope: str = Query(default="master", pattern="^(master|agency)$"),
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
) -> dict[str, Union[int, str]]:
    if not confirm:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Pass ?confirm=true to delete a dataset")
    ensure_dataset_admin(user, scope)
    model = DATASET_MODELS.get(dataset_type)
    if model is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unsupported dataset type")
    tenant = tenant_from_user(db, user)
    agency_id = MASTER_CATALOG_AGENCY_ID if scope == "master" else tenant.agency_id
    query = select(model)
    if hasattr(model, "agency_id"):
        query = query.where(model.agency_id == agency_id)
    rows = db.scalars(query).all()
    deleted = len(rows)
    for row in rows:
        db.delete(row)
    db.commit()
    return {"dataset_type": dataset_type, "scope": scope, "deleted": deleted}


def count_model(db: Session, model, agency_id) -> int:
    query = select(func.count()).select_from(model)
    if hasattr(model, "agency_id"):
        query = query.where(or_(model.agency_id == MASTER_CATALOG_AGENCY_ID, model.agency_id == agency_id))
    return db.scalar(query) or 0


def ensure_dataset_admin(user: User, scope: str) -> None:
    if scope == "master":
        if user.role != UserRole.super_admin:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only a super admin can manage the shared master catalog")
        return
    if user.role not in {UserRole.super_admin, UserRole.agency_admin}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only workspace admins can manage agency datasets")
