"""customer and enquiry business fields

Revision ID: 202607100001
Revises: 4ade74e68e0c
Create Date: 2026-07-10
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "202607100001"
down_revision = "4ade74e68e0c"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TYPE lead_stage ADD VALUE IF NOT EXISTS 'confirmed'")
    op.execute("ALTER TYPE lead_stage ADD VALUE IF NOT EXISTS 'completed'")

    op.add_column("customers", sa.Column("age", sa.Integer(), nullable=True))
    op.add_column("customers", sa.Column("gender", sa.Text(), nullable=True))
    op.add_column("customers", sa.Column("address", sa.Text(), nullable=True))
    op.add_column("customers", sa.Column("emergency_contact_name", sa.Text(), nullable=True))
    op.add_column("customers", sa.Column("emergency_contact_phone", sa.Text(), nullable=True))
    op.add_column("customers", sa.Column("preferences", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")))

    op.add_column("leads", sa.Column("days", sa.Integer(), nullable=True))
    op.add_column("leads", sa.Column("adults", sa.Integer(), nullable=False, server_default="1"))
    op.add_column("leads", sa.Column("children", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("leads", sa.Column("comments", sa.Text(), nullable=True))
    op.create_check_constraint("ck_leads_days_positive", "leads", "days IS NULL OR days > 0")
    op.create_check_constraint("ck_leads_adults_non_negative", "leads", "adults >= 0")
    op.create_check_constraint("ck_leads_children_non_negative", "leads", "children >= 0")

    op.alter_column("customers", "preferences", server_default=None)
    op.alter_column("leads", "adults", server_default=None)
    op.alter_column("leads", "children", server_default=None)


def downgrade() -> None:
    op.drop_constraint("ck_leads_children_non_negative", "leads", type_="check")
    op.drop_constraint("ck_leads_adults_non_negative", "leads", type_="check")
    op.drop_constraint("ck_leads_days_positive", "leads", type_="check")
    op.drop_column("leads", "comments")
    op.drop_column("leads", "children")
    op.drop_column("leads", "adults")
    op.drop_column("leads", "days")

    op.drop_column("customers", "preferences")
    op.drop_column("customers", "emergency_contact_phone")
    op.drop_column("customers", "emergency_contact_name")
    op.drop_column("customers", "address")
    op.drop_column("customers", "gender")
    op.drop_column("customers", "age")
