from __future__ import annotations

from math import ceil
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.crm import DEVELOPMENT_AGENCY_ID, ensure_development_agency
from app.db.session import get_db
from app.models.lead import Customer, CustomerDocument, CustomerNote
from app.schemas.customers import (
    CustomerCreate,
    CustomerDocumentCreate,
    CustomerDocumentRead,
    CustomerDocumentUpdate,
    CustomerListResponse,
    CustomerNoteCreate,
    CustomerNoteRead,
    CustomerNoteUpdate,
    CustomerProfileRead,
    CustomerRead,
    CustomerUpdate,
)

router = APIRouter()


def get_customer_or_404(db: Session, customer_id: UUID) -> Customer:
    customer = db.scalar(
        select(Customer)
        .options(selectinload(Customer.documents), selectinload(Customer.notes))
        .where(Customer.id == customer_id, Customer.agency_id == DEVELOPMENT_AGENCY_ID)
    )
    if customer is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return customer


def get_document_or_404(db: Session, customer_id: UUID, document_id: UUID) -> CustomerDocument:
    document = db.scalar(
        select(CustomerDocument).where(
            CustomerDocument.id == document_id,
            CustomerDocument.customer_id == customer_id,
            CustomerDocument.agency_id == DEVELOPMENT_AGENCY_ID,
        )
    )
    if document is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer document not found")
    return document


def get_note_or_404(db: Session, customer_id: UUID, note_id: UUID) -> CustomerNote:
    note = db.scalar(
        select(CustomerNote).where(
            CustomerNote.id == note_id,
            CustomerNote.customer_id == customer_id,
            CustomerNote.agency_id == DEVELOPMENT_AGENCY_ID,
        )
    )
    if note is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer note not found")
    return note


@router.get("", response_model=CustomerListResponse)
def list_customers(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None, min_length=1),
    nationality: Optional[str] = Query(default=None, min_length=1),
    has_passport: Optional[bool] = None,
) -> CustomerListResponse:
    query = select(Customer).where(Customer.agency_id == DEVELOPMENT_AGENCY_ID)
    count_query = select(func.count()).select_from(Customer).where(Customer.agency_id == DEVELOPMENT_AGENCY_ID)

    filters = []
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                Customer.full_name.ilike(pattern),
                Customer.email.ilike(pattern),
                Customer.phone.ilike(pattern),
                Customer.nationality.ilike(pattern),
                Customer.passport_number.ilike(pattern),
            )
        )
    if nationality:
        filters.append(Customer.nationality.ilike(f"%{nationality.strip()}%"))
    if has_passport is True:
        filters.append(Customer.passport_number.is_not(None))
    if has_passport is False:
        filters.append(Customer.passport_number.is_(None))

    for criterion in filters:
        query = query.where(criterion)
        count_query = count_query.where(criterion)

    total = db.scalar(count_query) or 0
    items = db.scalars(
        query.order_by(Customer.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()

    return CustomerListResponse(
        items=list(items),
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size) if total else 0,
    )


@router.post("", response_model=CustomerRead, status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerCreate, db: Session = Depends(get_db)) -> Customer:
    ensure_development_agency(db)
    customer = Customer(agency_id=DEVELOPMENT_AGENCY_ID, **payload.model_dump())
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerProfileRead)
def get_customer(customer_id: UUID, db: Session = Depends(get_db)) -> Customer:
    return get_customer_or_404(db, customer_id)


@router.patch("/{customer_id}", response_model=CustomerRead)
def update_customer(customer_id: UUID, payload: CustomerUpdate, db: Session = Depends(get_db)) -> Customer:
    customer = get_customer_or_404(db, customer_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(customer, field, value)

    db.commit()
    db.refresh(customer)
    return customer


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(customer_id: UUID, db: Session = Depends(get_db)) -> Response:
    customer = get_customer_or_404(db, customer_id)
    db.delete(customer)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{customer_id}/documents", response_model=CustomerDocumentRead, status_code=status.HTTP_201_CREATED)
def create_customer_document(customer_id: UUID, payload: CustomerDocumentCreate, db: Session = Depends(get_db)) -> CustomerDocument:
    get_customer_or_404(db, customer_id)
    document = CustomerDocument(agency_id=DEVELOPMENT_AGENCY_ID, customer_id=customer_id, **payload.model_dump())
    db.add(document)
    db.commit()
    db.refresh(document)
    return document


@router.patch("/{customer_id}/documents/{document_id}", response_model=CustomerDocumentRead)
def update_customer_document(
    customer_id: UUID,
    document_id: UUID,
    payload: CustomerDocumentUpdate,
    db: Session = Depends(get_db),
) -> CustomerDocument:
    document = get_document_or_404(db, customer_id, document_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(document, field, value)

    db.commit()
    db.refresh(document)
    return document


@router.delete("/{customer_id}/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer_document(customer_id: UUID, document_id: UUID, db: Session = Depends(get_db)) -> Response:
    document = get_document_or_404(db, customer_id, document_id)
    db.delete(document)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{customer_id}/notes", response_model=CustomerNoteRead, status_code=status.HTTP_201_CREATED)
def create_customer_note(customer_id: UUID, payload: CustomerNoteCreate, db: Session = Depends(get_db)) -> CustomerNote:
    get_customer_or_404(db, customer_id)
    note = CustomerNote(agency_id=DEVELOPMENT_AGENCY_ID, customer_id=customer_id, body=payload.body)
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.patch("/{customer_id}/notes/{note_id}", response_model=CustomerNoteRead)
def update_customer_note(
    customer_id: UUID,
    note_id: UUID,
    payload: CustomerNoteUpdate,
    db: Session = Depends(get_db),
) -> CustomerNote:
    note = get_note_or_404(db, customer_id, note_id)
    note.body = payload.body
    db.commit()
    db.refresh(note)
    return note


@router.delete("/{customer_id}/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer_note(customer_id: UUID, note_id: UUID, db: Session = Depends(get_db)) -> Response:
    note = get_note_or_404(db, customer_id, note_id)
    db.delete(note)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
