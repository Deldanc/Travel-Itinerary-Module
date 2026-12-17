"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BedDouble, CalendarDays, Edit3, Filter, MapPin, Plus, RefreshCw, Trash2 } from "lucide-react";

import { HotelFormDialog } from "@/components/hotels/hotel-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { createBooking } from "@/lib/bookings";
import { createHotel, deleteHotel, listHotels, updateHotel } from "@/lib/hotels";
import { ladakhHotels as standardHotelData } from "@/lib/ladakh-data";
import type { Hotel, HotelPayload } from "@/lib/hotels";

type HotelCategory = "3_star" | "4_star" | "5_star";
type MealPlan = "EP" | "CP" | "MAP" | "AP";
type SortMode = "top_picks" | "lowest_price" | "star_price" | "top_reviewed";

type LadakhHotel = {
  id: string;
  name: string;
  location: "Leh" | "Nubra" | "Pangong" | "Sham Valley";
  routeArea: string;
  address: string;
  category: HotelCategory;
  imageUrl: string;
  baseRate: number;
  qualityScore: number;
  qualityLabel: string;
  reviewNote: string;
  distanceNote: string;
  convenience: string;
  bestFor: string;
  amenities: string[];
  mealPlans: MealPlan[];
};

const mealPlanAddons: Record<MealPlan, number> = { EP: 0, CP: 700, MAP: 1600, AP: 2600 };
const mealPlanLabels: Record<MealPlan, string> = {
  EP: "Room only",
  CP: "Breakfast",
  MAP: "Breakfast + dinner",
  AP: "All meals"
};

const ladakhHotels: LadakhHotel[] = [
  {
    id: "grand-dragon-leh",
    name: "The Grand Dragon Ladakh",
    location: "Leh",
    routeArea: "Leh town",
    address: "Old Road, close to Leh market",
    category: "5_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Leh%20Palace%20and%20Leh%20town.jpg?width=900",
    baseRate: 18500,
    qualityScore: 9.2,
    qualityLabel: "Premium",
    reviewNote: "Best for luxury clients needing comfort on acclimatization days.",
    distanceNote: "Convenient for Shanti Stupa, Leh Palace, and airport transfers.",
    convenience: "Ideal first and last night base in Leh.",
    bestFor: "Luxury couples, families, senior travellers",
    amenities: ["Heating", "Restaurant", "Airport access", "Oxygen support"],
    mealPlans: ["CP", "MAP", "AP"]
  },
  {
    id: "bodhi-tree-leh",
    name: "The Bodhi Tree Ladakh",
    location: "Leh",
    routeArea: "Leh town",
    address: "Upper Karzoo, Leh",
    category: "4_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Shanti%20Stupa%2C%20Leh.jpg?width=900",
    baseRate: 9800,
    qualityScore: 8.9,
    qualityLabel: "Balanced",
    reviewNote: "Strong agency pick for service, views, and city access.",
    distanceNote: "Good for Leh sightseeing without long internal transfers.",
    convenience: "Works well before Nubra or Pangong departures.",
    bestFor: "Families, small groups, honeymooners",
    amenities: ["Heating", "Restaurant", "Parking", "Mountain view"],
    mealPlans: ["EP", "CP", "MAP"]
  },
  {
    id: "ladakh-residency",
    name: "Hotel Ladakh Residency",
    location: "Leh",
    routeArea: "Leh town",
    address: "Changspa Road, Leh",
    category: "3_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Leh%20market%2C%20Ladakh.jpg?width=900",
    baseRate: 5200,
    qualityScore: 8.4,
    qualityLabel: "Reliable",
    reviewNote: "Good value base for budget-conscious Ladakh trips.",
    distanceNote: "Near Leh local sightseeing and restaurants.",
    convenience: "Use for acclimatization, not for Nubra or Pangong overnight.",
    bestFor: "Budget families, student groups",
    amenities: ["Restaurant", "Parking", "Wi-Fi", "Hot water"],
    mealPlans: ["EP", "CP", "MAP"]
  },
  {
    id: "lchang-nang-nubra",
    name: "Lchang Nang Retreat",
    location: "Nubra",
    routeArea: "Sumur / Nubra Valley",
    address: "Sumur, Nubra Valley",
    category: "4_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/5_Nubra_valley.jpg?width=900",
    baseRate: 12500,
    qualityScore: 9.1,
    qualityLabel: "Route smart",
    reviewNote: "Keeps guests inside Nubra instead of returning to Leh.",
    distanceNote: "Practical for Diskit Monastery, Maitreya Buddha, Hunder dunes, and Sumur.",
    convenience: "Correct overnight halt after crossing Khardung La.",
    bestFor: "Couples, premium FIT, soft adventure",
    amenities: ["Heating", "Restaurant", "Garden", "Bonfire"],
    mealPlans: ["CP", "MAP", "AP"]
  },
  {
    id: "stone-hedge-nubra",
    name: "Stone Hedge Ladakh",
    location: "Nubra",
    routeArea: "Hunder / Nubra Valley",
    address: "Hunder, near sand dunes",
    category: "5_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Hunder%2C%20Nubra%20Valley.jpg?width=900",
    baseRate: 16800,
    qualityScore: 9.0,
    qualityLabel: "Luxury camp",
    reviewNote: "Best when Nubra needs to feel special, not just functional.",
    distanceNote: "Close to Hunder dunes and Diskit side sightseeing.",
    convenience: "Avoids unsafe same-day Leh-Nubra-Leh routing.",
    bestFor: "Luxury families, honeymooners",
    amenities: ["Premium tents", "Restaurant", "Heating", "Private sit-out"],
    mealPlans: ["MAP", "AP"]
  },
  {
    id: "pangong-sarai",
    name: "Pangong Sarai Camp",
    location: "Pangong",
    routeArea: "Spangmik / Pangong Tso",
    address: "Near Pangong Lake viewpoints",
    category: "4_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Pangong%20Lake%2C%20Ladakh%20valley.jpg?width=900",
    baseRate: 11800,
    qualityScore: 8.7,
    qualityLabel: "Lake halt",
    reviewNote: "Use when the plan includes Pangong sunset or sunrise.",
    distanceNote: "Near lake viewpoints; do not keep guests overnight in Leh for Pangong day.",
    convenience: "Correct halt for Pangong route days.",
    bestFor: "Families, photographers, couples",
    amenities: ["Camp stay", "Meals", "Lake access", "Power backup"],
    mealPlans: ["MAP", "AP"]
  },
  {
    id: "pangong-delight",
    name: "Pangong Delight Camp",
    location: "Pangong",
    routeArea: "Lukung / Pangong Tso",
    address: "Lukung side, Pangong route",
    category: "3_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Pangong%20Tso%20lake.jpg?width=900",
    baseRate: 6800,
    qualityScore: 8.1,
    qualityLabel: "Budget camp",
    reviewNote: "Simple, route-correct stay for price-sensitive itineraries.",
    distanceNote: "Keeps the group near Pangong instead of a long late-night return.",
    convenience: "Good for budget fixed departures.",
    bestFor: "Budget groups, bikers, students",
    amenities: ["Camp stay", "Meals", "Basic heating", "Parking"],
    mealPlans: ["MAP", "AP"]
  },
  {
    id: "ulley-eco-resort",
    name: "Ulley Eco Resort",
    location: "Sham Valley",
    routeArea: "Ulley / Sham Valley",
    address: "Ulley village, Sham route",
    category: "3_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Alchi%20Monastery%2C%20Ladakh.jpg?width=900",
    baseRate: 7400,
    qualityScore: 8.5,
    qualityLabel: "Experiential",
    reviewNote: "Good for slow travel, wildlife, and Sham Valley extensions.",
    distanceNote: "Useful when combining Alchi, Likir, Magnetic Hill, and village stays.",
    convenience: "Avoids unnecessary backtracking to Leh.",
    bestFor: "Experiential travellers, photographers",
    amenities: ["Village stay", "Meals", "Local host", "Nature walks"],
    mealPlans: ["CP", "MAP", "AP"]
  }
];

const heroPhotos = [
  { title: "Nubra Valley", line: "Stay in the valley, not four hours away.", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/5_Nubra_valley.jpg?width=600" },
  { title: "Shanti Stupa", line: "Leh nights planned around acclimatization.", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Shanti%20Stupa%2C%20Leh.jpg?width=600" },
  { title: "Pangong Tso", line: "Lake routes need route-correct halts.", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Pangong%20Lake%2C%20Ladakh%20valley.jpg?width=600" }
];

export function HotelsClient() {
  const [items, setItems] = useState<Hotel[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [destination, setDestination] = useState("Leh");
  const [locationFilter, setLocationFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [mealPlan, setMealPlan] = useState<MealPlan>("MAP");
  const [sort, setSort] = useState<SortMode>("top_picks");
  const [maxBudget, setMaxBudget] = useState("");
  const [checkIn, setCheckIn] = useState("2026-07-14");
  const [checkOut, setCheckOut] = useState("2026-07-15");
  const [guests, setGuests] = useState(2);
  const [rooms, setRooms] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bookingHotelId, setBookingHotelId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHotel, setEditingHotel] = useState<Hotel | null>(null);

  const nights = useMemo(() => {
    const start = new Date(`${checkIn}T00:00:00`);
    const end = new Date(`${checkOut}T00:00:00`);
    const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
    return Math.max(diff, 1);
  }, [checkIn, checkOut]);

  const queryParams = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), page_size: "8" });
    if (search.trim()) params.set("search", search.trim());
    if (destination.trim()) params.set("destination", destination.trim());
    params.set("is_active", "true");
    return params;
  }, [destination, page, search]);

  const loadHotels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listHotels(queryParams);
      setItems(response.items);
      setTotal(response.total);
      setPages(response.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load saved hotel inventory");
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    void loadHotels();
  }, [loadHotels]);

  const filteredHotels = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    const budget = Number(maxBudget || 0);
    const result = ladakhHotels.filter((hotel) => {
      const totalRate = stayTotal(hotel, mealPlan, nights, rooms);
      const matchesSearch =
        !normalized ||
        [hotel.name, hotel.location, hotel.routeArea, hotel.address, hotel.bestFor, ...hotel.amenities].join(" ").toLowerCase().includes(normalized);
      const matchesLocation = !locationFilter || hotel.location === locationFilter;
      const matchesCategory = !categoryFilter || hotel.category === categoryFilter;
      const matchesBudget = !budget || totalRate <= budget;
      return matchesSearch && matchesLocation && matchesCategory && matchesBudget;
    });

    return result.sort((a, b) => {
      if (sort === "lowest_price") return stayTotal(a, mealPlan, nights, rooms) - stayTotal(b, mealPlan, nights, rooms);
      if (sort === "star_price") return categoryNumber(b.category) - categoryNumber(a.category) || a.baseRate - b.baseRate;
      if (sort === "top_reviewed") return b.qualityScore - a.qualityScore;
      return b.qualityScore - a.qualityScore || a.baseRate - b.baseRate;
    });
  }, [categoryFilter, locationFilter, maxBudget, mealPlan, nights, rooms, search, sort]);

  async function handleSubmit(payload: HotelPayload) {
    setSaving(true);
    setError(null);
    try {
      if (editingHotel) {
        await updateHotel(editingHotel.id, payload);
      } else {
        await createHotel(payload);
      }
      setDialogOpen(false);
      setEditingHotel(null);
      await loadHotels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save hotel");
    } finally {
      setSaving(false);
    }
  }

  async function saveCatalogueHotel(hotel: LadakhHotel) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await createHotel({
        name: hotel.name,
        destination: hotel.location,
        address: hotel.address,
        star_rating: String(categoryNumber(hotel.category)),
        description: `${hotel.convenience} ${hotel.reviewNote}`,
        amenities: hotel.amenities,
        is_active: true
      });
      setNotice(`${hotel.name} saved to your hotel inventory.`);
      await loadHotels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save hotel to inventory");
    } finally {
      setSaving(false);
    }
  }

  async function createHotelBooking(hotel: LadakhHotel) {
    setBookingHotelId(hotel.id);
    setError(null);
    setNotice(null);
    try {
      const totalRate = stayTotal(hotel, mealPlan, nights, rooms);
      await createBooking({
        type: "hotel",
        status: "requested",
        guest_name: `${guests} guest${guests === 1 ? "" : "s"} / ${rooms} room${rooms === 1 ? "" : "s"}`,
        service_name: `${hotel.name} (${mealPlan} - ${mealPlanLabels[mealPlan]})`,
        destination: hotel.location,
        supplier_name: hotel.name,
        travel_date: checkIn,
        cost_amount: String(totalRate),
        currency: "INR",
        notes: `${nights} night${nights === 1 ? "" : "s"} in ${hotel.routeArea}. ${hotel.convenience} Estimated agency costing only; confirm live availability with supplier.`
      });
      setNotice(`Hotel booking request created for ${hotel.name}. Open Bookings to confirm voucher and supplier details.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create hotel booking");
    } finally {
      setBookingHotelId(null);
    }
  }

  async function handleDelete(hotel: Hotel) {
    if (!window.confirm(`Delete hotel ${hotel.name}?`)) return;

    setError(null);
    try {
      await deleteHotel(hotel.id);
      await loadHotels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete hotel");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Ladakh hotel sourcing</p>
            <h1 className="text-2xl font-semibold tracking-tight">Hotels</h1>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Find route-correct Leh, Nubra, Pangong, and Sham Valley stays with agency standard rates, meal plans, quality notes, and booking requests.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={loadHotels} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh inventory
            </Button>
            <Button
              onClick={() => {
                setEditingHotel(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New hotel
            </Button>
          </div>
        </div>
      </header>

      <main className="space-y-5 p-4 md:p-6">
        <section className="overflow-hidden rounded-[24px] border border-border bg-slate-950 text-white shadow-sm">
          <div className="grid gap-6 p-5 md:p-8 xl:grid-cols-[1fr_420px]">
            <div className="flex min-h-[360px] flex-col justify-between gap-8">
              <div>
                <Badge tone="blue">Ladakh-ready hotel desk</Badge>
                <h2 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
                  Sleep close to the route, not hours away from it.
                </h2>
                <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">
                  Source hotels like an OTA, but decide like an operator: stay area, meal plan, road route, altitude comfort, guest category, and supplier follow-up in one place.
                </p>
              </div>

              <div className="grid gap-2 rounded-2xl border border-white/15 bg-white p-2 text-slate-950 shadow-2xl md:grid-cols-[1.1fr_1fr_1fr_150px]">
                <SearchBox icon={<BedDouble className="h-5 w-5" />} label="Destination" value={destination} onChange={setDestination} />
                <SearchBox icon={<CalendarDays className="h-5 w-5" />} label="Check-in" value={checkIn} type="date" onChange={setCheckIn} />
                <SearchBox icon={<CalendarDays className="h-5 w-5" />} label="Check-out" value={checkOut} type="date" onChange={setCheckOut} />
                <Button className="h-full min-h-14 text-base" onClick={() => setSearch(destination)}>
                  Search
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
              {heroPhotos.map((photo, index) => (
                <div key={photo.title} className={`relative min-h-32 overflow-hidden rounded-2xl border border-white/15 ${index === 1 ? "xl:translate-x-8" : ""}`}>
                  <img className="absolute inset-0 h-full w-full object-cover" src={photo.imageUrl} alt={photo.title} />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
                  <div className="absolute bottom-0 p-4">
                    <p className="font-semibold">{photo.title}</p>
                    <p className="text-sm text-slate-200">{photo.line}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-5 xl:grid-cols-[300px_1fr]">
          <aside className="h-fit rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Filter className="h-4 w-4 text-primary" />
              <h2 className="font-semibold">Filter by</h2>
            </div>
            <div className="mt-4 space-y-4">
              <Field label="Search hotel, route, amenity">
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Try Nubra, Pangong, heating" />
              </Field>
              <Field label="Stay area">
                <Select value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)}>
                  <option value="">All Ladakh areas</option>
                  <option value="Leh">Leh</option>
                  <option value="Nubra">Nubra</option>
                  <option value="Pangong">Pangong</option>
                  <option value="Sham Valley">Sham Valley</option>
                </Select>
              </Field>
              <Field label="Hotel category">
                <div className="flex flex-wrap gap-2">
                  {(["5_star", "4_star", "3_star"] as HotelCategory[]).map((category) => (
                    <button
                      key={category}
                      className={`rounded-full border px-3 py-2 text-sm ${categoryFilter === category ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}
                      onClick={() => setCategoryFilter(categoryFilter === category ? "" : category)}
                      type="button"
                    >
                      {categoryLabel(category)}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Meal plan">
                <Select value={mealPlan} onChange={(event) => setMealPlan(event.target.value as MealPlan)}>
                  <option value="EP">EP - Room only</option>
                  <option value="CP">CP - Breakfast</option>
                  <option value="MAP">MAP - Breakfast + dinner</option>
                  <option value="AP">AP - All meals</option>
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Guests">
                  <Input type="number" min={1} value={guests} onChange={(event) => setGuests(Math.max(1, Number(event.target.value || 1)))} />
                </Field>
                <Field label="Rooms">
                  <Input type="number" min={1} value={rooms} onChange={(event) => setRooms(Math.max(1, Number(event.target.value || 1)))} />
                </Field>
              </div>
              <Field label="Max estimated stay cost">
                <Input value={maxBudget} onChange={(event) => setMaxBudget(event.target.value)} placeholder="Example 25000" inputMode="numeric" />
              </Field>
              <div className="rounded-xl border border-dashed border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                Rates are standard agency estimates for planning. They can be lower than the client budget and must be reconfirmed with suppliers before final voucher.
              </div>
            </div>
          </aside>

          <section className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="grid grid-cols-2 divide-x divide-y divide-border text-sm md:grid-cols-4 md:divide-y-0">
                <SortTab active={sort === "top_picks"} label="Our top picks" onClick={() => setSort("top_picks")} />
                <SortTab active={sort === "lowest_price"} label="Lowest price first" onClick={() => setSort("lowest_price")} />
                <SortTab active={sort === "star_price"} label="Star rating and price" onClick={() => setSort("star_price")} />
                <SortTab active={sort === "top_reviewed"} label="Top reviewed" onClick={() => setSort("top_reviewed")} />
              </div>
            </div>

            {(error || notice) && (
              <div
                className={`rounded-xl border p-3 text-sm ${
                  error ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200" : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                {error || notice}
              </div>
            )}

            <div className="grid gap-4">
              {filteredHotels.map((hotel) => {
                const totalRate = stayTotal(hotel, mealPlan, nights, rooms);
                const standard = standardHotelData.find((entry) => entry.id === hotel.id);
                return (
                  <article key={hotel.id} className="grid gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm md:grid-cols-[220px_1fr_190px]">
                    <div className="relative min-h-48 overflow-hidden rounded-xl md:min-h-full">
                      <img className="absolute inset-0 h-full w-full object-cover" src={hotel.imageUrl} alt={hotel.name} />
                      <Badge className="absolute left-3 top-3 bg-white/90 text-slate-950">{hotel.location}</Badge>
                    </div>
                    <div className="min-w-0 space-y-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold text-primary">{hotel.name}</h3>
                          <Badge tone="amber">{categoryLabel(hotel.category)}</Badge>
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-sm text-foreground">
                          <MapPin className="h-4 w-4" />
                          {hotel.routeArea} - {hotel.address}
                        </p>
                      </div>
                      <p className="text-sm leading-6 text-muted-foreground">{hotel.reviewNote}</p>
                      <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm">
                        <p className="font-medium text-foreground">{hotel.distanceNote}</p>
                        <p className="mt-1 text-muted-foreground">{hotel.convenience}</p>
                      </div>
                      {standard ? (
                        <div className="grid gap-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-sm md:grid-cols-2">
                          <div>
                            <p className="font-medium text-blue-950">Supplier</p>
                            <p className="text-blue-900">{standard.supplier} - {standard.supplierContact}</p>
                          </div>
                          <div>
                            <p className="font-medium text-blue-950">Room types</p>
                            <p className="text-blue-900">{standard.roomTypes.join(", ")}</p>
                          </div>
                          <div>
                            <p className="font-medium text-blue-950">Nearby</p>
                            <p className="text-blue-900">{standard.nearbyAttractions.join(", ")}</p>
                          </div>
                          <div>
                            <p className="font-medium text-blue-950">Season rates</p>
                            <p className="text-blue-900">Off INR {standard.seasonalRates.offSeason}, standard INR {standard.seasonalRates.standard}, peak INR {standard.seasonalRates.peak}</p>
                          </div>
                          <div className="md:col-span-2">
                            <p className="font-medium text-blue-950">Cancellation / payment</p>
                            <p className="text-blue-900">{standard.cancellationPolicy} {standard.paymentTerms}</p>
                          </div>
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        {hotel.amenities.map((amenity) => (
                          <Badge key={amenity}>{amenity}</Badge>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col justify-between gap-4 rounded-xl bg-muted/30 p-3 text-right">
                      <div>
                        <p className="font-semibold">{hotel.qualityLabel}</p>
                        <p className="text-sm text-muted-foreground">Agency quality score</p>
                        <div className="ml-auto mt-2 w-fit rounded-lg bg-primary px-2 py-1 text-lg font-semibold text-primary-foreground">{hotel.qualityScore.toFixed(1)}</div>
                        {standard ? <Badge className="mt-2" tone="green">{standard.availabilityStatus}</Badge> : null}
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Estimated total</p>
                        <p className="text-2xl font-semibold text-emerald-700">INR {formatMoney(totalRate)}</p>
                        <p className="text-xs text-muted-foreground">
                          {nights} night{nights === 1 ? "" : "s"}, {guests} guest{guests === 1 ? "" : "s"}, {rooms} room{rooms === 1 ? "" : "s"} - {mealPlan}
                        </p>
                      </div>
                      <div className="grid gap-2">
                        <Button onClick={() => void createHotelBooking(hotel)} disabled={bookingHotelId === hotel.id}>
                          {bookingHotelId === hotel.id ? "Creating..." : "Create hotel booking"}
                        </Button>
                        <Button variant="outline" onClick={() => void saveCatalogueHotel(hotel)} disabled={saving}>
                          Save to inventory
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-semibold">Saved hotel inventory</h2>
              <p className="text-sm text-muted-foreground">These records are stored in PostgreSQL and can be maintained by your agency team.</p>
            </div>
            <Badge>{total} saved</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-sm">
              <thead className="bg-muted/60 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Hotel</th>
                  <th className="px-4 py-3 font-medium">Destination</th>
                  <th className="px-4 py-3 font-medium">Rating</th>
                  <th className="px-4 py-3 font-medium">Amenities</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={6}>
                      Loading hotels...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={6}>
                      No saved hotels yet. Use Save to inventory from the Ladakh catalogue above.
                    </td>
                  </tr>
                ) : (
                  items.map((hotel) => (
                    <tr key={hotel.id} className="border-t border-border">
                      <td className="px-4 py-3">
                        <Link className="font-medium hover:text-primary" href={`/hotels/${hotel.id}`}>
                          {hotel.name}
                        </Link>
                        <div className="text-muted-foreground">{hotel.address || "No address"}</div>
                      </td>
                      <td className="px-4 py-3">{hotel.destination}</td>
                      <td className="px-4 py-3">{hotel.star_rating ? `${hotel.star_rating} star` : "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {hotel.amenities.length ? hotel.amenities.slice(0, 3).map((amenity) => <Badge key={amenity}>{amenity}</Badge>) : "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={hotel.is_active ? "green" : "neutral"}>{hotel.is_active ? "Active" : "Inactive"}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingHotel(hotel);
                              setDialogOpen(true);
                            }}
                          >
                            <Edit3 className="h-4 w-4" />
                            Edit
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => void handleDelete(hotel)}>
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
            <span>
              Showing {items.length} of {total} hotels
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                Previous
              </Button>
              <span>
                Page {page} of {pages || 1}
              </span>
              <Button variant="outline" size="sm" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)}>
                Next
              </Button>
            </div>
          </div>
        </section>
      </main>

      <HotelFormDialog open={dialogOpen} hotel={editingHotel} saving={saving} onClose={() => setDialogOpen(false)} onSubmit={handleSubmit} />
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}

function SearchBox({ icon, label, value, type = "text", onChange }: { icon: ReactNode; label: string; value: string; type?: string; onChange: (value: string) => void }) {
  return (
    <label className="flex min-h-14 items-center gap-3 rounded-xl border border-slate-200 px-3">
      <span className="text-slate-500">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-slate-500">{label}</span>
        <input className="w-full bg-transparent text-sm font-semibold outline-none" type={type} value={value} onChange={(event) => onChange(event.target.value)} />
      </span>
    </label>
  );
}

function SortTab({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button className={`px-4 py-3 font-medium ${active ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`} type="button" onClick={onClick}>
      {label}
    </button>
  );
}

function categoryNumber(category: HotelCategory) {
  return Number(category.split("_")[0]);
}

function categoryLabel(category: HotelCategory) {
  return `${categoryNumber(category)} star`;
}

function stayTotal(hotel: LadakhHotel, mealPlan: MealPlan, nights: number, rooms: number) {
  return (hotel.baseRate + mealPlanAddons[mealPlan]) * Math.max(nights, 1) * Math.max(rooms, 1);
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
}
