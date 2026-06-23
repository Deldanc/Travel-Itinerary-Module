# User Flows

## Lead to Booking

1. Lead arrives from website, WhatsApp, or manual entry.
2. AI extracts destination, dates, budget, traveler count, and intent.
3. Sales user reviews and assigns lead.
4. Follow-ups and notes are logged.
5. Sales creates AI-assisted itinerary.
6. Sales generates quotation with markups, taxes, inclusions, exclusions, and terms.
7. Customer accepts quotation.
8. Lead converts to customer and booking.
9. Invoice is issued and payment link is shared.
10. Operations prepares vouchers, drivers, hotels, and daily tasks.

## AI Itinerary Generation

1. User enters destination, dates, budget, traveler count, and travel style.
2. API creates an AI job.
3. Worker generates a day-wise itinerary with hotels, activities, transfers, and estimated costs.
4. User reviews generated content.
5. User edits itinerary manually through drag-and-drop builder.
6. Final itinerary is shared through customer portal or exported to PDF.

## Customer Portal

1. Customer opens `/trip/{bookingId}`.
2. Customer views interactive itinerary.
3. Customer downloads documents and vouchers.
4. Customer pays outstanding dues.
5. Customer chats with assigned agent.

## Operations Day

1. Operations opens tour calendar.
2. Filters today by arrivals, departures, hotel check-ins, and driver assignments.
3. Assigns or updates drivers and vehicles.
4. Marks tasks complete.
5. Exceptions are escalated to sales or accounts.
