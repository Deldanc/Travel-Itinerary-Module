# API Specification

Base path: `/api/v1`

Auth is expected to be provided by Clerk or Auth.js in production. The API layer receives a verified user and agency context, then applies RBAC and tenant filters.

## Authentication and Me

| Method | Path | Description |
| --- | --- | --- |
| GET | `/me` | Current user, agency memberships, roles, permissions |
| POST | `/auth/session` | Exchange identity provider token for API session metadata |

## CRM

| Method | Path | Description |
| --- | --- | --- |
| GET | `/leads` | List leads with stage, assignee, source, search filters |
| POST | `/leads` | Create lead manually |
| GET | `/leads/{lead_id}` | Lead detail |
| PATCH | `/leads/{lead_id}` | Update lead fields or stage |
| POST | `/leads/{lead_id}/assign` | Assign lead to sales user |
| POST | `/leads/{lead_id}/notes` | Add lead note |
| POST | `/leads/{lead_id}/follow-ups` | Schedule follow-up |
| POST | `/leads/{lead_id}/convert` | Convert lead to customer and optional booking |
| GET | `/customers` | List customers |
| POST | `/customers` | Create customer |
| GET | `/customers/{customer_id}` | Customer profile, documents, travel history |

## AI

| Method | Path | Description |
| --- | --- | --- |
| POST | `/ai/leads/extract` | Extract destination, dates, budget, travelers from free text |
| POST | `/ai/itineraries/generate` | Generate editable day-wise itinerary |
| POST | `/ai/quotations/rewrite` | Rewrite quotation text |
| POST | `/ai/cost-optimizer` | Suggest margin and supplier alternatives |
| POST | `/ai/documents/parse` | Passport or visa OCR job |
| GET | `/ai/jobs/{job_id}` | AI job status and result |

## Itineraries

| Method | Path | Description |
| --- | --- | --- |
| GET | `/itineraries` | List itineraries |
| POST | `/itineraries` | Create itinerary |
| GET | `/itineraries/{itinerary_id}` | Full editable itinerary |
| PATCH | `/itineraries/{itinerary_id}` | Update metadata |
| POST | `/itineraries/{itinerary_id}/days` | Add day |
| PATCH | `/itinerary-days/{day_id}/reorder` | Reorder day items |
| POST | `/itinerary-days/{day_id}/items` | Add hotel, activity, transfer, flight, meal, note |
| POST | `/itineraries/{itinerary_id}/pdf` | Generate printable PDF |

## Quotations and Bookings

| Method | Path | Description |
| --- | --- | --- |
| POST | `/quotations` | Create quotation |
| GET | `/quotations/{quotation_id}` | Quotation detail |
| POST | `/quotations/{quotation_id}/share` | Generate share link |
| POST | `/quotations/{quotation_id}/pdf` | Generate PDF |
| POST | `/bookings` | Create booking |
| GET | `/bookings` | List bookings |
| GET | `/bookings/{booking_id}` | Booking detail |
| PATCH | `/bookings/{booking_id}/status` | Pending, confirmed, completed, cancelled |

## Suppliers, Hotels, Transport

| Method | Path | Description |
| --- | --- | --- |
| GET | `/suppliers` | List suppliers |
| POST | `/suppliers` | Create supplier |
| GET | `/hotels` | Hotel database |
| POST | `/hotels` | Create hotel |
| POST | `/hotels/{hotel_id}/rates` | Add seasonal rates |
| GET | `/transport/vehicles` | List vehicles |
| POST | `/transport/assignments` | Assign driver and vehicle |

## Accounting

| Method | Path | Description |
| --- | --- | --- |
| GET | `/invoices` | List invoices |
| POST | `/invoices` | Create invoice |
| POST | `/payments` | Record payment |
| GET | `/ledgers/customers/{customer_id}` | Customer ledger |
| GET | `/ledgers/suppliers/{supplier_id}` | Supplier ledger |

## Customer Portal

| Method | Path | Description |
| --- | --- | --- |
| GET | `/portal/trips/{booking_id}` | Public or authenticated trip view |
| GET | `/portal/trips/{booking_id}/documents` | Trip documents and vouchers |
| POST | `/portal/trips/{booking_id}/payments` | Start payment |
| POST | `/portal/trips/{booking_id}/messages` | Chat with agent |
