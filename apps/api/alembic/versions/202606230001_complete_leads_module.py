"""complete leads module

Revision ID: 202606230001
Revises:
Create Date: 2026-06-23
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202606230001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

lead_stage = postgresql.ENUM(
    "new",
    "contacted",
    "follow_up",
    "quotation_sent",
    "negotiation",
    "won",
    "lost",
    name="lead_stage",
    create_type=False,
)


def upgrade() -> None:
    bind = op.get_bind()
    op.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto")
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    lead_stage.create(bind, checkfirst=True)

    op.create_table(
        "agencies",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("slug", sa.Text(), nullable=False, unique=True),
        sa.Column("logo_url", sa.Text(), nullable=True),
        sa.Column("brand_color", sa.Text(), nullable=False, server_default=sa.text("'#2563eb'")),
        sa.Column("timezone", sa.Text(), nullable=False, server_default=sa.text("'UTC'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("external_auth_id", sa.Text(), nullable=True, unique=True),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("full_name", sa.Text(), nullable=False),
        sa.Column("avatar_url", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("agency_id", "email", name="uq_users_agency_email"),
    )

    op.create_table(
        "lead_sources",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("channel", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("agency_id", "name", name="uq_lead_sources_agency_name"),
    )

    op.create_table(
        "customers",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("full_name", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "leads",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("lead_sources.id", ondelete="SET NULL"), nullable=True),
        sa.Column("assigned_to_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("stage", lead_stage, nullable=False, server_default=sa.text("'new'")),
        sa.Column("full_name", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("destination", sa.Text(), nullable=True),
        sa.Column("travel_start_date", sa.Date(), nullable=True),
        sa.Column("travel_end_date", sa.Date(), nullable=True),
        sa.Column("budget_amount", sa.Numeric(12, 2), nullable=True),
        sa.Column("budget_currency", sa.CHAR(3), nullable=False, server_default=sa.text("'USD'")),
        sa.Column("traveler_count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("travel_style", sa.Text(), nullable=True),
        sa.Column("raw_message", sa.Text(), nullable=True),
        sa.Column("ai_confidence", sa.Numeric(5, 4), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("traveler_count > 0", name="ck_leads_traveler_count_positive"),
    )

    op.create_index("idx_users_agency", "users", ["agency_id"])
    op.create_index("idx_lead_sources_agency", "lead_sources", ["agency_id"])
    op.create_index("idx_customers_agency", "customers", ["agency_id"])
    op.create_index("idx_leads_agency_stage", "leads", ["agency_id", "stage"])
    op.create_index("idx_leads_agency_assignee", "leads", ["agency_id", "assigned_to_user_id"])
    op.execute("CREATE INDEX idx_leads_created_at ON leads (agency_id, created_at DESC)")
    op.create_index(
        "idx_leads_search",
        "leads",
        ["full_name", "email", "phone", "destination"],
        postgresql_using="gin",
        postgresql_ops={
            "full_name": "gin_trgm_ops",
            "email": "gin_trgm_ops",
            "phone": "gin_trgm_ops",
            "destination": "gin_trgm_ops",
        },
    )

    op.execute(
        """
        INSERT INTO agencies (id, name, slug)
        VALUES ('00000000-0000-0000-0000-000000000001', 'Demo Travel Co', 'demo-travel-co')
        ON CONFLICT (slug) DO NOTHING
        """
    )


def downgrade() -> None:
    op.drop_index("idx_leads_search", table_name="leads")
    op.drop_index("idx_leads_created_at", table_name="leads")
    op.drop_index("idx_leads_agency_assignee", table_name="leads")
    op.drop_index("idx_leads_agency_stage", table_name="leads")
    op.drop_index("idx_customers_agency", table_name="customers")
    op.drop_index("idx_lead_sources_agency", table_name="lead_sources")
    op.drop_index("idx_users_agency", table_name="users")
    op.drop_table("leads")
    op.drop_table("customers")
    op.drop_table("lead_sources")
    op.drop_table("users")
    op.drop_table("agencies")
    lead_stage.drop(op.get_bind(), checkfirst=True)
