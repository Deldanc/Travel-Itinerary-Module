# Frontend Page Structure

Next.js App Router layout:

```text
app/
  layout.tsx
  page.tsx
  dashboard/
    page.tsx
  crm/
    leads/page.tsx
    customers/page.tsx
  itineraries/
    page.tsx
    [id]/page.tsx
  quotations/
    page.tsx
  bookings/
    page.tsx
  operations/
    page.tsx
  accounting/
    page.tsx
  suppliers/
    page.tsx
  hotels/
    page.tsx
  reports/
    page.tsx
  settings/
    roles/page.tsx
    white-label/page.tsx
  trip/
    [bookingId]/page.tsx
```

## Primary Screens

- Dashboard: revenue, lead conversion, upcoming departures, AI workload, operational alerts.
- CRM pipeline: kanban by lead stage, filters, assignment, notes, follow-ups.
- Lead detail: extracted travel intent, timeline, quote and itinerary actions.
- Itinerary builder: day rail, draggable cards, cost drawer, preview toggle.
- Quotation builder: pricing table, markups, taxes, terms, PDF preview.
- Booking detail: status, travelers, payment summary, vouchers, operations tasks.
- Tour operations: arrivals, departures, check-ins, driver assignment board.
- Customer portal: itinerary, documents, payment, vouchers, agent chat.

## Design System

- Radius: 8px by default.
- Color: neutral enterprise palette with one brand accent.
- Density: dashboard-first, scannable tables and cards.
- Motion: subtle panel transitions, hover states, and drag feedback.
- Modes: first-class light and dark mode through CSS variables.
