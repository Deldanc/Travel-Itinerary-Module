"""customers module

Revision ID: 202606230002
Revises: 202606230001
Create Date: 2026-06-23
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202606230002"
down_revision: Union[str, None] = "202606230001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("customers", sa.Column("nationality", sa.Text(), nullable=True))
    op.add_column("customers", sa.Column("date_of_birth", sa.Date(), nullable=True))
    op.add_column("customers", sa.Column("passport_number", sa.Text(), nullable=True))
    op.add_column("customers", sa.Column("tags", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")))

    op.create_table(
        "customer_documents",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("document_type", sa.Text(), nullable=False),
        sa.Column("storage_key", sa.Text(), nullable=False),
        sa.Column("file_name", sa.Text(), nullable=False),
        sa.Column("expires_at", sa.Date(), nullable=True),
        sa.Column("parsed_data", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "customer_notes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("author_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_index("idx_customers_search", "customers", ["full_name", "email", "phone", "nationality"], postgresql_using="gin", postgresql_ops={
        "full_name": "gin_trgm_ops",
        "email": "gin_trgm_ops",
        "phone": "gin_trgm_ops",
        "nationality": "gin_trgm_ops",
    })
    op.create_index("idx_customers_nationality", "customers", ["agency_id", "nationality"])
    op.create_index("idx_customer_documents_customer", "customer_documents", ["agency_id", "customer_id"])
    op.create_index("idx_customer_notes_customer", "customer_notes", ["agency_id", "customer_id", sa.text("created_at DESC")])


def downgrade() -> None:
    op.drop_index("idx_customer_notes_customer", table_name="customer_notes")
    op.drop_index("idx_customer_documents_customer", table_name="customer_documents")
    op.drop_index("idx_customers_nationality", table_name="customers")
    op.drop_index("idx_customers_search", table_name="customers")
    op.drop_table("customer_notes")
    op.drop_table("customer_documents")
    op.drop_column("customers", "tags")
    op.drop_column("customers", "passport_number")
    op.drop_column("customers", "date_of_birth")
    op.drop_column("customers", "nationality")
