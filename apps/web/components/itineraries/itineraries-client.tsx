"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import { AIItineraryDialog } from "@/components/itineraries/ai-itinerary-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createItinerary, createItineraryDay, createItineraryItem, deleteItinerary, listItineraries } from "@/lib/itineraries";
import { ladakhPackages, recommendedVehicleForGuests } from "@/lib/ladakh-data";
import type { Itinerary } from "@/lib/itineraries";

export function ItinerariesClient() {
  const router = useRouter();
  const [items, setItems] = useState<Itinerary[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [manualDialogOpen, setManualDialogOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const queryParams = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), page_size: "10" });
    if (search.trim()) {
      params.set("search", search.trim());
    }
    if (status) {
      params.set("status", status);
    }
    return params;
  }, [page, search, status]);

  const loadItineraries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listItineraries(queryParams);
      setItems(response.items);
      setTotal(response.total);
      setPages(response.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load itineraries");
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    void loadItineraries();
  }, [loadItineraries]);

  async function handleCreate(payload: ManualItineraryPayload) {
    setCreating(true);
    setError(null);
    try {
      const itinerary = await createItinerary({
        title: `${payload.destination} ${payload.days}-day itinerary`,
        destination: payload.destination,
        start_date: payload.start_date,
        end_date: payload.end_date,
        traveler_count: Number(payload.traveler_count),
        status: "draft"
      });
      const route = ladakhRoute(payload.days);
      for (let index = 0; index < route.length; index += 1) {
        const dayPlan = route[index];
        const day = await createItineraryDay(itinerary.id, {
          title: dayPlan.title,
          date: addDays(payload.start_date, index)
        });
        await createItineraryItem(itinerary.id, day.id, {
          type: "hotel",
          title: `Stay options near ${dayPlan.stay}`,
          description: `${payload.accommodation_category.replace("_", " ")} hotel recommendations around ${dayPlan.stay}. Choose the exact hotel and meal plan in the builder.`,
          cost_amount: String(hotelEstimate(payload.accommodation_category, payload.meal_plan)),
          cost_currency: "INR",
          metadata: {
            stay_area: dayPlan.stay,
            accommodation_category: payload.accommodation_category,
            meal_plan: payload.meal_plan,
            rooms: Math.max(Math.ceil(Number(payload.traveler_count) / 2), 1)
          }
        });
        await createItineraryItem(itinerary.id, day.id, {
          type: "activity",
          title: dayPlan.activity,
          description: payload.guide_required ? "Includes local guide coordination. Edit guide name/contact inside the builder." : "Self-guided/activity cost estimate. Add guide later if required.",
          cost_amount: payload.guide_required ? "3500" : "1000",
          cost_currency: "INR",
          metadata: {
            guide_required: payload.guide_required,
            guide_name: payload.guide_required ? "Local Ladakh guide to be assigned" : "",
            guide_phone: payload.guide_required ? "+91 99000 00000" : "",
            guide_language: payload.guide_required ? "English/Hindi" : "",
            guide_rate: payload.guide_required ? "2500" : "0"
          }
        });
        await createItineraryItem(itinerary.id, day.id, {
          type: "transfer",
          title: dayPlan.transfer,
          description: `${vehicleLabel(payload.vehicle_type)} route estimate. Change vehicle type inside the builder to update cost.`,
          cost_amount: String(vehicleEstimate(payload.vehicle_type)),
          cost_currency: "INR",
          metadata: {
            vehicle_type: payload.vehicle_type,
            route: dayPlan.transfer
          }
        });
      }
      router.push(`/itineraries/${itinerary.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create itinerary");
      setCreating(false);
    }
  }

  async function handleDelete(itinerary: Itinerary) {
    if (!window.confirm(`Delete "${itinerary.title}"? This removes all days and items in this itinerary.`)) {
      return;
    }
    setError(null);
    try {
      await deleteItinerary(itinerary.id);
      await loadItineraries();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete itinerary");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Planning</p>
            <h1 className="text-2xl font-semibold tracking-tight">Itineraries</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={loadItineraries} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={() => setManualDialogOpen(true)} disabled={creating}>
              <Plus className="h-4 w-4" />
              Generate manually
            </Button>
            <Button variant="secondary" onClick={() => setAiDialogOpen(true)}>
              <Bot className="h-4 w-4" />
              Generate with AI
            </Button>
          </div>
        </div>
      </header>

      <main className="space-y-4 p-4 md:p-6">
        <section className="rounded-lg border border-border bg-card p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_180px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search title or destination"
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value);
                }}
              />
            </div>
            <Select
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value);
              }}
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="shared">Shared</option>
              <option value="approved">Approved</option>
            </Select>
          </div>
        </section>

        {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}

        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead className="bg-muted/60 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Itinerary</th>
                  <th className="px-4 py-3 font-medium">Destination</th>
                  <th className="px-4 py-3 font-medium">Dates</th>
                  <th className="px-4 py-3 font-medium">Days</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={6}>
                      Loading itineraries...
                    </td>
                  </tr>
                ) : items.length ? (
                  items.map((itinerary) => (
                    <tr key={itinerary.id} className="border-t border-border">
                      <td className="px-4 py-3">
                        <Link className="font-medium hover:text-primary" href={`/itineraries/${itinerary.id}`}>
                          {itinerary.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{itinerary.destination}</td>
                      <td className="px-4 py-3">{itinerary.start_date || "TBD"} - {itinerary.end_date || "TBD"}</td>
                      <td className="px-4 py-3">{itinerary.days.length}</td>
                      <td className="px-4 py-3"><Badge tone="blue">{itinerary.status}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="outline" size="sm" onClick={() => void handleDelete(itinerary)}>
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={6}>
                      No itineraries found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
            <span>Showing {items.length} of {total} itineraries</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
              <span>Page {page} of {pages || 1}</span>
              <Button variant="outline" size="sm" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          </div>
        </section>
      </main>
      <AIItineraryDialog open={aiDialogOpen} onClose={() => setAiDialogOpen(false)} />
      <ManualItineraryDialog open={manualDialogOpen} creating={creating} onClose={() => setManualDialogOpen(false)} onCreate={(payload) => void handleCreate(payload)} />
    </div>
  );
}

type ManualItineraryPayload = {
  destination: string;
  start_date: string;
  end_date: string;
  days: number;
  nights: number;
  traveler_count: string;
  adults: string;
  children: string;
  infants: string;
  nationality: string;
  pickup_city: string;
  drop_city: string;
  travel_month: string;
  budget_amount: string;
  luxury_level: "budget" | "standard" | "premium" | "luxury";
  room_type: "Double" | "Triple" | "Quad" | "Suite" | "Extra Bed";
  accommodation_category: "3_star" | "4_star" | "5_star";
  meal_plan: "EP" | "CP" | "MAP" | "AP";
  guide_required: boolean;
  vehicle_type: "innova" | "crysta" | "xylo" | "ertiga" | "eeco_van" | "tempo_traveller" | "force_urbania";
};

function ManualItineraryDialog({ open, creating, onClose, onCreate }: { open: boolean; creating: boolean; onClose: () => void; onCreate: (payload: ManualItineraryPayload) => void }) {
  const start = new Date();
  start.setDate(start.getDate() + 14);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<ManualItineraryPayload>({
    destination: "Ladakh",
    start_date: start.toISOString().slice(0, 10),
    end_date: addDays(start.toISOString().slice(0, 10), 5),
    days: 6,
    nights: 5,
    traveler_count: "2",
    adults: "2",
    children: "0",
    infants: "0",
    nationality: "Indian",
    pickup_city: "Leh Airport",
    drop_city: "Leh Airport",
    travel_month: "July",
    budget_amount: "",
    luxury_level: "standard",
    room_type: "Double",
    accommodation_category: "3_star",
    meal_plan: "MAP",
    guide_required: false,
    vehicle_type: "innova"
  });
  const recommendedVehicle = recommendedVehicleForGuests(Number(form.adults || 0) + Number(form.children || 0));
  const packageSuggestion = ladakhPackages.find((item) => item.days === form.days) ?? ladakhPackages[1];

  return (
    <Dialog open={open} title="Manual Ladakh itinerary builder" description="Step-by-step workflow for Leh operators: basics, stay, transport, guide, activities, permits, and live costing." onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (step < 5) {
            setStep((current) => current + 1);
            return;
          }
          onCreate({ ...form, traveler_count: String(Number(form.adults || 0) + Number(form.children || 0) + Number(form.infants || 0)) });
        }}
      >
        <div className="flex flex-wrap gap-2 text-xs">
          {["Basics", "Accommodation", "Transport", "Guide & permits", "Summary"].map((label, index) => (
            <span key={label} className={`rounded-full px-3 py-1 font-medium ${step === index + 1 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              {index + 1}. {label}
            </span>
          ))}
        </div>

        {step === 1 ? (
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Number of nights"><Input min="0" max="30" type="number" value={form.nights} onChange={(event) => {
                const nights = Number(event.target.value || 0);
                setForm((current) => ({ ...current, nights, days: nights + 1, end_date: addDays(current.start_date, nights) }));
              }} /></Field>
              <Field label="Number of days"><Input min="1" max="31" type="number" value={form.days} onChange={(event) => {
                const days = Number(event.target.value || 1);
                setForm((current) => ({ ...current, days, nights: Math.max(days - 1, 0), end_date: addDays(current.start_date, Math.max(days - 1, 0)) }));
              }} /></Field>
              <Field label="Travel month"><Input value={form.travel_month} onChange={(event) => setForm((current) => ({ ...current, travel_month: event.target.value }))} /></Field>
              <Field label="Nationality"><Input value={form.nationality} onChange={(event) => setForm((current) => ({ ...current, nationality: event.target.value }))} /></Field>
              <Field label="Pickup city"><Input value={form.pickup_city} onChange={(event) => setForm((current) => ({ ...current, pickup_city: event.target.value }))} /></Field>
              <Field label="Drop city"><Input value={form.drop_city} onChange={(event) => setForm((current) => ({ ...current, drop_city: event.target.value }))} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Adult"><Input min="0" type="number" value={form.adults} onChange={(event) => setForm((current) => ({ ...current, adults: event.target.value }))} /></Field>
              <Field label="Child"><Input min="0" type="number" value={form.children} onChange={(event) => setForm((current) => ({ ...current, children: event.target.value }))} /></Field>
              <Field label="Infant"><Input min="0" type="number" value={form.infants} onChange={(event) => setForm((current) => ({ ...current, infants: event.target.value }))} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Budget optional"><Input placeholder="Example 35000" value={form.budget_amount} onChange={(event) => setForm((current) => ({ ...current, budget_amount: event.target.value }))} /></Field>
              <Field label="Luxury level"><Select value={form.luxury_level} onChange={(event) => setForm((current) => ({ ...current, luxury_level: event.target.value as ManualItineraryPayload["luxury_level"] }))}><option value="budget">Budget</option><option value="standard">Standard</option><option value="premium">Premium</option><option value="luxury">Luxury</option></Select></Field>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Hotel category"><Select value={form.accommodation_category} onChange={(event) => setForm((current) => ({ ...current, accommodation_category: event.target.value as ManualItineraryPayload["accommodation_category"] }))}><option value="3_star">3 Star</option><option value="4_star">4 Star</option><option value="5_star">5 Star</option></Select></Field>
              <Field label="Meal plan"><Select value={form.meal_plan} onChange={(event) => setForm((current) => ({ ...current, meal_plan: event.target.value as ManualItineraryPayload["meal_plan"] }))}><option value="EP">EP - Room only</option><option value="CP">CP - Breakfast</option><option value="MAP">MAP - Breakfast + Dinner</option><option value="AP">AP - All meals</option></Select></Field>
              <Field label="Room type"><Select value={form.room_type} onChange={(event) => setForm((current) => ({ ...current, room_type: event.target.value as ManualItineraryPayload["room_type"] }))}><option>Double</option><option>Triple</option><option>Quad</option><option>Suite</option><option>Extra Bed</option></Select></Field>
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
              Suggested package match: <span className="font-medium text-foreground">{packageSuggestion.name}</span> - INR {packageSuggestion.estimatedCost.toLocaleString("en-IN")} standard estimate. The trip can cost less than budget; the system will not inflate costs to match it.
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="grid gap-4">
            <Field label="Vehicle"><Select value={form.vehicle_type} onChange={(event) => setForm((current) => ({ ...current, vehicle_type: event.target.value as ManualItineraryPayload["vehicle_type"] }))}><option value="ertiga">Ertiga</option><option value="innova">Innova</option><option value="crysta">Innova Crysta</option><option value="xylo">Xylo</option><option value="eeco_van">Eeco Van</option><option value="tempo_traveller">Tempo Traveller</option><option value="force_urbania">Force Urbania</option></Select></Field>
            <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
              Recommended for this guest count: <span className="font-medium text-foreground">{vehicleLabel(recommendedVehicle)}</span>. Standard selected vehicle rate: INR {vehicleEstimate(form.vehicle_type)}/day, including route costing assumptions but excluding final supplier changes.
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="grid gap-4">
            <Field label="Guide required"><Select value={form.guide_required ? "yes" : "no"} onChange={(event) => setForm((current) => ({ ...current, guide_required: event.target.value === "yes" }))}><option value="no">No</option><option value="yes">Yes - assign local guide</option></Select></Field>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Permits are auto-detected from route days. Nubra, Pangong, and Tso Moriri require ILP checks with guest ID/passport, nationality, travel date, and route plan.
            </div>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            Live estimate: hotel INR {hotelEstimate(form.accommodation_category, form.meal_plan)}/night, vehicle INR {vehicleEstimate(form.vehicle_type)}/day, guide {form.guide_required ? "INR 2500/day" : "not added"}. Generated itinerary remains editable forever; changing hotel, meal, vehicle, guide, route, or activity updates costs in the builder.
          </div>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={step === 1 ? onClose : () => setStep((current) => current - 1)} disabled={creating}>{step === 1 ? "Cancel" : "Back"}</Button>
          <Button type="submit" disabled={creating}>{creating ? "Creating..." : step === 5 ? "Create editable itinerary" : "Continue"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-2"><Label>{label}</Label>{children}</div>;
}

function addDays(date: string, days: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + days);
  return value.toISOString().slice(0, 10);
}

function ladakhRoute(days: number) {
  const route = [
    { title: "Leh arrival and acclimatization", stay: "Leh town", activity: "Shanti Stupa sunset and Leh Market orientation", transfer: "Kushok Bakula Rimpochee Airport pickup" },
    { title: "Leh monasteries and heritage", stay: "Leh town", activity: "Thiksey Monastery, Shey Palace and Leh Palace", transfer: "Leh local sightseeing circuit" },
    { title: "Sham Valley excursion", stay: "Leh town", activity: "Indus-Zanskar Sangam, Magnetic Hill and Gurudwara Pathar Sahib", transfer: "Leh to Sham Valley and return" },
    { title: "Nubra Valley via Khardung La", stay: "Hunder/Diskit, Nubra", activity: "Diskit Monastery, Maitreya Buddha and Hunder dunes", transfer: "Leh to Nubra via Khardung La" },
    { title: "Pangong Tso via Shyok", stay: "Spangmik/Pangong", activity: "Pangong Tso viewpoints and lakeside time", transfer: "Nubra to Pangong via Shyok route" },
    { title: "Return to Leh via Chang La", stay: "Leh town", activity: "Chang La photo stops and final Leh market time", transfer: "Pangong to Leh via Chang La" }
  ];
  return Array.from({ length: days }, (_, index) => route[index] ?? { ...route[route.length - 1], title: `Ladakh buffer day ${index + 1}` });
}

function hotelEstimate(category: ManualItineraryPayload["accommodation_category"], mealPlan: ManualItineraryPayload["meal_plan"]) {
  const base = { "3_star": 4200, "4_star": 7800, "5_star": 14500 }[category];
  const meal = { EP: 0, CP: 700, MAP: 1600, AP: 2600 }[mealPlan];
  return base + meal;
}

function vehicleEstimate(vehicle: ManualItineraryPayload["vehicle_type"]) {
  return { innova: 6200, crysta: 7800, xylo: 6200, ertiga: 5200, eeco_van: 4300, tempo_traveller: 11500, force_urbania: 14500 }[vehicle];
}

function vehicleLabel(vehicle: ManualItineraryPayload["vehicle_type"]) {
  return { innova: "Innova", crysta: "Innova Crysta", xylo: "Xylo", ertiga: "Ertiga", eeco_van: "Eeco Van", tempo_traveller: "Tempo Traveller", force_urbania: "Force Urbania" }[vehicle];
}
