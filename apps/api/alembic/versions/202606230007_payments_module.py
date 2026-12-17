"""payments module

Revision ID: 202606230007
Revises: 202606230006
Create Date: 2026-06-23
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202606230007"
down_revision: Union[str, None] = "202606230006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    invoice_status = postgresql.ENUM("draft", "issued", "partially_paid", "paid", "void", "overdue", name="invoice_status", create_type=False)
    payment_status = postgresql.ENUM("pending", "succeeded", "failed", "refunded", name="payment_status", create_type=False)
    payment_method = postgresql.ENUM("cash", "bank_transfer", "card", "stripe", "other", name="payment_method", create_type=False)
    customer_ledger_type = postgresql.ENUM("invoice", "payment", "adjustment", "refund", name="customer_ledger_entry_type", create_type=False)
    invoice_status.create(op.get_bind(), checkfirst=True)
    payment_status.create(op.get_bind(), checkfirst=True)
    payment_method.create(op.get_bind(), checkfirst=True)
    customer_ledger_type.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "invoices",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("quotation_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("quotations.id", ondelete="SET NULL"), nullable=True),
        sa.Column("invoice_number", sa.Text(), nullable=False),
        sa.Column("status", invoice_status, nullable=False, server_default=sa.text("'draft'")),
        sa.Column("currency", sa.CHAR(3), nullable=False, server_default=sa.text("'USD'")),
        sa.Column("subtotal", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("tax_total", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("discount_total", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("total_amount", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("amount_paid", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("balance_due", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("issued_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("stripe_checkout_session_id", sa.Text(), nullable=True),
        sa.Column("stripe_payment_intent_id", sa.Text(), nullable=True),
        sa.Column("stripe_checkout_url", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("agency_id", "invoice_number", name="uq_invoices_agency_invoice_number"),
        sa.CheckConstraint("subtotal >= 0", name="ck_invoices_subtotal_non_negative"),
        sa.CheckConstraint("tax_total >= 0", name="ck_invoices_tax_non_negative"),
        sa.CheckConstraint("discount_total >= 0", name="ck_invoices_discount_non_negative"),
        sa.CheckConstraint("total_amount >= 0", name="ck_invoices_total_non_negative"),
        sa.CheckConstraint("amount_paid >= 0", name="ck_invoices_paid_non_negative"),
        sa.CheckConstraint("balance_due >= 0", name="ck_invoices_balance_non_negative"),
    )

    op.create_table(
        "invoice_line_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("quantity", sa.Numeric(10, 2), nullable=False, server_default="1"),
        sa.Column("unit_price", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("tax_amount", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("line_total", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.CheckConstraint("quantity > 0", name="ck_invoice_line_items_quantity_positive"),
        sa.CheckConstraint("unit_price >= 0", name="ck_invoice_line_items_unit_price_non_negative"),
        sa.CheckConstraint("tax_amount >= 0", name="ck_invoice_line_items_tax_non_negative"),
        sa.CheckConstraint("line_total >= 0", name="ck_invoice_line_items_total_non_negative"),
    )

    op.create_table(
        "payment_records",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("currency", sa.CHAR(3), nullable=False, server_default=sa.text("'USD'")),
        sa.Column("method", payment_method, nullable=False),
        sa.Column("status", payment_status, nullable=False, server_default=sa.text("'succeeded'")),
        sa.Column("reference", sa.Text(), nullable=True),
        sa.Column("stripe_checkout_session_id", sa.Text(), nullable=True),
        sa.Column("stripe_payment_intent_id", sa.Text(), nullable=True),
        sa.Column("received_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0", name="ck_payment_records_amount_positive"),
    )

    op.create_table(
        "customer_ledger_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("agency_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("invoices.id", ondelete="SET NULL"), nullable=True),
        sa.Column("payment_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("payment_records.id", ondelete="SET NULL"), nullable=True),
        sa.Column("entry_type", customer_ledger_type, nullable=False),
        sa.Column("debit", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("credit", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("currency", sa.CHAR(3), nullable=False, server_default=sa.text("'USD'")),
        sa.Column("memo", sa.Text(), nullable=True),
        sa.Column("posted_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("debit >= 0", name="ck_customer_ledger_debit_non_negative"),
        sa.CheckConstraint("credit >= 0", name="ck_customer_ledger_credit_non_negative"),
        sa.CheckConstraint("(debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0)", name="ck_customer_ledger_single_sided"),
    )

    op.create_index("idx_invoices_agency_status", "invoices", ["agency_id", "status"])
    op.create_index("idx_invoices_customer", "invoices", ["agency_id", "customer_id", "created_at"])
    op.create_index("idx_invoice_line_items_invoice", "invoice_line_items", ["agency_id", "invoice_id", "position"])
    op.create_index("idx_payment_records_invoice", "payment_records", ["agency_id", "invoice_id", "created_at"])
    op.create_index("idx_payment_records_customer", "payment_records", ["agency_id", "customer_id", "created_at"])
    op.create_index("idx_customer_ledger_customer", "customer_ledger_entries", ["agency_id", "customer_id", "posted_at"])


def downgrade() -> None:
    op.drop_index("idx_customer_ledger_customer", table_name="customer_ledger_entries")
    op.drop_index("idx_payment_records_customer", table_name="payment_records")
    op.drop_index("idx_payment_records_invoice", table_name="payment_records")
    op.drop_index("idx_invoice_line_items_invoice", table_name="invoice_line_items")
    op.drop_index("idx_invoices_customer", table_name="invoices")
    op.drop_index("idx_invoices_agency_status", table_name="invoices")
    op.drop_table("customer_ledger_entries")
    op.drop_table("payment_records")
    op.drop_table("invoice_line_items")
    op.drop_table("invoices")
    postgresql.ENUM(name="customer_ledger_entry_type").drop(op.get_bind(), checkfirst=True)
    postgresql.ENUM(name="payment_method").drop(op.get_bind(), checkfirst=True)
    postgresql.ENUM(name="payment_status").drop(op.get_bind(), checkfirst=True)
    postgresql.ENUM(name="invoice_status").drop(op.get_bind(), checkfirst=True)
