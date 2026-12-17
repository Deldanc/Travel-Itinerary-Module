"""quotation builder

Revision ID: 202606230006
Revises: 202606230005
Create Date: 2026-06-23
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202606230006"
down_revision: Union[str, None] = "202606230005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "quotations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("itinerary_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("itineraries.id", ondelete="SET NULL"), nullable=True),
        sa.Column("lead_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("leads.id", ondelete="SET NULL"), nullable=True),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("quote_number", sa.Text(), nullable=False),
        sa.Column("currency", sa.CHAR(3), nullable=False, server_default=sa.text("'USD'")),
        sa.Column("hotel_markup_percent", sa.Numeric(6, 3), nullable=False, server_default="0"),
        sa.Column("transport_markup_percent", sa.Numeric(6, 3), nullable=False, server_default="0"),
        sa.Column("activity_markup_percent", sa.Numeric(6, 3), nullable=False, server_default="0"),
        sa.Column("default_markup_percent", sa.Numeric(6, 3), nullable=False, server_default="0"),
        sa.Column("gst_percent", sa.Numeric(6, 3), nullable=False, server_default="0"),
        sa.Column("discount_amount", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("subtotal", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("markup_total", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("tax_total", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("grand_total", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("inclusions", sa.Text(), nullable=True),
        sa.Column("exclusions", sa.Text(), nullable=True),
        sa.Column("terms", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), nullable=False, server_default=sa.text("'draft'")),
        sa.Column("share_token", sa.Text(), nullable=True, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("agency_id", "quote_number", name="uq_quotations_agency_quote_number"),
        sa.CheckConstraint("discount_amount >= 0", name="ck_quotations_discount_non_negative"),
    )

    op.create_table(
        "quotation_line_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("quotation_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("itinerary_item_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("itinerary_items.id", ondelete="SET NULL"), nullable=True),
        sa.Column("category", sa.Text(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("quantity", sa.Numeric(10, 2), nullable=False, server_default="1"),
        sa.Column("unit_price", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("markup_percent", sa.Numeric(6, 3), nullable=False, server_default="0"),
        sa.Column("markup_amount", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("tax_rate", sa.Numeric(6, 3), nullable=False, server_default="0"),
        sa.Column("tax_amount", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("line_total", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
    )

    op.create_index("idx_quotations_agency_status", "quotations", ["agency_id", "status"])
    op.create_index("idx_quotations_itinerary", "quotations", ["agency_id", "itinerary_id"])
    op.create_index("idx_quotation_line_items_quote", "quotation_line_items", ["agency_id", "quotation_id", "position"])


def downgrade() -> None:
    op.drop_index("idx_quotation_line_items_quote", table_name="quotation_line_items")
    op.drop_index("idx_quotations_itinerary", table_name="quotations")
    op.drop_index("idx_quotations_agency_status", table_name="quotations")
    op.drop_table("quotation_line_items")
    op.drop_table("quotations")
