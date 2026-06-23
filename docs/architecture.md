# VoyageOS Architecture

## Product Thesis

VoyageOS is a multi-tenant travel operating system that manages the complete agency workflow:

Lead -> Customer -> Itinerary -> Quotation -> Booking -> Payment -> Operations -> Reporting.

The platform is AI-first, but not AI-dependent. Every AI output is editable, auditable, and tied to structured business objects.

## System Components

| Component | Responsibility |
| --- | --- |
| Next.js web app | Staff dashboard, customer portal, supplier portal, admin console |
| FastAPI backend | REST API, RBAC enforcement, orchestration, AI adapters |
| PostgreSQL | Source of truth for tenants, CRM, inventory, finance, operations |
| Redis | Caching, queues, rate limits, idempotency windows |
| Object storage | Documents, passports, vouchers, itinerary PDFs, supplier contracts |
| Worker service | AI extraction, PDF generation, OCR, reminders, integrations |
| WhatsApp adapter | Lead capture, quotation sharing, follow-ups, payment reminders |

## Tenancy

Every business record belongs to an `agency_id`. The API resolves tenant context from authenticated organization membership and optional custom domain mapping. Cross-tenant access is blocked at the query policy layer and backed by composite indexes on `agency_id`.

## RBAC

Roles:

- Super Admin
- Admin
- Sales Team
- Operations Team
- Accounts Team
- Supplier
- Customer

Permissions are stored as normalized `permissions` and assigned through `role_permissions`. User permissions are the union of their agency role assignments.

## Core Domains

### CRM

Leads capture source, stage, assignee, travel intent, budget, destination, dates, follow-ups, and communication history. Won leads convert to customers and bookings.

### Itinerary

Itineraries are day-wise plans containing hotels, activities, transfers, flights, meals, notes, attachments, and cost lines. The builder should use drag-and-drop on the frontend and persist ordered itinerary items server-side.

### AI

AI jobs are asynchronous. Inputs and outputs are stored for auditability, with human approval metadata where needed. Early AI workflows:

- Lead extraction from WhatsApp or website text.
- Itinerary generation from destination, dates, budget, traveler count, and style.
- Quotation rewrite.
- Cost optimization.
- Passport and visa OCR.

### Finance

Invoices, receipts, payment allocations, ledgers, supplier payables, tax lines, and outstanding dues are first-class records. Payments are linked to bookings and optionally synchronized to a payment provider.

### Operations

The operations dashboard is calendar-led: arrivals, departures, hotel check-ins, driver assignments, vouchers, and day-by-day trip tasks.

## Deployment

Recommended production topology:

- Frontend: Vercel.
- Backend: Railway, Render, AWS ECS, or Fly.io.
- Database: Managed PostgreSQL with PITR.
- Redis: Managed Redis.
- Storage: Cloudflare R2 or AWS S3.
- Background jobs: API-adjacent worker deployment.
- Observability: OpenTelemetry, Sentry, structured JSON logs.

## Security

- JWT/session verification at the API edge.
- Tenant-scoped queries.
- Signed URLs for private documents.
- Audit logs for sensitive mutations.
- PII encryption strategy for passport and visa fields.
- Rate limits on AI, auth, public lead capture, and WhatsApp webhooks.
- Idempotency keys for payment and webhook endpoints.
