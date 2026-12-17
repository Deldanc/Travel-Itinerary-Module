"""supplier management

Revision ID: 202606230003
Revises: 202606230002
Create Date: 2026-06-23
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202606230003"
down_revision: Union[str, None] = "202606230002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

supplier_type = postgresql.ENUM("hotel", "activity", "transport", "guide", "restaurant", "other", name="supplier_type", create_type=False)
ledger_entry_type = postgresql.ENUM("debit", "credit", name="ledger_entry_type", create_type=False)


def upgrade() -> None:
    bind = op.get_bind()
    supplier_type.create(bind, checkfirst=True)
    ledger_entry_type.create(bind, checkfirst=True)

    op.create_table(
        "suppliers",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("type", supplier_type, nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("website", sa.Text(), nullable=True),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("destination", sa.Text(), nullable=True),
        sa.Column("payment_terms", sa.Text(), nullable=True),
        sa.Column("tax_id", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "supplier_contacts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("supplier_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("full_name", sa.Text(), nullable=False),
        sa.Column("role", sa.Text(), nullable=True),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("is_primary", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "supplier_ledger_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("supplier_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("entry_type", ledger_entry_type, nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("currency", sa.CHAR(3), nullable=False, server_default=sa.text("'USD'")),
        sa.Column("memo", sa.Text(), nullable=True),
        sa.Column("reference", sa.Text(), nullable=True),
        sa.Column("posted_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_index("idx_suppliers_agency_type", "suppliers", ["agency_id", "type"])
    op.create_index("idx_suppliers_agency_active", "suppliers", ["agency_id", "is_active"])
    op.create_index("idx_suppliers_destination", "suppliers", ["agency_id", "destination"])
    op.create_index(
        "idx_suppliers_search",
        "suppliers",
        ["name", "email", "phone", "destination"],
        postgresql_using="gin",
        postgresql_ops={
            "name": "gin_trgm_ops",
            "email": "gin_trgm_ops",
            "phone": "gin_trgm_ops",
            "destination": "gin_trgm_ops",
        },
    )
    op.create_index("idx_supplier_contacts_supplier", "supplier_contacts", ["agency_id", "supplier_id"])
    op.create_index("idx_supplier_ledger_supplier", "supplier_ledger_entries", ["agency_id", "supplier_id", sa.text("posted_at DESC")])


def downgrade() -> None:
    op.drop_index("idx_supplier_ledger_supplier", table_name="supplier_ledger_entries")
    op.drop_index("idx_supplier_contacts_supplier", table_name="supplier_contacts")
    op.drop_index("idx_suppliers_search", table_name="suppliers")
    op.drop_index("idx_suppliers_destination", table_name="suppliers")
    op.drop_index("idx_suppliers_agency_active", table_name="suppliers")
    op.drop_index("idx_suppliers_agency_type", table_name="suppliers")
    op.drop_table("supplier_ledger_entries")
    op.drop_table("supplier_contacts")
    op.drop_table("suppliers")
    ledger_entry_type.drop(op.get_bind(), checkfirst=True)
    supplier_type.drop(op.get_bind(), checkfirst=True)
