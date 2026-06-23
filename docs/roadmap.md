# Implementation Roadmap

## Phase 0: Foundation

- Monorepo, Docker, CI, environment strategy.
- PostgreSQL schema and Alembic baseline.
- Auth provider integration.
- Tenant and RBAC middleware.
- Design system shell.

## Phase 1: CRM

- Leads, customers, notes, follow-ups, assignment.
- Pipeline board.
- Lead analytics.
- AI lead extraction from free text.

## Phase 2: Itinerary and Quotation

- Day-wise itinerary builder.
- Hotel, activity, transfer, flight, meal, note item types.
- AI itinerary generator.
- Quotation builder with taxes, markups, inclusions, exclusions, terms.
- PDF export and share links.

## Phase 3: Booking and Accounting

- Booking lifecycle.
- Invoices, receipts, dues, customer ledger.
- Supplier ledger and payables.
- Payment provider integration.

## Phase 4: Operations

- Tour calendar.
- Arrivals, departures, check-ins.
- Driver and vehicle assignments.
- Vouchers and operational task tracking.

## Phase 5: Customer and Supplier Portals

- `/trip/{bookingId}` customer portal.
- Document downloads, payment, chat.
- Supplier views for contracts, rates, and payments.

## Phase 6: AI Expansion

- Cost optimizer.
- Upsell recommendations.
- Quotation rewriting.
- Passport and visa OCR.
- AI quality feedback loop.

## Phase 7: White Label SaaS

- Custom domains.
- Agency branding.
- Theme tokens.
- Usage metering and subscription billing.

## Phase 8: Enterprise Readiness

- Audit exports.
- Advanced permissions.
- Webhooks.
- Data retention policies.
- SOC 2 preparation.
