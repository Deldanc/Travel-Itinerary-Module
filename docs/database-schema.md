# Database Schema

The schema below targets PostgreSQL and is implemented in `infra/postgres-init.sql`. It starts with 38 tables across tenancy, RBAC, CRM, itinerary, suppliers, finance, operations, AI, integrations, white label, and auditability.

## Table Groups

Tenancy and access:

- agencies
- agency_domains
- users
- roles
- permissions
- role_permissions
- user_roles
- sessions

CRM:

- lead_sources
- leads
- lead_notes
- follow_ups
- customers
- customer_documents
- communications

Travel inventory and suppliers:

- suppliers
- supplier_contracts
- hotels
- hotel_room_types
- hotel_seasonal_rates
- vehicles
- drivers

Itinerary and quotations:

- itineraries
- itinerary_days
- itinerary_items
- itinerary_attachments
- quotations
- quotation_line_items

Bookings and finance:

- bookings
- invoices
- invoice_line_items
- payments
- receipts
- ledger_entries

Operations:

- tour_operations
- operation_tasks

AI and integrations:

- ai_jobs
- ai_suggestions
- whatsapp_messages
- notifications
- audit_logs

## Important Indexing Strategy

- All tenant-owned tables index `agency_id`.
- Pipeline views index `(agency_id, stage)` and `(agency_id, assigned_to_user_id)`.
- Calendar views index date fields such as `start_date`, `due_at`, `arrival_at`, and `departure_at`.
- Financial ledgers index `(agency_id, customer_id)` and `(agency_id, supplier_id)`.
- Audit logs index `(agency_id, entity_type, entity_id)` and `created_at`.

## ER Overview

```mermaid
erDiagram
  AGENCIES ||--o{ USERS : owns
  AGENCIES ||--o{ LEADS : receives
  LEADS ||--o{ LEAD_NOTES : has
  LEADS ||--o{ FOLLOW_UPS : has
  LEADS }o--|| CUSTOMERS : converts_to
  CUSTOMERS ||--o{ BOOKINGS : books
  BOOKINGS ||--o{ ITINERARIES : includes
  ITINERARIES ||--o{ ITINERARY_DAYS : has
  ITINERARY_DAYS ||--o{ ITINERARY_ITEMS : contains
  ITINERARIES ||--o{ QUOTATIONS : priced_by
  QUOTATIONS ||--o{ QUOTATION_LINE_ITEMS : has
  BOOKINGS ||--o{ INVOICES : bills
  INVOICES ||--o{ PAYMENTS : paid_by
  SUPPLIERS ||--o{ SUPPLIER_CONTRACTS : signs
  SUPPLIERS ||--o{ LEDGER_ENTRIES : posts
  AGENCIES ||--o{ AI_JOBS : runs
  BOOKINGS ||--o{ TOUR_OPERATIONS : operates
```
