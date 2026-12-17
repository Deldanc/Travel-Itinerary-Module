from __future__ import annotations

from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional, Tuple
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.api.v1.crm import DEVELOPMENT_AGENCY_ID, ensure_development_agency
from app.core.config import get_settings
from app.models.lead import Itinerary, ItineraryDay, ItineraryItem, ItineraryItemType
from app.schemas.ai import GeneratedItineraryPlan, ItineraryGenerationRequest


def generation_prompt(payload: ItineraryGenerationRequest) -> str:
    day_count = (payload.end_date - payload.start_date).days + 1
    return (
        f"Create a realistic Ladakh-first {day_count}-day/{max(day_count - 1, 0)}-night travel itinerary for {payload.destination} from "
        f"{payload.start_date.isoformat()} through {payload.end_date.isoformat()} for "
        f"{payload.traveler_count} traveler(s). The budget reference is "
        f"{payload.budget_currency} {payload.budget_amount} and the travel style is "
        f"{payload.travel_style}. Accommodation category is {payload.accommodation_category}; "
        f"meal plan is {payload.meal_plan}; guide required is {payload.guide_required}; "
        f"vehicle type is {payload.vehicle_type}. Return exactly {day_count} days. Include hotel, activity, "
        "and transfer items. The complete plan must contain at least one item of each type. "
        "Use real Ladakh routes and place names such as Leh, Sham Valley, Nubra, Diskit, Hunder, Pangong, Chang La, and Khardung La when appropriate. "
        "Plan accommodation by proximity and route logic: if the trip moves to a far region, suggest "
        "nearby hotels or camps for that night instead of keeping guests at a distant base. Hotel items "
        "must provide 2-3 options with location, rating/quality signal, budget fit, and convenience reason. "
        "Each hotel item metadata should include stay_area, accommodation_category, selected_hotel if one is recommended, meal_plan, and hotel_options. "
        "Each transfer item metadata should include vehicle_type and route. Include guide metadata when a guide is required. "
        "Include a hotel item on arrival day and on each "
        "day where accommodation is needed. Keep estimated costs realistic, non-negative, and based on standard local costing. "
        "The budget is a ceiling/reference, not an amount to spend exactly, so a sensible itinerary may cost less. Do not include flights unless they are represented as "
        "a transfer. Use concise customer-facing descriptions. Times must be local destination "
        "times or null when flexible."
    )


def generate_and_store_itinerary(db: Session, payload: ItineraryGenerationRequest, agency_id: Optional[UUID] = None) -> Tuple[Itinerary, str]:
    settings = get_settings()
    if is_ladakh_destination(payload.destination) or not settings.openai_api_key:
        plan = fallback_itinerary_plan(payload)
        model_used = "local-ladakh-planner"
    else:
        from openai import OpenAI, OpenAIError

        client = OpenAI(api_key=settings.openai_api_key, timeout=min(settings.openai_timeout_seconds, 4), max_retries=0)
        model_used = settings.openai_model
        try:
            response = client.responses.parse(
                model=settings.openai_model,
                input=[
                    {
                        "role": "system",
                        "content": (
                            "You are a senior travel planner. Produce practical, geographically coherent "
                            "itineraries. Respect the supplied dates, traveler count, style, and budget ceiling/reference. "
                            "VoyageOS is configured here as a Ladakh-focused travel CRM, so use Ladakh route logic "
                            "whenever the requested destination is broad, ambiguous, or Ladakh-related. "
                            "Only output the requested structured itinerary."
                        ),
                    },
                    {"role": "user", "content": generation_prompt(payload)},
                ],
                text_format=GeneratedItineraryPlan,
            )
        except OpenAIError:
            plan = fallback_itinerary_plan(payload)
            model_used = "local-itinerary-fallback"
        else:
            plan = response.output_parsed

    if plan is None:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="OpenAI returned no itinerary")

    expected_days = (payload.end_date - payload.start_date).days + 1
    if len(plan.days) != expected_days:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="OpenAI returned an invalid number of itinerary days")
    generated_types = {item.type.value for day in plan.days for item in day.items}
    if not {"hotel", "activity", "transfer"}.issubset(generated_types):
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="OpenAI returned an incomplete itinerary")

    total_estimated_cost = sum((item.estimated_cost for day in plan.days for item in day.items), Decimal("0"))
    cost_multiplier = Decimal("1")

    target_agency_id = agency_id or DEVELOPMENT_AGENCY_ID
    if agency_id is None:
        ensure_development_agency(db)
    itinerary = Itinerary(
        agency_id=target_agency_id,
        title=plan.title.strip() or f"{payload.destination} itinerary",
        destination=payload.destination.strip(),
        start_date=payload.start_date,
        end_date=payload.end_date,
        traveler_count=payload.traveler_count,
        status="draft",
    )
    for day_index, generated_day in enumerate(plan.days):
        day = ItineraryDay(
            agency_id=target_agency_id,
            day_number=day_index + 1,
            title=generated_day.title.strip() or f"Day {day_index + 1}",
            date=payload.start_date + timedelta(days=day_index),
        )
        for item_index, generated_item in enumerate(generated_day.items):
            day.items.append(
                ItineraryItem(
                    agency_id=target_agency_id,
                    type=ItineraryItemType(generated_item.type.value),
                    position=item_index,
                    title=generated_item.title.strip(),
                    description=generated_item.description.strip(),
                    starts_at=generated_item.starts_at,
                    ends_at=generated_item.ends_at,
                    cost_amount=(generated_item.estimated_cost * cost_multiplier).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP),
                    cost_currency=payload.budget_currency,
                    item_metadata={
                        "ai_generated": True,
                        "generation_model": model_used,
                        "travel_style": payload.travel_style,
                        "budget_estimate": True,
                        "accommodation_category": payload.accommodation_category,
                        "meal_plan": payload.meal_plan,
                        "guide_required": payload.guide_required,
                        "vehicle_type": payload.vehicle_type,
                        **generated_item.metadata,
                    },
                )
            )
        itinerary.days.append(day)

    db.add(itinerary)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(itinerary)
    return itinerary, model_used


DESTINATION_PLANS = {
    "leh ladakh": {
        "title": "Leh Ladakh",
        "days": [
            {
                "title": "Leh arrival and acclimatization",
                "route": "Kushok Bakula Rimpochee Airport pickup",
                "activity": "Shanti Stupa sunset and Leh Market orientation",
                "evening": "Early dinner and acclimatization rest in Leh",
                "stay_area": "Leh town",
                "hotel_options": {
                    "budget": ["Hotel Ladakh Residency", "central Leh, practical 3-star style, good for first-night acclimatization"],
                    "balanced": ["The Bodhi Tree Ladakh", "quiet Leh location, well-reviewed boutique comfort, convenient for monasteries"],
                    "luxury": ["The Grand Dragon Ladakh", "top-rated Leh luxury hotel, reliable service and mountain views"],
                },
            },
            {
                "title": "Leh heritage and monasteries",
                "route": "Leh Palace, Tsemo Castle, Shey and Thiksey circuit",
                "activity": "Thiksey Monastery, Shey Palace and Main Bazaar cafe walk",
                "evening": "Leisure evening in Leh for oxygen-friendly pacing",
                "stay_area": "Leh town",
                "hotel_options": {
                    "budget": ["Hotel Ladakh Residency", "central Leh, keeps transfer time low for palace and market visits"],
                    "balanced": ["The Bodhi Tree Ladakh", "comfortable boutique base near Leh sightseeing routes"],
                    "luxury": ["The Grand Dragon Ladakh", "premium Leh base with strong guest feedback and service consistency"],
                },
            },
            {
                "title": "Sham Valley excursion",
                "route": "Leh to Magnetic Hill, Gurudwara Pathar Sahib and Nimmu",
                "activity": "Indus-Zanskar Sangam near Nimmu and Hall of Fame",
                "evening": "Return to Leh for the night before the high-pass drive",
                "stay_area": "Leh town",
                "hotel_options": {
                    "budget": ["Hotel Ladakh Residency", "Leh base avoids unnecessary relocation after a day excursion"],
                    "balanced": ["The Bodhi Tree Ladakh", "comfortable Leh base before Nubra transfer"],
                    "luxury": ["The Grand Dragon Ladakh", "best-fit Leh luxury option before long mountain routing"],
                },
            },
            {
                "title": "Nubra Valley via Khardung La",
                "route": "Drive from Leh over Khardung La to Nubra Valley",
                "activity": "Diskit Monastery, Maitreya Buddha and Hunder sand dunes",
                "evening": "Stay in Hunder or Diskit to avoid returning 120 km to Leh",
                "stay_area": "Hunder or Diskit, Nubra Valley",
                "hotel_options": {
                    "budget": ["Stone Hedge Ladakh", "Nubra-side stay, practical access to Diskit and Hunder"],
                    "balanced": ["Lchang Nang Retreat", "high-rated Nubra retreat near Sumur, quieter and comfortable"],
                    "luxury": ["The Kyagar Nubra", "premium Nubra stay, better fit for luxury road-trip routing"],
                },
            },
            {
                "title": "Pangong Tso lake route",
                "route": "Nubra to Pangong Tso via Shyok route when road conditions allow",
                "activity": "Pangong Tso viewpoints around Spangmik and Man-Merak side",
                "evening": "Stay near Pangong instead of driving back to Leh the same day",
                "stay_area": "Spangmik or Maan, Pangong Tso",
                "hotel_options": {
                    "budget": ["Pangong Delight Camp", "near lake belt, simple tents suited to budget travelers"],
                    "balanced": ["The Pangong Inn", "convenient lake-area stay with better comfort than basic camps"],
                    "luxury": ["Pangong Sarai", "premium tented camp option with lake proximity"],
                },
            },
            {
                "title": "Return to Leh via Chang La",
                "route": "Pangong to Leh through Chang La",
                "activity": "Photo stops, Hemis or Thiksey add-on if timing allows",
                "evening": "Final Leh evening for shopping and buffer before departure",
                "stay_area": "Leh town",
                "hotel_options": {
                    "budget": ["Hotel Ladakh Residency", "sensible final-night Leh base near airport access"],
                    "balanced": ["The Bodhi Tree Ladakh", "comfortable final-night option for early departure"],
                    "luxury": ["The Grand Dragon Ladakh", "premium final-night Leh stay with reliable transfers"],
                },
            },
        ],
    },
    "kashmir": {
        "title": "Kashmir",
        "days": [
            {"title": "Srinagar arrival", "route": "Srinagar Airport pickup", "activity": "Shikara ride on Dal Lake", "evening": "Boulevard Road walk", "stay_area": "Dal Lake or Boulevard, Srinagar", "hotel_options": {"budget": ["Mascot Houseboats", "Dal Lake stay, classic budget-friendly experience"], "balanced": ["RK Sarovar Portico Srinagar", "comfortable city hotel with easy garden access"], "luxury": ["Vivanta Dal View", "premium hill-view Srinagar stay"]}},
            {"title": "Mughal gardens and old Srinagar", "route": "Nishat Bagh, Shalimar Bagh and Hazratbal circuit", "activity": "Old Srinagar food and bakery trail", "evening": "Dal Lake or Jhelum riverside evening", "stay_area": "Srinagar", "hotel_options": {"budget": ["Mascot Houseboats", "keeps guests close to Dal Lake activities"], "balanced": ["RK Sarovar Portico Srinagar", "good city base for garden and market routing"], "luxury": ["Vivanta Dal View", "luxury Srinagar option with strong views"]}},
            {"title": "Gulmarg snow and gondola", "route": "Drive Srinagar to Gulmarg", "activity": "Gulmarg Gondola Phase 1 area and meadow walk", "evening": "Stay in Gulmarg to avoid late mountain return", "stay_area": "Gulmarg", "hotel_options": {"budget": ["Hotel Highlands Park area guesthouse", "simple stay close to Gulmarg bowl"], "balanced": ["The Vintage Gulmarg", "well-known comfortable Gulmarg hotel"], "luxury": ["The Khyber Himalayan Resort and Spa", "top-rated luxury stay closest to the premium Gulmarg experience"]}},
            {"title": "Pahalgam valley", "route": "Drive via saffron fields and Awantipora ruins", "activity": "Betaab Valley and Lidder River viewpoints", "evening": "Pahalgam market evening", "stay_area": "Pahalgam", "hotel_options": {"budget": ["Hotel Heevan Pahalgam area", "practical valley stay near local market"], "balanced": ["Welcomhotel by ITC Hotels Pine N Peak", "high-quality Pahalgam base with valley access"], "luxury": ["Radisson Golf Resort Pahalgam", "premium resort-style stay near golf course and valley routes"]}},
            {"title": "Return to Srinagar or Sonamarg add-on", "route": "Pahalgam to Srinagar with optional Sonamarg timing check", "activity": "Local shopping or Thajiwas Glacier viewpoint if routed via Sonamarg", "evening": "Final Srinagar stay for airport convenience", "stay_area": "Srinagar", "hotel_options": {"budget": ["Mascot Houseboats", "classic final-night option when flight timing is relaxed"], "balanced": ["RK Sarovar Portico Srinagar", "easy airport-facing city base"], "luxury": ["Vivanta Dal View", "premium final-night Srinagar stay"]}},
        ],
    },
    "bali": {
        "title": "Bali",
        "days": [
            {"title": "Bali arrival and Seminyak", "route": "Ngurah Rai Airport pickup", "activity": "Seminyak beach sunset", "evening": "Easy first-night beach dinner", "stay_area": "Seminyak or Kuta", "hotel_options": {"budget": ["The Anvaya Beach Resort Bali", "airport-friendly south Bali base"], "balanced": ["Courtyard by Marriott Bali Seminyak", "well-rated beach-area convenience"], "luxury": ["The Legian Seminyak", "premium beachfront Seminyak stay"]}},
            {"title": "Ubud culture day", "route": "South Bali to Ubud", "activity": "Ubud Monkey Forest, palace area and Tegalalang rice terrace", "evening": "Stay in Ubud for cafes and next-day Kintamani routing", "stay_area": "Ubud", "hotel_options": {"budget": ["Adiwana Monkey Forest", "central Ubud access without long transfers"], "balanced": ["Maya Ubud Resort", "well-rated nature resort near Ubud sights"], "luxury": ["Four Seasons Resort Bali at Sayan", "top luxury Ubud valley stay"]}},
            {"title": "Kintamani and temples", "route": "Ubud to Kintamani volcano viewpoint", "activity": "Tirta Empul Temple and coffee estate tasting", "evening": "Return to Ubud for shortest practical routing", "stay_area": "Ubud", "hotel_options": {"budget": ["Adiwana Monkey Forest", "keeps costs lower while staying central"], "balanced": ["Maya Ubud Resort", "comfortable base for temple and rice terrace routes"], "luxury": ["Four Seasons Resort Bali at Sayan", "premium Ubud base with strong ratings"]}},
            {"title": "Nusa Penida highlights", "route": "Speedboat from Sanur to Nusa Penida", "activity": "Kelingking Beach, Broken Beach and Angel's Billabong", "evening": "Stay on Nusa Penida if doing a slower island route", "stay_area": "Nusa Penida or Sanur", "hotel_options": {"budget": ["Semabu Hills Hotel Nusa Penida", "island stay reduces rushed transfers"], "balanced": ["Adiwana Warnakali Resort", "well-rated Nusa Penida comfort option"], "luxury": ["Maua Nusa Penida", "premium island stay with better views and service"]}},
            {"title": "Uluwatu coast", "route": "Nusa Penida or Sanur to Uluwatu", "activity": "Padang Padang Beach and Uluwatu Temple sunset", "evening": "Jimbaran seafood dinner area", "stay_area": "Jimbaran or Uluwatu", "hotel_options": {"budget": ["Renaissance Bali Uluwatu area value rooms", "south Bali access for temple and airport"], "balanced": ["Le Meridien Bali Jimbaran", "comfortable final-night base near seafood bay"], "luxury": ["Ayana Resort Bali", "premium Jimbaran cliff resort for final night"]}},
        ],
    },
    "goa": {
        "title": "Goa",
        "days": [
            {"title": "Goa arrival", "route": "Mopa or Dabolim Airport pickup", "activity": "Calangute and Baga beach evening", "evening": "North Goa beach dinner", "stay_area": "Calangute, Candolim or Baga", "hotel_options": {"budget": ["Bloom Hotel Calangute", "cost-effective North Goa base"], "balanced": ["Hyatt Centric Candolim Goa", "well-rated and convenient for North Goa"], "luxury": ["W Goa", "premium Vagator-side resort"]}},
            {"title": "North Goa forts and beaches", "route": "Fort Aguada, Anjuna and Vagator loop", "activity": "Assagao cafe trail and beach time", "evening": "Stay North Goa for nightlife convenience", "stay_area": "Candolim, Anjuna or Vagator", "hotel_options": {"budget": ["Bloom Hotel Calangute", "short transfers to Baga and Candolim"], "balanced": ["Hyatt Centric Candolim Goa", "good location and reliable comfort"], "luxury": ["W Goa", "luxury base near Vagator and Chapora"]}},
            {"title": "Old Goa and Panjim", "route": "Basilica of Bom Jesus and Fontainhas Latin Quarter", "activity": "Panjim cafes and Mandovi river cruise area", "evening": "Shift South/Central if next day is South Goa", "stay_area": "Panjim, Dona Paula or Majorda", "hotel_options": {"budget": ["Ginger Dona Paula", "simple central base for Old Goa and Panjim"], "balanced": ["Taj Cidade de Goa Heritage", "central premium option near Dona Paula"], "luxury": ["Cidade de Goa Horizon", "higher-end central stay with sea access"]}},
            {"title": "South Goa leisure", "route": "Drive to Colva, Palolem or Cabo de Rama", "activity": "South Goa beach leisure and seafood lunch", "evening": "Stay South Goa to avoid late return to North Goa", "stay_area": "Majorda, Colva or Palolem", "hotel_options": {"budget": ["Beleza by the Beach", "good-value South Goa beach access"], "balanced": ["Alila Diwa Goa", "well-rated quiet South Goa resort"], "luxury": ["The St. Regis Goa Resort", "top luxury South Goa resort"]}},
        ],
    },
}


def fallback_itinerary_plan(payload: ItineraryGenerationRequest) -> GeneratedItineraryPlan:
    day_count = (payload.end_date - payload.start_date).days + 1
    daily_budget = (payload.budget_amount / Decimal(day_count)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    template = destination_template(payload.destination)
    preferred_tier = budget_tier(payload.budget_amount, day_count, payload.traveler_count)
    transfer_cost = vehicle_day_rate(payload.vehicle_type)
    hotel_cost = hotel_night_rate(payload.accommodation_category, payload.meal_plan) * Decimal(max((payload.traveler_count + 1) // 2, 1))
    guide_cost = Decimal("2500") if payload.guide_required else Decimal("0")
    activity_cost = max(daily_budget - transfer_cost - hotel_cost - guide_cost, Decimal("800"))
    planned_days = route_days(template, day_count)
    days = []
    for index in range(day_count):
        day_number = index + 1
        day_plan = planned_days[index]
        previous_plan = planned_days[index - 1] if index > 0 else day_plan
        title = day_plan["title"]
        route = day_plan["route"]
        activity = day_plan["activity"]
        evening = day_plan["evening"]
        stay_area = day_plan["stay_area"]
        hotel_options = day_plan["hotel_options"]
        checkout_area = previous_plan["stay_area"]
        checkout_options = previous_plan["hotel_options"]
        if index == 0:
            items = [
                {
                    "type": "transfer",
                    "title": route,
                    "description": f"Private arrival assistance for {payload.traveler_count} traveler(s) and transfer into {template['title']}.",
                    "starts_at": None,
                    "ends_at": None,
                    "estimated_cost": transfer_cost,
                    "metadata": {"vehicle_type": payload.vehicle_type, "route": route},
                },
                {
                    "type": "hotel",
                    "title": f"Stay options near {stay_area}",
                    "description": hotel_options_description(stay_area, hotel_options, preferred_tier),
                    "starts_at": None,
                    "ends_at": None,
                    "estimated_cost": hotel_cost,
                    "metadata": hotel_metadata(stay_area, hotel_options, payload.accommodation_category, payload.meal_plan),
                },
                {
                    "type": "activity",
                    "title": activity,
                    "description": f"{activity}. Evening plan: {evening}. This keeps the day convenient for {payload.traveler_count} traveler(s).",
                    "starts_at": None,
                    "ends_at": None,
                    "estimated_cost": activity_cost + guide_cost,
                    "metadata": guide_metadata(payload.guide_required),
                },
            ]
        elif index == day_count - 1:
            items = [
                {
                    "type": "hotel",
                    "title": f"Checkout from {checkout_area} stay",
                    "description": hotel_options_description(checkout_area, checkout_options, preferred_tier) + " Final breakfast, luggage assistance, and checkout coordination included.",
                    "starts_at": None,
                    "ends_at": None,
                    "estimated_cost": hotel_cost * Decimal("0.55"),
                    "metadata": hotel_metadata(checkout_area, checkout_options, payload.accommodation_category, payload.meal_plan),
                },
                {
                    "type": "activity",
                    "title": evening,
                    "description": f"Flexible final sightseeing or shopping block based on departure timing. Planned around {stay_area} for convenience.",
                    "starts_at": None,
                    "ends_at": None,
                    "estimated_cost": activity_cost + guide_cost,
                    "metadata": guide_metadata(payload.guide_required),
                },
                {
                    "type": "transfer",
                    "title": "Departure transfer",
                    "description": f"Transfer from {checkout_area} through the day's planned route toward the airport, railway station, or onward pickup point. Route is planned to avoid unnecessary backtracking.",
                    "starts_at": None,
                    "ends_at": None,
                    "estimated_cost": transfer_cost + (hotel_cost * Decimal("0.45")),
                    "metadata": {"vehicle_type": payload.vehicle_type, "route": "Departure transfer"},
                },
            ]
        else:
            items = [
                {
                    "type": "hotel",
                    "title": f"Stay options near {stay_area}",
                    "description": hotel_options_description(stay_area, hotel_options, preferred_tier),
                    "starts_at": None,
                    "ends_at": None,
                    "estimated_cost": hotel_cost,
                    "metadata": hotel_metadata(stay_area, hotel_options, payload.accommodation_category, payload.meal_plan),
                },
                {
                    "type": "activity",
                    "title": activity,
                    "description": f"{title}: {activity}. Includes time for meals, photos, and local experiences.",
                    "starts_at": None,
                    "ends_at": None,
                    "estimated_cost": activity_cost + guide_cost,
                    "metadata": guide_metadata(payload.guide_required),
                },
                {
                    "type": "transfer",
                    "title": route,
                    "description": f"Point-to-point transfers for {route.lower()}. Overnight area: {stay_area}.",
                    "starts_at": None,
                    "ends_at": None,
                    "estimated_cost": transfer_cost,
                    "metadata": {"vehicle_type": payload.vehicle_type, "route": route},
                },
            ]
        days.append({"title": f"Day {day_number}: {title}", "items": items})
    return GeneratedItineraryPlan(
        title=f"{template['title']} {day_count}-day {payload.travel_style} itinerary",
        summary=f"Generated with known {template['title']} routes, hotel examples, transfers, and activity areas while the AI provider is unavailable.",
        days=days,
    )


def is_ladakh_destination(destination: str) -> bool:
    normalized = destination.strip().lower()
    if not normalized:
        return True
    ladakh_terms = {
        "ladakh",
        "leh",
        "nubra",
        "hunder",
        "diskit",
        "pangong",
        "hanle",
        "tso moriri",
        "sham valley",
        "kargil",
        "zanskar",
    }
    return any(term in normalized for term in ladakh_terms)


def destination_template(destination: str) -> dict:
    normalized = destination.strip().lower()
    for key, template in DESTINATION_PLANS.items():
        if key in normalized or normalized in key:
            return template
    if not normalized or normalized in {"leh", "ladakh", "nubra", "pangong"}:
        return DESTINATION_PLANS["leh ladakh"]
    return {
        "title": destination.strip().title() or "Custom Destination",
        "days": [
            generic_day(destination, "arrival area", f"{destination} arrival", "Arrival pickup", f"{destination} orientation walk", "Light evening near the hotel"),
            generic_day(destination, "central sightseeing zone", f"{destination} highlights", f"{destination} city viewpoints", f"{destination} signature sightseeing circuit", "Local market and food trail"),
            generic_day(destination, "nature or excursion zone", f"{destination} nature and culture", "Scenic transfer route", "Popular cultural landmark visit", "Leisure evening near the next route"),
            generic_day(destination, "convenient final-night zone", f"{destination} local experiences", "Heritage neighborhood walk", "Known activity or excursion area", "Cafe and shopping time"),
        ],
    }


def route_days(template: dict, day_count: int) -> list[dict]:
    days = template["days"]
    if template["title"] == "Leh Ladakh":
        if day_count <= 3:
            indexes = [0, 1, 5]
        elif day_count == 4:
            indexes = [0, 1, 3, 5]
        elif day_count == 5:
            indexes = [0, 1, 3, 4, 5]
        else:
            indexes = [0, 1, 2, 3, 4, 5]
        selected = [days[index] for index in indexes[:day_count]]
        while len(selected) < day_count:
            selected.append(days[(len(selected) - len(indexes)) % len(days)])
        return selected

    selected = [days[index % len(days)] for index in range(day_count)]
    if day_count > 1 and selected[-1]["stay_area"] == selected[-2]["stay_area"] and "Return" not in selected[-1]["title"]:
        return selected
    return selected


def hotel_options_description(stay_area: str, options: dict, preferred_tier: str) -> str:
    ordered_tiers = ["budget", "balanced", "luxury"]
    parts = []
    for tier in ordered_tiers:
        name, reason = options[tier]
        marker = "recommended for this budget" if tier == preferred_tier else "alternate"
        label = "mid-range" if tier == "balanced" else tier
        parts.append(f"{label}: {name} ({reason}; {marker})")
    return (
        f"Suggested around {stay_area} based on proximity, convenience, expected rating/quality, and budget fit. "
        + " | ".join(parts)
        + ". Final selection should be confirmed against live availability, recent reviews, and supplier rates."
    )


def generic_day(destination: str, stay_area: str, title: str, route: str, activity: str, evening: str) -> dict:
    place = destination.strip().title() or "Destination"
    return {
        "title": title,
        "route": route,
        "activity": activity,
        "evening": evening,
        "stay_area": stay_area,
        "hotel_options": {
            "budget": [f"{place} Comfort Hotel", f"budget-friendly option near {stay_area}"],
            "balanced": [f"{place} Central Resort", f"better comfort and convenience near {stay_area}"],
            "luxury": [f"{place} Grand Hotel", f"premium option near {stay_area} with stronger service expectations"],
        },
    }


def budget_tier(budget: Decimal, day_count: int, traveler_count: int) -> str:
    per_person_per_day = budget / Decimal(max(day_count * traveler_count, 1))
    if per_person_per_day >= Decimal("18000"):
        return "luxury"
    if per_person_per_day >= Decimal("7000"):
        return "balanced"
    return "budget"


def hotel_night_rate(category: str, meal_plan: str) -> Decimal:
    base = {
        "3_star": Decimal("4200"),
        "4_star": Decimal("7800"),
        "5_star": Decimal("14500"),
    }.get(category, Decimal("4200"))
    meal_addon = {
        "EP": Decimal("0"),
        "CP": Decimal("700"),
        "MAP": Decimal("1600"),
        "AP": Decimal("2600"),
    }.get(meal_plan, Decimal("1600"))
    return base + meal_addon


def vehicle_day_rate(vehicle_type: str) -> Decimal:
    return {
        "innova": Decimal("6200"),
        "crysta": Decimal("7800"),
        "xylo": Decimal("6200"),
        "ertiga": Decimal("5200"),
        "eeco_van": Decimal("4300"),
        "tempo_traveller": Decimal("11500"),
        "force_urbania": Decimal("14500"),
    }.get(vehicle_type, Decimal("7200"))


def hotel_metadata(stay_area: str, options: dict, category: str, meal_plan: str) -> dict:
    tier = {"3_star": "budget", "4_star": "balanced", "5_star": "luxury"}.get(category, "budget")
    selected_name = options[tier][0]
    return {
        "stay_area": stay_area,
        "accommodation_category": category,
        "meal_plan": meal_plan,
        "selected_hotel": selected_name,
        "hotel_options": [
            {"category": "3_star", "name": options["budget"][0], "reason": options["budget"][1], "base_rate": "4200"},
            {"category": "4_star", "name": options["balanced"][0], "reason": options["balanced"][1], "base_rate": "7800"},
            {"category": "5_star", "name": options["luxury"][0], "reason": options["luxury"][1], "base_rate": "14500"},
        ],
    }


def guide_metadata(required: bool) -> dict:
    if not required:
        return {"guide_required": False}
    return {
        "guide_required": True,
        "guide_name": "Local Ladakh guide to be assigned",
        "guide_phone": "+91 99000 00000",
        "guide_language": "English/Hindi",
        "guide_rate": "2500",
    }
