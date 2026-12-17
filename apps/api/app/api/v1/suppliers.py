from __future__ import annotations

from decimal import Decimal
from math import ceil
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.crm import DEVELOPMENT_AGENCY_ID, ensure_development_agency
from app.db.session import get_db
from app.models.lead import LedgerEntryType as ModelLedgerEntryType
from app.models.lead import Supplier, SupplierContact, SupplierLedgerEntry
from app.models.lead import SupplierType as ModelSupplierType
from app.schemas.suppliers import (
    LedgerEntryType,
    SupplierContactCreate,
    SupplierContactRead,
    SupplierContactUpdate,
    SupplierCreate,
    SupplierLedgerEntryCreate,
    SupplierLedgerEntryRead,
    SupplierLedgerEntryUpdate,
    SupplierListResponse,
    SupplierProfileRead,
    SupplierRead,
    SupplierType,
    SupplierUpdate,
)

router = APIRouter()


def supplier_to_read(supplier: Supplier) -> SupplierRead:
    return SupplierRead(
        id=supplier.id,
        type=SupplierType(supplier.type.value),
        name=supplier.name,
        email=supplier.email,
        phone=supplier.phone,
        website=supplier.website,
        address=supplier.address,
        destination=supplier.destination,
        payment_terms=supplier.payment_terms,
        tax_id=supplier.tax_id,
        is_active=supplier.is_active,
        metadata=supplier.supplier_metadata,
        created_at=supplier.created_at,
        updated_at=supplier.updated_at,
    )


def supplier_to_profile(supplier: Supplier) -> SupplierProfileRead:
    balance = Decimal("0")
    for entry in supplier.ledger_entries:
        if entry.entry_type == ModelLedgerEntryType.credit:
            balance -= entry.amount
        else:
            balance += entry.amount

    base = supplier_to_read(supplier).model_dump()
    return SupplierProfileRead(
        **base,
        contacts=list(supplier.contacts),
        ledger_entries=list(supplier.ledger_entries),
        ledger_balance=balance,
    )


def get_supplier_or_404(db: Session, supplier_id: UUID) -> Supplier:
    supplier = db.scalar(
        select(Supplier)
        .options(selectinload(Supplier.contacts), selectinload(Supplier.ledger_entries))
        .where(Supplier.id == supplier_id, Supplier.agency_id == DEVELOPMENT_AGENCY_ID)
    )
    if supplier is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
    return supplier


def get_contact_or_404(db: Session, supplier_id: UUID, contact_id: UUID) -> SupplierContact:
    contact = db.scalar(
        select(SupplierContact).where(
            SupplierContact.id == contact_id,
            SupplierContact.supplier_id == supplier_id,
            SupplierContact.agency_id == DEVELOPMENT_AGENCY_ID,
        )
    )
    if contact is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier contact not found")
    return contact


def get_ledger_entry_or_404(db: Session, supplier_id: UUID, entry_id: UUID) -> SupplierLedgerEntry:
    entry = db.scalar(
        select(SupplierLedgerEntry).where(
            SupplierLedgerEntry.id == entry_id,
            SupplierLedgerEntry.supplier_id == supplier_id,
            SupplierLedgerEntry.agency_id == DEVELOPMENT_AGENCY_ID,
        )
    )
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier ledger entry not found")
    return entry


@router.get("", response_model=SupplierListResponse)
def list_suppliers(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None, min_length=1),
    type: Optional[SupplierType] = None,
    destination: Optional[str] = Query(default=None, min_length=1),
    is_active: Optional[bool] = None,
) -> SupplierListResponse:
    query = select(Supplier).where(Supplier.agency_id == DEVELOPMENT_AGENCY_ID)
    count_query = select(func.count()).select_from(Supplier).where(Supplier.agency_id == DEVELOPMENT_AGENCY_ID)

    filters = []
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                Supplier.name.ilike(pattern),
                Supplier.email.ilike(pattern),
                Supplier.phone.ilike(pattern),
                Supplier.destination.ilike(pattern),
            )
        )
    if type:
        filters.append(Supplier.type == ModelSupplierType(type.value))
    if destination:
        filters.append(Supplier.destination.ilike(f"%{destination.strip()}%"))
    if is_active is not None:
        filters.append(Supplier.is_active == is_active)

    for criterion in filters:
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    total = db.scalar(count_query) or 0
    suppliers = db.scalars(
        query.order_by(Supplier.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()

    return SupplierListResponse(
        items=[supplier_to_read(supplier) for supplier in suppliers],
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size) if total else 0,
    )


@router.post("", response_model=SupplierRead, status_code=status.HTTP_201_CREATED)
def create_supplier(payload: SupplierCreate, db: Session = Depends(get_db)) -> SupplierRead:
    ensure_development_agency(db)
    values = payload.model_dump()
    metadata = values.pop("metadata")
    supplier = Supplier(
        agency_id=DEVELOPMENT_AGENCY_ID,
        supplier_metadata=metadata,
        type=ModelSupplierType(values.pop("type").value),
        **values,
    )
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier_to_read(supplier)


@router.get("/{supplier_id}", response_model=SupplierProfileRead)
def get_supplier(supplier_id: UUID, db: Session = Depends(get_db)) -> SupplierProfileRead:
    return supplier_to_profile(get_supplier_or_404(db, supplier_id))


@router.patch("/{supplier_id}", response_model=SupplierRead)
def update_supplier(supplier_id: UUID, payload: SupplierUpdate, db: Session = Depends(get_db)) -> SupplierRead:
    supplier = get_supplier_or_404(db, supplier_id)
    values = payload.model_dump(exclude_unset=True)
    if "metadata" in values:
        supplier.supplier_metadata = values.pop("metadata") or {}
    if "type" in values and values["type"] is not None:
        supplier.type = ModelSupplierType(values.pop("type").value)

    for field, value in values.items():
        setattr(supplier, field, value)

    db.commit()
    db.refresh(supplier)
    return supplier_to_read(supplier)


@router.delete("/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_supplier(supplier_id: UUID, db: Session = Depends(get_db)) -> Response:
    supplier = get_supplier_or_404(db, supplier_id)
    db.delete(supplier)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{supplier_id}/contacts", response_model=SupplierContactRead, status_code=status.HTTP_201_CREATED)
def create_supplier_contact(supplier_id: UUID, payload: SupplierContactCreate, db: Session = Depends(get_db)) -> SupplierContact:
    get_supplier_or_404(db, supplier_id)
    contact = SupplierContact(agency_id=DEVELOPMENT_AGENCY_ID, supplier_id=supplier_id, **payload.model_dump())
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.patch("/{supplier_id}/contacts/{contact_id}", response_model=SupplierContactRead)
def update_supplier_contact(
    supplier_id: UUID,
    contact_id: UUID,
    payload: SupplierContactUpdate,
    db: Session = Depends(get_db),
) -> SupplierContact:
    contact = get_contact_or_404(db, supplier_id, contact_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(contact, field, value)

    db.commit()
    db.refresh(contact)
    return contact


@router.delete("/{supplier_id}/contacts/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_supplier_contact(supplier_id: UUID, contact_id: UUID, db: Session = Depends(get_db)) -> Response:
    contact = get_contact_or_404(db, supplier_id, contact_id)
    db.delete(contact)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{supplier_id}/ledger", response_model=SupplierLedgerEntryRead, status_code=status.HTTP_201_CREATED)
def create_supplier_ledger_entry(
    supplier_id: UUID,
    payload: SupplierLedgerEntryCreate,
    db: Session = Depends(get_db),
) -> SupplierLedgerEntry:
    get_supplier_or_404(db, supplier_id)
    values = payload.model_dump(exclude_none=True)
    entry = SupplierLedgerEntry(
        agency_id=DEVELOPMENT_AGENCY_ID,
        supplier_id=supplier_id,
        entry_type=ModelLedgerEntryType(values.pop("entry_type").value),
        **values,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.patch("/{supplier_id}/ledger/{entry_id}", response_model=SupplierLedgerEntryRead)
def update_supplier_ledger_entry(
    supplier_id: UUID,
    entry_id: UUID,
    payload: SupplierLedgerEntryUpdate,
    db: Session = Depends(get_db),
) -> SupplierLedgerEntry:
    entry = get_ledger_entry_or_404(db, supplier_id, entry_id)
    values = payload.model_dump(exclude_unset=True)
    if "entry_type" in values and values["entry_type"] is not None:
        entry.entry_type = ModelLedgerEntryType(values.pop("entry_type").value)

    for field, value in values.items():
        setattr(entry, field, value)

    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{supplier_id}/ledger/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_supplier_ledger_entry(supplier_id: UUID, entry_id: UUID, db: Session = Depends(get_db)) -> Response:
    entry = get_ledger_entry_or_404(db, supplier_id, entry_id)
    db.delete(entry)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
