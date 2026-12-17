from __future__ import annotations

from typing import Optional, Tuple

from fastapi import HTTPException, status

from app.core.config import get_settings
from app.models.lead import User


def ask_copilot(message: str, user: Optional[User] = None) -> Tuple[str, str]:
    settings = get_settings()
    fast_answer = quick_copilot_answer(message)
    if fast_answer:
        return fast_answer, "local-copilot"
    if not settings.openai_api_key:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="OpenAI is not configured")

    from openai import OpenAI, OpenAIError

    role_context = user.role.value if user else "demo_visitor"
    client = OpenAI(api_key=settings.openai_api_key, timeout=min(settings.openai_timeout_seconds, 6), max_retries=0)
    try:
        response = client.responses.create(
            model=settings.openai_model,
            input=[
                {
                    "role": "system",
                    "content": (
                        "You are Voyage AI, an assistant inside a travel ERP/CRM. "
                        "Answer the user's exact question directly. Do not give a generic product overview unless "
                        "the user asks what VoyageOS is. Help with leads, itineraries, quotations, bookings, "
                        "operations, payments, suppliers, reports, and customer portal workflows. "
                        "If the user asks for a workflow, give steps. If they ask for data that is not available, "
                        "say what module/filter to use and what data is required. "
                        f"The current user's role is {role_context}. Do not claim to have performed database "
                        "changes unless a tool/API action was explicitly completed."
                    ),
                },
                {"role": "user", "content": message},
            ],
        )
    except OpenAIError:
        return local_copilot_answer(message), "local-copilot-fallback"

    answer = getattr(response, "output_text", "") or ""
    if not answer.strip():
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="OpenAI returned no copilot response")
    return answer.strip(), settings.openai_model


def quick_copilot_answer(message: str) -> Optional[str]:
    lowered = message.lower()
    if "kashmir" in lowered:
        return (
            "This VoyageOS workspace is currently configured around Ladakh datasets. I can still explain the workflow, "
            "but real hotel, route, vehicle, and package suggestions should come from imported Kashmir data before you sell it."
        )
    if "ladakh" in lowered and "itinerary" in lowered:
        return (
            "For Ladakh, a sensible draft should respect altitude and route order: Leh acclimatization first, then Sham/Leh local, "
            "Nubra via Khardung La, Pangong via Shyok when appropriate, and return to Leh before departure. Use AI Workbench > "
            "Generate Itinerary to create the editable trip with INR costs from the database."
        )
    if "operation" in lowered and ("workflow" in lowered or "work flow" in lowered):
        return (
            "Operations flow: confirm the trip, assign hotel/transport/activity suppliers, collect confirmation numbers, "
            "generate vouchers, verify permits/documents, track arrivals/departures, then close the trip after service completion."
        )
    if "unpaid" in lowered or "outstanding" in lowered or "due" in lowered:
        return (
            "Open Accounting/Payments and filter invoices by pending, partially paid, or overdue. If payment records exist, that page "
            "is the correct source for exact customer names, invoice numbers, due dates, and balances."
        )
    if "move" in lowered and "won" in lowered:
        return "Open the lead in CRM, confirm customer approval, then change the stage to Won. After that, create the trip workspace and payment plan."
    if "supplier" in lowered and ("cost" in lowered or "optimize" in lowered or "margin" in lowered):
        return (
            "Supplier cost optimization means comparing hotel/vehicle/activity supplier rates, checking route convenience, "
            "avoiding unnecessary backtracking, and applying markup only after supplier cost is finalized."
        )
    if "create" in lowered and ("quote" in lowered or "quotation" in lowered):
        return "Open a trip workspace, add hotel, transport, activity, meal, guide, and flight rows, then use Pricing to apply margin, GST, discount, and generate the quote."
    if "how" in lowered and ("use" in lowered or "work" in lowered):
        return "Start with a lead, qualify the enquiry, create a trip workspace, add itinerary services, generate a quotation, confirm bookings, track payments, and share the customer portal."
    if "itinerary" in lowered:
        return "For an itinerary, give destination, dates/days, guest count, budget, hotel category, meal plan, vehicle, and guide requirement. AI Workbench can create the editable draft."
    if "quote" in lowered or "quotation" in lowered:
        return "A quotation should pull selected hotel, transport, activity, meal, and guide costs, then apply markup, GST, discount, and profit before PDF/share."
    if "invoice" in lowered or "payment" in lowered:
        return "Payments are tracked through invoices, receipts, outstanding balances, customer ledger, and supplier ledger. Use Accounting for exact amounts."
    if "lead" in lowered or "crm" in lowered:
        return "CRM flow: capture enquiry, parse with AI, score/qualify, assign owner, follow up, generate itinerary/quote, then move to Won only after customer approval."
    return None


def local_copilot_answer(message: str) -> str:
    quick = quick_copilot_answer(message)
    if quick:
        return quick
    return (
        "I can help with travel CRM work: lead parsing, itinerary planning, quotation math, supplier operations, invoices, payments, and reports. "
        "Ask a specific task and include customer/trip details if you want an actionable answer."
    )
