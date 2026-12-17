"use client";

import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BedDouble,
  Bus,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  Copy,
  Download,
  FileText,
  GripVertical,
  Hotel,
  Mail,
  Plane,
  Plus,
  Printer,
  ReceiptText,
  Send,
  Trash2,
  Utensils,
  UsersRound,
  UserRound,
  WandSparkles
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createItineraryDay, createItineraryItem, deleteItinerary, deleteItineraryDay, deleteItineraryItem, moveItineraryItem, reorderItineraryItems, updateItinerary, updateItineraryItem } from "@/lib/itineraries";
import type { ItineraryDay, ItineraryItem, ItineraryItemType } from "@/lib/itineraries";
import { formatPhoneInput, isCompletePhone } from "@/lib/phone";
import {
  addCatalogItemToTrip,
  confirmTrip,
  generateTripQuotation,
  getTripWorkspace,
  listSuggestedItineraries,
  searchCatalog,
  updateTripCustomer,
  useSuggestedItinerary as applySuggestedItinerary
} from "@/lib/trips";
import type { CatalogDataset, CatalogItem, SuggestedItinerary, TripWorkspace } from "@/lib/trips";

type TripWorkspaceClientProps = {
  tripId: string;
};

type WorkspaceSection = {
  key: "hotels" | "transport" | "activities" | "meals" | "guides";
  title: string;
  subtitle: string;
  icon: typeof Hotel;
  datasets: CatalogDataset[];
  serviceType: ItineraryItemType;
  placeholder: string;
};

type PackageOption = {
  id: string;
  name: string;
  hotelMarkup: string;
  transportMarkup: string;
  activityMarkup: string;
  gst: string;
};

type FamilyGroup = {
  id: string;
  name: string;
  adults: string;
  children: string;
  rooms: string;
  extraBeds: string;
  childWithBed: string;
  childNoBed: string;
};

type FlightForm = {
  tripType: "round_trip" | "one_way" | "multi_city";
  departureDate: string;
  returnDate: string;
  flightNumber: string;
  fromAirport: string;
  toAirport: string;
  viaAirport: string;
  departureTime: string;
  arrivalTime: string;
  cabinClass: string;
  adults: string;
  children: string;
  infants: string;
  netCost: string;
  givenCost: string;
  baggage: string;
  comments: string;
};

type PricingStrategy = "overall" | "per_person" | "per_component";

type ShareChannel = "whatsapp" | "email";

const sections: WorkspaceSection[] = [
  {
    key: "hotels",
    title: "Hotels",
    subtitle: "Destination, hotel, room type, meal plan, dates, pax, and rates from PostgreSQL.",
    icon: Hotel,
    datasets: ["hotel_room_rates"],
    serviceType: "hotel",
    placeholder: "Search Leh, Nubra, Pangong, room type, meal plan"
  },
  {
    key: "activities",
    title: "Activities",
    subtitle: "Search attractions and activity suppliers, then add to the exact day.",
    icon: WandSparkles,
    datasets: ["activities", "attractions"],
    serviceType: "activity",
    placeholder: "Search camel safari, ATV, monastery, rafting"
  },
  {
    key: "transport",
    title: "Transport",
    subtitle: "Pickup, drop, vehicle type, route, supplier cost, and selling price.",
    icon: Bus,
    datasets: ["vehicles", "routes"],
    serviceType: "transfer",
    placeholder: "Search Innova, Crysta, Nubra route, Pangong transfer"
  },
  {
    key: "guides",
    title: "Guides",
    subtitle: "Optional guide requirement, language, phone, daily fee, routes, and availability.",
    icon: UserRound,
    datasets: ["guides"],
    serviceType: "activity",
    placeholder: "Search guide, language, phone, route"
  },
  {
    key: "meals",
    title: "Meals",
    subtitle: "Restaurants, lunch/dinner options, and meal package costs.",
    icon: Utensils,
    datasets: ["restaurants", "cost_engine_configs"],
    serviceType: "meal",
    placeholder: "Search restaurant, lunch, dinner, meal package"
  }
];

const pricingDefaults = {
  currency: "INR",
  hotel_markup_percent: "10",
  transport_markup_percent: "8",
  activity_markup_percent: "10",
  default_markup_percent: "10",
  gst_percent: "5",
  discount_amount: "0",
  inclusions: "Accommodation, transfers, sightseeing, and meals as selected in the booking workspace.",
  exclusions: "Flights, personal expenses, permits, and anything not selected in this workspace.",
  terms: "Rates are subject to supplier availability and final confirmation."
};

const numberOptions = Array.from({ length: 21 }, (_, index) => String(index));
const positiveNumberOptions = Array.from({ length: 20 }, (_, index) => String(index + 1));
const ladakhAirports = [
  "IXL · Kushok Bakula Rimpochee Airport Leh",
  "DEL · Indira Gandhi International Airport Delhi",
  "BOM · Chhatrapati Shivaji Maharaj International Airport Mumbai",
  "BLR · Kempegowda International Airport Bengaluru",
  "HYD · Rajiv Gandhi International Airport Hyderabad",
  "CCU · Netaji Subhas Chandra Bose International Airport Kolkata",
  "MAA · Chennai International Airport",
  "IXJ · Jammu Airport",
  "SXR · Srinagar International Airport",
  "ATQ · Sri Guru Ram Dass Jee International Airport Amritsar",
  "IXC · Chandigarh International Airport"
];
const commonFlightNumbers = ["AI-445", "AI-441", "6E-2009", "6E-508", "SG-121", "UK-601", "Custom"];
const flightTimes = ["05:30", "07:05", "08:35", "10:20", "12:15", "14:40", "17:05", "19:35", "22:10"];
const cabinClasses = ["Economy", "Premium Economy", "Business"];
const defaultInclusions = [
  "Accommodation in selected hotels/camps on twin/triple sharing basis.",
  "All transfers and sightseeing by selected private vehicle as per itinerary.",
  "Driver allowance, fuel charges, toll taxes, parking, and state taxes.",
  "Selected meals as mentioned against each hotel/service.",
  "Basic service coordination during the trip."
].join("\n");
const defaultExclusions = [
  "Airfare/train/bus tickets unless added in the flight section.",
  "Personal expenses, laundry, telephone calls, room service, and tips.",
  "Optional activities not selected in the package.",
  "Travel insurance, medical expenses, emergency evacuation, or road/weather disruption costs.",
  "Anything not specifically mentioned in inclusions."
].join("\n");
const defaultTerms = [
  "Rates are subject to availability and supplier reconfirmation.",
  "Inner Line Permit requirements depend on route, nationality, and current rules.",
  "Services are confirmed only after advance payment and supplier confirmation.",
  "Road conditions in Ladakh can change due to weather, BRO advisories, or local restrictions."
].join("\n");

export function TripWorkspaceClient({ tripId }: TripWorkspaceClientProps) {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<TripWorkspace | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestedItinerary[]>([]);
  const [activeDayId, setActiveDayId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<WorkspaceSection["key"]>("hotels");
  const [activeDataset, setActiveDataset] = useState<CatalogDataset>("hotel_room_rates");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [selectedArea, setSelectedArea] = useState("Leh");
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [selectedCatalog, setSelectedCatalog] = useState<CatalogItem | null>(null);
  const [supplierCost, setSupplierCost] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [roomCount, setRoomCount] = useState("1");
  const [extraBedCount, setExtraBedCount] = useState("0");
  const [childWithBedCount, setChildWithBedCount] = useState("0");
  const [childNoBedCount, setChildNoBedCount] = useState("0");
  const [mealPlan, setMealPlan] = useState("MAP");
  const [roomType, setRoomType] = useState("");
  const [markupPercent, setMarkupPercent] = useState("10");
  const [gstPercent, setGstPercent] = useState("5");
  const [notes, setNotes] = useState("");
  const [guideRequired, setGuideRequired] = useState("no");
  const [packageOptions, setPackageOptions] = useState<PackageOption[]>([
    { id: "option-1", name: "Deluxe Package · 3 star", hotelMarkup: "10", transportMarkup: "8", activityMarkup: "10", gst: "5" },
    { id: "option-2", name: "Premium Package · 4 star", hotelMarkup: "16", transportMarkup: "10", activityMarkup: "12", gst: "5" }
  ]);
  const [activePackageOptionId, setActivePackageOptionId] = useState("option-1");
  const [familyGroups, setFamilyGroups] = useState<FamilyGroup[]>([
    { id: "family-1", name: "Family 1", adults: "2", children: "0", rooms: "1", extraBeds: "0", childWithBed: "0", childNoBed: "0" }
  ]);
  const [activeFamilyId, setActiveFamilyId] = useState("family-1");
  const [pricingStrategy, setPricingStrategy] = useState<PricingStrategy>("per_person");
  const [gstEnabled, setGstEnabled] = useState(true);
  const [roundTo, setRoundTo] = useState("100");
  const [includeChildCost, setIncludeChildCost] = useState(false);
  const [flightForm, setFlightForm] = useState<FlightForm>({
    tripType: "one_way",
    departureDate: "",
    returnDate: "",
    flightNumber: "",
    fromAirport: "DEL · Indira Gandhi International Airport",
    toAirport: "IXL · Kushok Bakula Rimpochee Airport Leh",
    viaAirport: "SXR · Srinagar International Airport",
    departureTime: "07:05",
    arrivalTime: "08:35",
    cabinClass: "Economy",
    adults: "2",
    children: "0",
    infants: "0",
    netCost: "",
    givenCost: "",
    baggage: "Check-in baggage as per airline fare rules",
    comments: ""
  });
  const [customItem, setCustomItem] = useState({
    type: "activity" as ItineraryItemType,
    title: "",
    cost: "0",
    description: ""
  });
  const [inclusions, setInclusions] = useState(defaultInclusions);
  const [exclusions, setExclusions] = useState(defaultExclusions);
  const [terms, setTerms] = useState(defaultTerms);
  const [internalComments, setInternalComments] = useState("");
  const [customerRemarks, setCustomerRemarks] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [shareChannel, setShareChannel] = useState<ShareChannel>("whatsapp");
  const [shareOptions, setShareOptions] = useState({
    includeIncExc: true,
    includePriceBreakup: true,
    hideTotalPrice: false,
    includeItinerary: true,
    includeTerms: true,
    similarHotelWord: true
  });
  const [taskForm, setTaskForm] = useState({
    comment: "",
    dueDate: "",
    assigneeEmail: "",
    actionable: true
  });
  const [installments, setInstallments] = useState([
    { label: "1st", percentage: "30", amount: "", dueDate: "" },
    { label: "2nd", percentage: "70", amount: "", dueDate: "" }
  ]);
  const [invoiceForm, setInvoiceForm] = useState({
    buyerName: "",
    buyerGst: "",
    hsnSac: "998555",
    taxName: "GST",
    taxType: "GST on package",
    gstPercent: "5",
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: ""
  });
  const [customerForm, setCustomerForm] = useState({
    full_name: "",
    phone: "",
    email: "",
    nationality: "Indian",
    passport_number: ""
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const section = sections.find((item) => item.key === activeSection) ?? sections[0];
  const SectionIcon = section.icon;
  const activePackageOption = packageOptions.find((option) => option.id === activePackageOptionId) ?? packageOptions[0];
  const activeFamily = familyGroups.find((family) => family.id === activeFamilyId) ?? familyGroups[0];
  const allItems = useMemo(() => workspace?.trip.days.flatMap((day) => day.items.map((item) => ({ ...item, day }))) ?? [], [workspace]);
  const isHotelItem = useCallback((row: ItineraryItem & { day: ItineraryDay }) => {
    const title = row.title.toLowerCase();
    return row.type === "hotel" || row.metadata?.dataset_type === "hotel_room_rates" || row.metadata?.dataset_type === "hotels" || title.includes("hotel") || title.includes("stay") || title.includes("camp");
  }, []);
  const isTransportItem = useCallback((row: ItineraryItem & { day: ItineraryDay }) => {
    const title = row.title.toLowerCase();
    return row.type === "transfer" || row.metadata?.dataset_type === "vehicles" || row.metadata?.dataset_type === "routes" || title.includes("transfer") || title.includes("vehicle") || title.includes("innova") || title.includes("crysta");
  }, []);
  const grouped = useMemo(
    () => ({
      hotel: allItems.filter(isHotelItem),
      transfer: allItems.filter((row) => isTransportItem(row) && !isHotelItem(row)),
      activity: allItems.filter((row) => row.type === "activity" && !isHotelItem(row) && !isTransportItem(row)),
      meal: allItems.filter((row) => row.type === "meal"),
      note: allItems.filter((row) => row.type === "note")
    }),
    [allItems, isHotelItem, isTransportItem]
  );

  const liveTotals = useMemo(() => {
    const supplier = allItems.reduce((total, row) => total + Number(row.cost_amount ?? 0), 0);
    const markup = supplier * 0.1;
    const gst = (supplier + markup) * 0.05;
    return { supplier, markup, gst, total: supplier + markup + gst };
  }, [allItems]);

  const selectedHotelName = selectedCatalog ? String(selectedCatalog.hotel_name ?? selectedCatalog.name ?? "") : "";
  const areaOptions = useMemo(() => {
    const imported = catalogItems
      .map((item) => String(metadataValue(item, "destination") ?? metadataValue(item, "area") ?? item.destination ?? item.area ?? item.location ?? ""))
      .filter(Boolean);
    return unique(["Leh", "Nubra", "Pangong", "Hanle", "Tso Moriri", "Kargil", "Sham Valley", ...imported]);
  }, [catalogItems]);
  const hotelScopedItems = useMemo(
    () => selectedHotelName ? catalogItems.filter((item) => String(item.hotel_name ?? item.name ?? "") === selectedHotelName) : catalogItems,
    [catalogItems, selectedHotelName]
  );
  const filteredRows = useMemo(() => catalogItems.filter((item) => {
    if (activeSection !== "hotels") return true;
    if (selectedHotelName && String(item.hotel_name ?? item.name ?? "") !== selectedHotelName) return false;
    if (mealPlan && String(item.meal_plan ?? "").toLowerCase() !== mealPlan.toLowerCase() && activeDataset === "hotel_room_rates") return false;
    if (roomType && String(item.room_type ?? "").toLowerCase() !== roomType.toLowerCase() && activeDataset === "hotel_room_rates") return false;
    return true;
  }), [activeDataset, activeSection, catalogItems, mealPlan, roomType, selectedHotelName]);

  const hotelNames = useMemo(() => unique(catalogItems.map((item) => String(item.hotel_name ?? item.name ?? "")).filter(Boolean)), [catalogItems]);
  const roomTypes = useMemo(() => unique(hotelScopedItems.map((item) => String(item.room_type ?? "")).filter(Boolean)), [hotelScopedItems]);
  const mealPlans = useMemo(() => unique(hotelScopedItems.map((item) => String(item.meal_plan ?? "")).filter(Boolean)), [hotelScopedItems]);
  const baseNetRate = Number(supplierCost || (selectedCatalog ? inferredCost(selectedCatalog, selectedArea) : 0));
  const hotelOccupancyAddon = activeSection === "hotels"
    ? (baseNetRate * 0.35 * Number(extraBedCount || 0)) + (baseNetRate * 0.25 * Number(childWithBedCount || 0))
    : 0;
  const serviceCost = (baseNetRate * Number(quantity || 1) * (activeSection === "hotels" ? Number(roomCount || 1) : 1)) + hotelOccupancyAddon;
  const serviceMarkup = serviceCost * (Number(markupPercent || 0) / 100);
  const serviceGst = gstEnabled ? (serviceCost + serviceMarkup) * (Number(gstPercent || 0) / 100) : 0;
  const autoServiceTotal = serviceCost + serviceMarkup + serviceGst;
  const serviceTotal = Number(sellingPrice || 0) || autoServiceTotal;
  const optionSummaries = useMemo(() => packageOptions.map((option) => {
    const rows = allItems.filter((row) => row.metadata?.package_option_id === option.id || (!row.metadata?.package_option_id && option.id === activePackageOptionId));
    const net = rows.reduce((total, row) => total + Number(row.metadata?.net_rate ?? row.cost_amount ?? 0), 0);
    const given = rows.reduce((total, row) => total + Number(row.metadata?.given_rate ?? row.metadata?.selling_price ?? row.cost_amount ?? 0), 0);
    return { ...option, rows, net, given };
  }), [activePackageOptionId, allItems, packageOptions]);
  const componentBreakdown = useMemo(() => {
    const rows = [
      { label: "Hotels", items: grouped.hotel, markup: Number(activePackageOption?.hotelMarkup ?? 0) },
      { label: "Transport", items: grouped.transfer, markup: Number(activePackageOption?.transportMarkup ?? 0) },
      { label: "Activities", items: grouped.activity, markup: Number(activePackageOption?.activityMarkup ?? 0) },
      { label: "Meals", items: grouped.meal, markup: Number(activePackageOption?.activityMarkup ?? 0) },
      { label: "Flights", items: allItems.filter((row) => row.type === "flight"), markup: 0 }
    ];
    return rows.map((row) => {
      const net = sum(row.items);
      const markup = net * (row.markup / 100);
      const tax = gstEnabled ? (net + markup) * (Number(activePackageOption?.gst ?? 0) / 100) : 0;
      return { ...row, net, markupAmount: markup, tax, total: roundAmount(net + markup + tax, Number(roundTo || 1)) };
    });
  }, [activePackageOption, allItems, grouped.activity, grouped.hotel, grouped.meal, grouped.transfer, gstEnabled, roundTo]);
  const calculatedSellingTotal = componentBreakdown.reduce((total, row) => total + row.total, 0);
  const quoteHistory = useMemo(() => allItems.filter((item) => item.type === "note" && item.metadata?.kind === "quote_history"), [allItems]);
  const taskItems = useMemo(() => allItems.filter((item) => item.type === "note" && item.metadata?.kind === "task"), [allItems]);
  const paymentScheduleItems = useMemo(() => allItems.filter((item) => item.type === "note" && item.metadata?.kind === "payment_schedule"), [allItems]);
  const invoiceItems = useMemo(() => allItems.filter((item) => item.type === "note" && item.metadata?.kind === "invoice"), [allItems]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextWorkspace, nextSuggestions] = await Promise.all([getTripWorkspace(tripId), listSuggestedItineraries(tripId)]);
      setWorkspace(nextWorkspace);
      setSuggestions(nextSuggestions.items);
      setActiveDayId((current) => current ?? nextWorkspace.trip.days[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load booking workspace");
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setMarkupPercent(markupForSection(activeSection, activePackageOption));
    setGstPercent(activePackageOption?.gst ?? "5");
  }, [activeSection, activePackageOption]);

  useEffect(() => {
    if (!activeFamily) return;
    setRoomCount(activeFamily.rooms);
    setExtraBedCount(activeFamily.extraBeds);
    setChildWithBedCount(activeFamily.childWithBed);
    setChildNoBedCount(activeFamily.childNoBed);
  }, [activeFamily]);

  useEffect(() => {
    if (!workspace) return;
    setCustomerForm({
      full_name: workspace.customer?.name ?? "",
      phone: workspace.customer?.phone ?? "",
      email: workspace.customer?.email ?? "",
      nationality: workspace.customer?.nationality ?? "Indian",
      passport_number: workspace.customer?.passport_number ?? ""
    });
    setInvoiceForm((current) => ({
      ...current,
      buyerName: workspace.customer?.name ?? current.buyerName,
      buyerGst: workspace.customer?.gst_number ?? current.buyerGst
    }));
  }, [workspace]);

  useEffect(() => {
    const params = new URLSearchParams({ page: "1", page_size: "50" });
    if (catalogSearch.trim()) params.set("search", catalogSearch.trim());
    if (activeSection === "hotels" && selectedArea) params.set("destination", selectedArea);
    if (activeSection === "meals" && selectedArea) params.set("area", selectedArea);
    if (activeSection === "activities" && selectedArea) params.set("search", catalogSearch.trim() || selectedArea);
    if (activeSection === "transport" && activeDataset === "routes" && selectedArea) params.set("search", catalogSearch.trim() || selectedArea);
    void searchCatalog(activeDataset, params)
      .then((response) => setCatalogItems(response.items))
      .catch(() => setCatalogItems([]));
  }, [activeDataset, activeSection, catalogSearch, selectedArea]);

  function switchSection(next: WorkspaceSection) {
    setActiveSection(next.key);
    setActiveDataset(next.datasets[0]);
    setSelectedCatalog(null);
    setCatalogSearch("");
    setSupplierCost("");
    setSellingPrice("");
    if (next.key === "hotels") setActiveDataset("hotel_room_rates");
    setMarkupPercent(markupForSection(next.key, activePackageOption));
    setGstPercent(activePackageOption?.gst ?? "5");
  }

  function updatePackageOption(id: string, patch: Partial<PackageOption>) {
    setPackageOptions((options) => options.map((option) => option.id === id ? { ...option, ...patch } : option));
  }

  function addPackageOption() {
    const nextNumber = packageOptions.length + 1;
    const next = {
      id: `option-${Date.now()}`,
      name: `Custom Package ${nextNumber}`,
      hotelMarkup: "12",
      transportMarkup: "8",
      activityMarkup: "10",
      gst: "5"
    };
    setPackageOptions((options) => [...options, next]);
    setActivePackageOptionId(next.id);
  }

  function copyPackageOption() {
    if (!activePackageOption) return;
    const next = {
      ...activePackageOption,
      id: `option-${Date.now()}`,
      name: `${activePackageOption.name} copy`
    };
    setPackageOptions((options) => [...options, next]);
    setActivePackageOptionId(next.id);
  }

  function removePackageOption(id: string) {
    if (packageOptions.length <= 1) return;
    setPackageOptions((options) => options.filter((option) => option.id !== id));
    if (activePackageOptionId === id) setActivePackageOptionId(packageOptions.find((option) => option.id !== id)?.id ?? "option-1");
  }

  function updateFamily(id: string, patch: Partial<FamilyGroup>) {
    setFamilyGroups((families) => families.map((family) => family.id === id ? { ...family, ...patch } : family));
  }

  function addFamilyGroup() {
    const nextNumber = familyGroups.length + 1;
    const next = { id: `family-${Date.now()}`, name: `Family ${nextNumber}`, adults: "2", children: "0", rooms: "1", extraBeds: "0", childWithBed: "0", childNoBed: "0" };
    setFamilyGroups((families) => [...families, next]);
    setActiveFamilyId(next.id);
  }

  function chooseCatalog(item: CatalogItem | null) {
    setSelectedCatalog(item);
    if (!item) {
      setSupplierCost("");
      setSellingPrice("");
      return;
    }
    const cost = inferredCost(item, selectedArea);
    setSupplierCost(cost);
    setSellingPrice("");
    if (item.meal_plan) setMealPlan(String(item.meal_plan));
    if (item.room_type) setRoomType(String(item.room_type));
  }

  function chooseHotelName(name: string) {
    const candidates = catalogItems.filter((item) => String(item.hotel_name ?? item.name ?? "") === name);
    const match = candidates.find((item) => String(item.meal_plan ?? "").toLowerCase() === mealPlan.toLowerCase()) ?? candidates[0] ?? null;
    chooseCatalog(match);
  }

  function chooseHotelRate(nextRoomType = roomType, nextMealPlan = mealPlan) {
    const hotelName = String(selectedCatalog?.hotel_name ?? selectedCatalog?.name ?? "");
    if (!hotelName) return;
    const match = catalogItems.find((item) =>
      String(item.hotel_name ?? item.name ?? "") === hotelName &&
      (!nextRoomType || String(item.room_type ?? "") === nextRoomType) &&
      (!nextMealPlan || String(item.meal_plan ?? "") === nextMealPlan)
    ) ?? selectedCatalog;
    chooseCatalog(match);
  }

  async function handleUseTemplate(templateId: string) {
    setSaving(true);
    setError(null);
    try {
      await applySuggestedItinerary(tripId, templateId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to use suggested itinerary");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCustomer() {
    if (!customerForm.full_name.trim()) {
      setError("Customer name is required before saving guest details.");
      return;
    }
    if (!isCompletePhone(customerForm.phone)) {
      setError("Phone must have a country code and exactly 10 digits after it.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateTripCustomer(tripId, {
        full_name: customerForm.full_name.trim(),
        phone: customerForm.phone.trim() || null,
        email: customerForm.email.trim() || null,
        nationality: customerForm.nationality.trim() || null,
        passport_number: customerForm.passport_number.trim() || null
      });
      setWorkspace(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save customer details");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTrip() {
    if (!window.confirm("Delete this itinerary and booking workspace? This cannot be undone.")) return;
    setSaving(true);
    setError(null);
    try {
      await deleteItinerary(tripId);
      router.push("/trips");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete itinerary");
      setSaving(false);
    }
  }

  async function handleAddCatalog() {
    if (!selectedCatalog || !activeDayId) return;
    if (activeSection === "hotels" && activeFamily && Number(roomCount || 0) !== Number(activeFamily.rooms || 0)) {
      setError(`Room mismatch for ${activeFamily.name}: query has ${activeFamily.rooms} room(s), but hotel selection has ${roomCount || 0}. Update the family rooming or select the same room count.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const familySummary = activeFamily
        ? `${activeFamily.name}: ${activeFamily.adults} adult(s), ${activeFamily.children} child(ren), ${roomCount} room(s), ${extraBedCount} extra bed(s), CWEB ${childWithBedCount}, CNB ${childNoBedCount}`
        : "";
      const optionSummary = activePackageOption ? `Package option: ${activePackageOption.name}` : "";
      const enrichedNotes = [optionSummary, familySummary, notes].filter(Boolean).join("\n");
      await addCatalogItemToTrip(tripId, {
        dataset_type: activeDataset,
        catalog_id: selectedCatalog.id,
        day_id: activeDayId,
        service_type: section.serviceType,
        quantity,
        supplier_cost: String(serviceCost),
        selling_price: sellingPrice || null,
        markup_percent: markupPercent || (activeSection === "transport" ? "8" : "10"),
        tax_percent: gstPercent || "5",
        currency: String(selectedCatalog.currency || "INR"),
        meal_plan: activeSection === "hotels" ? mealPlan : null,
        room_type: roomType || String(selectedCatalog.room_type ?? ""),
        package_option_id: activePackageOption?.id ?? null,
        package_option_name: activePackageOption?.name ?? null,
        family_group_id: activeFamily?.id ?? null,
        family_group_name: activeFamily?.name ?? null,
        room_count: activeSection === "hotels" ? Number(roomCount || 0) : null,
        adult_count: activeFamily ? Number(activeFamily.adults || 0) : null,
        child_count: activeFamily ? Number(activeFamily.children || 0) : null,
        extra_bed_count: activeSection === "hotels" ? Number(extraBedCount || 0) : null,
        child_with_bed_count: activeSection === "hotels" ? Number(childWithBedCount || 0) : null,
        child_no_bed_count: activeSection === "hotels" ? Number(childNoBedCount || 0) : null,
        net_rate: String(serviceCost),
        given_rate: String(serviceTotal),
        notes: enrichedNotes || null
      });
      setSelectedCatalog(null);
      setSupplierCost("");
      setSellingPrice("");
      setQuantity("1");
      setRoomType("");
      setNotes("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add item");
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateQuote() {
    setSaving(true);
    setError(null);
    try {
      await generateTripQuotation(tripId, {
        ...pricingDefaults,
        hotel_markup_percent: activePackageOption?.hotelMarkup ?? pricingDefaults.hotel_markup_percent,
        transport_markup_percent: activePackageOption?.transportMarkup ?? pricingDefaults.transport_markup_percent,
        activity_markup_percent: activePackageOption?.activityMarkup ?? pricingDefaults.activity_markup_percent,
        default_markup_percent: activePackageOption?.activityMarkup ?? pricingDefaults.default_markup_percent,
        gst_percent: gstEnabled ? activePackageOption?.gst ?? pricingDefaults.gst_percent : "0",
        inclusions,
        exclusions,
        terms: [terms, internalComments ? `Internal comments: ${internalComments}` : "", customerRemarks ? `Customer remarks: ${customerRemarks}` : ""].filter(Boolean).join("\n\n")
      });
      const targetDayId = workspace?.trip.days[0]?.id;
      if (targetDayId) {
        await createItineraryItem(tripId, targetDayId, {
          type: "note",
          title: `Quote snapshot · ₹${Math.round(calculatedSellingTotal).toLocaleString("en-IN")}`,
          description: `Saved quote for ${activePackageOption?.name ?? "selected package"}`,
          cost_amount: String(calculatedSellingTotal),
          cost_currency: "INR",
          metadata: {
            kind: "quote_history",
            package_option_id: activePackageOption?.id,
            package_option_name: activePackageOption?.name,
            pricing_strategy: pricingStrategy,
            gst_enabled: gstEnabled,
            round_to: roundTo,
            component_breakdown: componentBreakdown,
            inclusions,
            exclusions,
            terms,
            customer_remarks: customerRemarks,
            internal_comments: internalComments,
            created_at: new Date().toISOString()
          }
        });
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate quotation");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddDay() {
    setSaving(true);
    setError(null);
    try {
      const last = workspace?.trip.days.at(-1);
      const date = last?.date ? addDays(last.date, 1) : null;
      const day = await createItineraryDay(tripId, { title: `Day ${(last?.day_number ?? 0) + 1}`, date });
      setActiveDayId(day.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add day");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteDay(day: ItineraryDay) {
    if ((workspace?.trip.days.length ?? 0) <= 1) {
      setError("At least one itinerary day is required.");
      return;
    }
    if (!window.confirm(`Delete Day ${day.day_number} and all items inside it?`)) return;
    setSaving(true);
    setError(null);
    try {
      await deleteItineraryDay(tripId, day.id);
      setActiveDayId((current) => current === day.id ? workspace?.trip.days.find((row) => row.id !== day.id)?.id ?? null : current);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete day");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCustomItem(targetDayId = activeDayId) {
    if (!targetDayId || !customItem.title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await createItineraryItem(tripId, targetDayId, {
        type: customItem.type,
        title: customItem.title.trim(),
        description: customItem.description.trim() || null,
        cost_amount: customItem.cost || "0",
        cost_currency: "INR",
        metadata: {
          package_option_id: activePackageOption?.id,
          package_option_name: activePackageOption?.name,
          manually_added: true
        }
      });
      setCustomItem({ type: "activity", title: "", cost: "0", description: "" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add itinerary item");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmBooking() {
    setSaving(true);
    setError(null);
    try {
      await confirmTrip(tripId);
      router.push("/operations");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm booking");
      setSaving(false);
    }
  }

  async function handleSaveTask() {
    if (!workspace?.trip.days[0]?.id || !taskForm.comment.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await createItineraryItem(tripId, workspace.trip.days[0].id, {
        type: "note",
        title: taskForm.actionable ? `Task · ${taskForm.comment.slice(0, 48)}` : `Comment · ${taskForm.comment.slice(0, 48)}`,
        description: taskForm.comment.trim(),
        cost_amount: "0",
        cost_currency: "INR",
        metadata: {
          kind: "task",
          actionable: taskForm.actionable,
          due_date: taskForm.dueDate,
          assignee_email: taskForm.assigneeEmail,
          reminder_channel: taskForm.assigneeEmail ? "email" : "workspace",
          reminder_status: taskForm.assigneeEmail ? "ready_for_scheduler" : "workspace_only"
        }
      });
      setTaskForm({ comment: "", dueDate: "", assigneeEmail: "", actionable: true });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save task/comment");
    } finally {
      setSaving(false);
    }
  }

  async function handleSavePaymentSchedule() {
    if (!workspace?.trip.days[0]?.id) return;
    setSaving(true);
    setError(null);
    try {
      const rows = normalizedInstallments(installments, calculatedSellingTotal);
      await createItineraryItem(tripId, workspace.trip.days[0].id, {
        type: "note",
        title: `Payment schedule · ₹${Math.round(calculatedSellingTotal).toLocaleString("en-IN")}`,
        description: rows.map((row) => `${row.label}: ₹${row.amount.toLocaleString("en-IN")} due ${row.dueDate || "TBD"}`).join("\n"),
        cost_amount: String(calculatedSellingTotal),
        cost_currency: "INR",
        metadata: {
          kind: "payment_schedule",
          installments: rows,
          total: calculatedSellingTotal,
          created_at: new Date().toISOString()
        }
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save payment schedule");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveInvoice() {
    if (!workspace?.trip.days[0]?.id) return;
    setSaving(true);
    setError(null);
    try {
      const invoice = buildInvoiceSummary(workspace, componentBreakdown, invoiceForm, calculatedSellingTotal);
      await createItineraryItem(tripId, workspace.trip.days[0].id, {
        type: "note",
        title: `Invoice · ₹${Math.round(invoice.total).toLocaleString("en-IN")}`,
        description: `${invoiceForm.taxType} · HSN/SAC ${invoiceForm.hsnSac}`,
        cost_amount: String(invoice.total),
        cost_currency: "INR",
        metadata: {
          kind: "invoice",
          ...invoice,
          form: invoiceForm,
          created_at: new Date().toISOString()
        }
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save invoice");
    } finally {
      setSaving(false);
    }
  }

  function printCustomerQuote() {
    if (!workspace) return;
    const html = buildQuoteHtml({
      workspace,
      options: optionSummaries,
      breakdown: componentBreakdown,
      items: allItems,
      inclusions,
      exclusions,
      terms,
      remarks: customerRemarks,
      shareOptions
    });
    openPrintableWindow("VoyageOS Quote", html);
  }

  function printInvoice() {
    if (!workspace) return;
    const invoice = buildInvoiceSummary(workspace, componentBreakdown, invoiceForm, calculatedSellingTotal);
    openPrintableWindow("VoyageOS Invoice", buildInvoiceHtml(workspace, invoiceForm, invoice, componentBreakdown));
  }

  async function handleAddFlight() {
    if (!activeDayId) return;
    setSaving(true);
    setError(null);
    try {
      const net = Number(flightForm.netCost || 0);
      const given = Number(flightForm.givenCost || flightForm.netCost || 0);
      await createItineraryItem(tripId, activeDayId, {
        type: "flight",
        title: `${flightForm.fromAirport.split(" · ")[0]} to ${flightForm.toAirport.split(" · ")[0]}${flightForm.flightNumber ? ` · ${flightForm.flightNumber}` : ""}`,
        description: `${flightForm.tripType.replace("_", " ")} flight. ${flightForm.cabinClass}. ${flightForm.baggage}. ${flightForm.comments}`.trim(),
        cost_amount: String(net),
        cost_currency: "INR",
        metadata: {
          package_option_id: activePackageOption?.id,
          package_option_name: activePackageOption?.name,
          trip_type: flightForm.tripType,
          departure_date: flightForm.departureDate,
          return_date: flightForm.returnDate,
          flight_number: flightForm.flightNumber,
          from_airport: flightForm.fromAirport,
          to_airport: flightForm.toAirport,
          departure_time: flightForm.departureTime,
          arrival_time: flightForm.arrivalTime,
          cabin_class: flightForm.cabinClass,
          adults: flightForm.adults,
          children: flightForm.children,
          infants: flightForm.infants,
          net_rate: String(net),
          given_rate: String(given)
        }
      });
      setFlightForm((current) => ({ ...current, flightNumber: "", netCost: "", givenCost: "", comments: "" }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add flight");
    } finally {
      setSaving(false);
    }
  }

  function downloadWorkspaceCsv() {
    if (!workspace) return;
    const rows = [
      ["Day", "Date", "Type", "Title", "Net Cost", "Given Cost", "Package Option", "Family", "Notes"],
      ...allItems.map((item) => [
        `Day ${item.day.day_number}`,
        item.day.date ?? "",
        item.type,
        item.title,
        String(item.metadata?.net_rate ?? item.cost_amount ?? "0"),
        String(item.metadata?.given_rate ?? item.metadata?.selling_price ?? item.cost_amount ?? "0"),
        String(item.metadata?.package_option_name ?? ""),
        String(item.metadata?.family_group_name ?? ""),
        item.description ?? ""
      ])
    ];
    downloadText(`${workspace.trip.title.replace(/\W+/g, "-").toLowerCase()}-cost-breakup.csv`, rows.map((row) => row.map(csvCell).join(",")).join("\n"), "text/csv");
  }

  function downloadPackageWord() {
    if (!workspace) return;
    const body = packageShareMessage(workspace.trip.title, optionSummaries, componentBreakdown, allItems, inclusions, exclusions, terms, customerRemarks);
    downloadText(`${workspace.trip.title.replace(/\W+/g, "-").toLowerCase()}-package.doc`, body, "application/msword");
  }

  async function copyFormattedShareMessage() {
    if (!workspace) return;
    const text = buildShareText({ workspace, options: optionSummaries, breakdown: componentBreakdown, items: allItems, inclusions, exclusions, terms, remarks: customerRemarks, shareOptions });
    await navigator.clipboard.writeText(text);
    setError("Formatted WhatsApp/email package message copied.");
  }

  async function handleItemChange(item: ItineraryItem, patch: Partial<{ title: string; cost_amount: string; description: string }>) {
    setSaving(true);
    try {
      await updateItineraryItem(tripId, item.id, { type: item.type, title: patch.title ?? item.title, description: patch.description ?? item.description, cost_amount: patch.cost_amount ?? item.cost_amount ?? "0" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update itinerary item");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteItem(itemId: string) {
    setSaving(true);
    try {
      await deleteItineraryItem(tripId, itemId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete itinerary item");
    } finally {
      setSaving(false);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!workspace || !over || active.id === over.id) return;
    const source = allItems.find((row) => row.id === active.id);
    const target = allItems.find((row) => row.id === over.id);
    if (!source || !target) return;
    const targetDayItems = target.day.items;
    const reordered = arrayMove(targetDayItems, targetDayItems.findIndex((item) => item.id === String(active.id)), targetDayItems.findIndex((item) => item.id === String(over.id)));
    setSaving(true);
    try {
      if (source.day.id === target.day.id) {
        await reorderItineraryItems(tripId, source.day.id, reordered.map((item) => item.id));
      } else {
        await moveItineraryItem(tripId, source.id, target.day.id, [...targetDayItems.map((item) => item.id), source.id]);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reorder itinerary");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !workspace) {
    return <div className="min-h-screen bg-[#eef3f8] p-6 text-slate-500">Loading Booking Workspace...</div>;
  }

  if (!workspace) {
    return <div className="min-h-screen bg-[#eef3f8] p-6 text-red-600">{error ?? "Trip not found"}</div>;
  }

  return (
    <div className="min-h-screen bg-[#eef3f8] pb-24">
      <header className="sticky top-0 z-30 border-b border-white/70 bg-white/95 px-4 py-4 backdrop-blur md:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <Link href="/trips" className="mt-1 rounded-full border border-slate-200 bg-white p-2 shadow-sm" aria-label="Back to trips">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Booking Workspace · Trip #{workspace.trip.id.slice(0, 5)}</p>
              <input
                className="mt-1 w-full max-w-4xl bg-transparent text-2xl font-semibold tracking-tight outline-none"
                value={workspace.trip.title}
                onChange={(event) => setWorkspace({ ...workspace, trip: { ...workspace.trip, title: event.target.value } })}
                onBlur={(event) => void updateItinerary(tripId, { title: event.target.value })}
              />
              <p className="text-sm text-slate-500">Everything for this booking stays on this page: itinerary, hotels, transport, meals, pricing, quotation, and confirmation.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>{workspace.trip.status.replace("_", " ")}</Badge>
            <Button variant="outline" onClick={handleDeleteTrip} disabled={saving}>
              <Trash2 className="h-4 w-4 text-red-600" /> Delete Itinerary
            </Button>
            <Button variant="outline" onClick={handleGenerateQuote} disabled={saving}>
              <FileText className="h-4 w-4" /> Generate Quote
            </Button>
            <Button onClick={handleConfirmBooking} disabled={saving}>
              <CheckCircle2 className="h-4 w-4" /> Confirm Booking
            </Button>
          </div>
        </div>
      </header>

      {error ? <div className="mx-auto mt-4 max-w-7xl rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}

      <main className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
        <FlowStep number="1" title="Customer">
          <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              <label className="block space-y-2 text-sm xl:col-span-2">
                <RequiredLabel>Guest / customer name</RequiredLabel>
                <Input value={customerForm.full_name} onChange={(event) => setCustomerForm({ ...customerForm, full_name: event.target.value })} placeholder="Aarav Sharma" />
              </label>
              <label className="block space-y-2 text-sm">
                <Label>Phone</Label>
                <Input inputMode="tel" value={customerForm.phone} onChange={(event) => setCustomerForm({ ...customerForm, phone: formatPhoneInput(event.target.value) })} placeholder="+91 9876543210" />
              </label>
              <label className="block space-y-2 text-sm">
                <Label>Email</Label>
                <Input value={customerForm.email} onChange={(event) => setCustomerForm({ ...customerForm, email: event.target.value })} placeholder="guest@email.com" />
              </label>
              <label className="block space-y-2 text-sm">
                <Label>Nationality</Label>
                <Input value={customerForm.nationality} onChange={(event) => setCustomerForm({ ...customerForm, nationality: event.target.value })} />
              </label>
              <label className="block space-y-2 text-sm md:col-span-2">
                <Label>Passport / ID</Label>
                <Input value={customerForm.passport_number} onChange={(event) => setCustomerForm({ ...customerForm, passport_number: event.target.value })} placeholder="Optional for domestic trips" />
              </label>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold">{workspace.customer ? "Linked customer" : "No customer linked yet"}</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">Save guest details here. The same customer can later hold documents, notes, invoices, payments, and previous trips.</p>
              <Button className="mt-4 w-full" onClick={handleSaveCustomer} disabled={saving}>{workspace.customer ? "Update customer" : "Save customer"}</Button>
            </div>
          </div>
        </FlowStep>

        <FlowStep number="2" title="Trip Summary">
          <div className="grid gap-3 md:grid-cols-4">
            <EditableInfo label="Destination" value={workspace.trip.destination} onSave={(value) => updateItinerary(tripId, { destination: value }).then(load)} />
            <EditableInfo label="Start date" value={workspace.trip.start_date ?? ""} type="date" onSave={(value) => updateItinerary(tripId, { start_date: value || null }).then(load)} />
            <EditableInfo label="End date" value={workspace.trip.end_date ?? ""} type="date" onSave={(value) => updateItinerary(tripId, { end_date: value || null }).then(load)} />
            <EditableInfo label="Travelers" value={String(workspace.trip.traveler_count)} type="number" onSave={(value) => updateItinerary(tripId, { traveler_count: Number(value || 1) }).then(load)} />
          </div>
        </FlowStep>

        <FlowStep number="3" title="Package Options and Families">
          <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold">Package types / options</h3>
                  <p className="mt-1 text-sm text-slate-500">Create multiple package combinations for the same client, then add hotels, transport, meals, guides, and activities under the selected option.</p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={copyPackageOption}><Copy className="h-4 w-4" /> Copy</Button>
                  <Button type="button" size="sm" onClick={addPackageOption}><Plus className="h-4 w-4" /> Add option</Button>
                </div>
              </div>
              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                {packageOptions.map((option, index) => {
                  const summary = optionSummaries.find((row) => row.id === option.id);
                  return (
                    <div
                      key={option.id}
                      onClick={() => setActivePackageOptionId(option.id)}
                      className={`rounded-2xl border p-4 text-left transition ${activePackageOptionId === option.id ? "border-blue-400 bg-white shadow-sm" : "border-slate-200 bg-white/70 hover:bg-white"}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Option {index + 1}</p>
                          <Input
                            className="mt-2 bg-white font-semibold"
                            value={option.name}
                            onClick={(event) => event.stopPropagation()}
                            onChange={(event) => updatePackageOption(option.id, { name: event.target.value })}
                          />
                        </div>
                        {packageOptions.length > 1 ? (
                          <span
                            role="button"
                            tabIndex={0}
                            className="rounded-full border border-red-100 px-2 py-1 text-xs text-red-600"
                            onClick={(event) => {
                              event.stopPropagation();
                              removePackageOption(option.id);
                            }}
                          >
                            Delete
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-3 grid grid-cols-4 gap-2">
                        <MiniInput label="Hotel margin % on net" value={option.hotelMarkup} onChange={(value) => updatePackageOption(option.id, { hotelMarkup: value })} />
                        <MiniInput label="Transport margin % on net" value={option.transportMarkup} onChange={(value) => updatePackageOption(option.id, { transportMarkup: value })} />
                        <MiniInput label="Activities/meals margin % on net" value={option.activityMarkup} onChange={(value) => updatePackageOption(option.id, { activityMarkup: value })} />
                        <MiniInput label="GST % on package" value={option.gst} onChange={(value) => updatePackageOption(option.id, { gst: value })} />
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                        <Info label="Rows" value={String(summary?.rows.length ?? 0)} />
                        <Info label="Net" value={`₹${Math.round(summary?.net ?? 0).toLocaleString("en-IN")}`} />
                        <Info label="Given" value={`₹${Math.round(summary?.given ?? 0).toLocaleString("en-IN")}`} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold">Families / rooming</h3>
                  <p className="mt-1 text-sm text-slate-500">Use when one agency trip has multiple families needing different rooming, extra beds, or hotel standards.</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addFamilyGroup}><UsersRound className="h-4 w-4" /> Add</Button>
              </div>
              <div className="mt-4 space-y-3">
                {familyGroups.map((family) => (
                  <div
                    key={family.id}
                    onClick={() => setActiveFamilyId(family.id)}
                    className={`w-full rounded-2xl border p-3 text-left ${activeFamilyId === family.id ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-slate-50"}`}
                  >
                    <Input value={family.name} className="bg-white font-semibold" onClick={(event) => event.stopPropagation()} onChange={(event) => updateFamily(family.id, { name: event.target.value })} />
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <MiniInput label="Adults" value={family.adults} onChange={(value) => updateFamily(family.id, { adults: value })} />
                      <MiniInput label="Children" value={family.children} onChange={(value) => updateFamily(family.id, { children: value })} />
                      <MiniInput label="Rooms" value={family.rooms} onChange={(value) => updateFamily(family.id, { rooms: value })} />
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <MiniInput label="Extra bed" value={family.extraBeds} onChange={(value) => updateFamily(family.id, { extraBeds: value })} />
                      <MiniInput label="CWEB" value={family.childWithBed} onChange={(value) => updateFamily(family.id, { childWithBed: value })} />
                      <MiniInput label="CNB" value={family.childNoBed} onChange={(value) => updateFamily(family.id, { childNoBed: value })} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </FlowStep>

        <FlowStep
          number="4"
          title={
            <span className="flex flex-wrap items-center gap-3">
              Day-wise Itinerary Timeline
              <Button type="button" size="sm" onClick={handleAddDay} disabled={saving}><Plus className="h-4 w-4" /> Add day</Button>
            </span>
          }
        >
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <div className="grid gap-4 xl:grid-cols-[1fr_330px]">
              <div className="grid gap-3 lg:grid-cols-2">
                {workspace.trip.days.map((day) => (
                  <div key={day.id} className={`rounded-2xl border p-4 ${activeDayId === day.id ? "border-blue-300 bg-blue-50/40" : "border-slate-200 bg-white"}`}>
                    <div className="flex w-full items-center justify-between gap-3">
                      <button className="flex flex-1 items-center justify-between text-left" onClick={() => setActiveDayId(day.id)}>
                        <span className="font-semibold">Day {day.day_number}</span>
                        <span className="text-xs text-slate-500">{day.date ?? "Date TBD"}</span>
                      </button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => void handleDeleteDay(day)} disabled={saving}>
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                    <SortableContext items={day.items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
                      <div className="mt-3 space-y-2">
                        {day.items.map((item) => (
                          <TimelineItem key={item.id} item={item} onChange={handleItemChange} onDelete={handleDeleteItem} />
                        ))}
                        {!day.items.length ? <EmptyLine text="Use a template or add hotels, activities, transport, and meals to this day." /> : null}
                      </div>
                    </SortableContext>
                    <div className="mt-3 grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-[130px_1fr_120px_auto]">
                      <Select value={activeDayId === day.id ? customItem.type : "activity"} onChange={(event) => {
                        setActiveDayId(day.id);
                        setCustomItem((current) => ({ ...current, type: event.target.value as ItineraryItemType }));
                      }}>
                        {["activity", "hotel", "transfer", "meal", "flight", "note"].map((type) => <option key={type} value={type}>{type}</option>)}
                      </Select>
                      <Input
                        value={activeDayId === day.id ? customItem.title : ""}
                        onFocus={() => setActiveDayId(day.id)}
                        onChange={(event) => setCustomItem((current) => ({ ...current, title: event.target.value }))}
                        placeholder={`Add item to Day ${day.day_number}`}
                      />
                      <Input
                        value={activeDayId === day.id ? customItem.cost : "0"}
                        onFocus={() => setActiveDayId(day.id)}
                        onChange={(event) => setCustomItem((current) => ({ ...current, cost: event.target.value }))}
                        placeholder="INR cost"
                      />
                      <Button type="button" onClick={() => {
                        setActiveDayId(day.id);
                        void handleAddCustomItem(day.id);
                      }} disabled={saving || activeDayId !== day.id || !customItem.title.trim()}>Add</Button>
                    </div>
                  </div>
                ))}
              </div>
              <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">Package suggestions</h3>
                    <p className="mt-1 text-xs leading-5 text-slate-500">Imported templates only. Use one, then edit any day, hotel, transport, or cost.</p>
                  </div>
                  <Link href="/itineraries" className="text-xs font-semibold text-blue-700">AI generator</Link>
                </div>
                <div className="mt-4 space-y-3">
                  {suggestions.slice(0, 3).map((suggestion) => (
                    <div key={suggestion.template_id} className="rounded-xl border border-slate-200 bg-white p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">{suggestion.package_name}</p>
                          <p className="mt-1 text-xs text-slate-500">{suggestion.days} days / {Math.max(suggestion.days - 1, 0)} nights</p>
                          <p className="mt-1 text-xs text-slate-500">{suggestion.night_stays.join(" → ") || "Route from template"}</p>
                        </div>
                        <Badge>Template</Badge>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                        <span>{suggestion.template_rows} rows</span>
                        <strong className="text-slate-900">₹{Number(suggestion.average_cost).toLocaleString("en-IN")}</strong>
                      </div>
                      <Button className="mt-3 w-full" size="sm" onClick={() => void handleUseTemplate(suggestion.template_id)} disabled={saving}>Use and edit</Button>
                    </div>
                  ))}
                  {!suggestions.length ? <EmptyLine text="No matching imported package template yet." /> : null}
                </div>
              </aside>
            </div>
          </DndContext>
        </FlowStep>

        <FlowStep number="5" title="Hotels, Activities, Transport, Meals, Guides">
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">
            {sections.map((item) => {
              const Icon = item.icon;
              return (
                <Button key={item.key} variant={activeSection === item.key ? "default" : "outline"} onClick={() => switchSection(item)} className="min-w-32 justify-start">
                  <Icon className="h-4 w-4" /> {item.title}
                </Button>
              );
            })}
          </div>
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50">
            <div className="grid border-b border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 lg:grid-cols-[160px_1fr_360px]">
              <span>{section.title}</span>
              <span>Selection details</span>
              <span>Live price</span>
            </div>
            <div className="grid gap-0 lg:grid-cols-[160px_1fr_360px]">
              <div className="border-b border-slate-200 p-4 lg:border-b-0 lg:border-r">
                <div className="flex items-center gap-2 font-semibold">
                  <SectionIcon className="h-5 w-5 text-blue-600" />
                  {section.title}
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">{section.subtitle}</p>
                <label className="mt-4 block space-y-2 text-xs font-medium text-slate-600">
                  Source
                  <Select value={activeDataset} onChange={(event) => { setActiveDataset(event.target.value as CatalogDataset); chooseCatalog(null); }}>
                    {section.datasets.map((dataset) => <option key={dataset} value={dataset}>{dataset.replaceAll("_", " ")}</option>)}
                  </Select>
                </label>
              </div>

              <div className="space-y-4 border-b border-slate-200 p-4 lg:border-b-0 lg:border-r">
                <div className="grid gap-3 md:grid-cols-1">
                  <label className="block space-y-2 text-sm">
                    <RequiredLabel>Day / night</RequiredLabel>
                    <Select value={activeDayId ?? ""} onChange={(event) => setActiveDayId(event.target.value)}>
                      {workspace.trip.days.map((day) => <option key={day.id} value={day.id}>Day {day.day_number}{day.date ? ` · ${day.date}` : ""}</option>)}
                    </Select>
                  </label>
                </div>

                <div className="grid gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-3 md:grid-cols-2">
                  <label className="block space-y-2 text-sm">
                    <RequiredLabel>Target package option</RequiredLabel>
                    <Select value={activePackageOptionId} onChange={(event) => setActivePackageOptionId(event.target.value)}>
                      {packageOptions.map((option, index) => <option key={option.id} value={option.id}>Option {index + 1}: {option.name}</option>)}
                    </Select>
                  </label>
                  <label className="block space-y-2 text-sm">
                    <RequiredLabel>Family / rooming group</RequiredLabel>
                    <Select value={activeFamilyId} onChange={(event) => setActiveFamilyId(event.target.value)}>
                      {familyGroups.map((family) => <option key={family.id} value={family.id}>{family.name} · {family.adults}A {family.children}C · {family.rooms} room(s)</option>)}
                    </Select>
                  </label>
                </div>

                {activeSection === "hotels" ? (
                  <div className="grid gap-3 md:grid-cols-5">
                    <label className="block space-y-2 text-sm">
                      <RequiredLabel>Location</RequiredLabel>
                      <Select value={selectedArea} onChange={(event) => {
                        setSelectedArea(event.target.value);
                        chooseCatalog(null);
                        setRoomType("");
                      }}>
                        {areaOptions.map((area) => <option key={area} value={area}>{area}</option>)}
                      </Select>
                    </label>
                    <label className="block space-y-2 text-sm md:col-span-2">
                      <RequiredLabel>Hotel</RequiredLabel>
                      <Select value={selectedCatalog ? String(selectedCatalog.hotel_name ?? selectedCatalog.name ?? "") : ""} onChange={(event) => chooseHotelName(event.target.value)}>
                        <option value="">Select hotel</option>
                        {hotelNames.map((name) => <option key={name} value={name}>{name}</option>)}
                      </Select>
                    </label>
                    <label className="block space-y-2 text-sm">
                      <RequiredLabel>Room type</RequiredLabel>
                      <Select value={roomType} onChange={(event) => {
                        const value = event.target.value;
                        setRoomType(value);
                        chooseHotelRate(value, mealPlan);
                      }}>
                        <option value="">Select room</option>
                        {roomTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                      </Select>
                    </label>
                    <label className="block space-y-2 text-sm">
                      <RequiredLabel>Meal plan</RequiredLabel>
                      <Select value={mealPlan} onChange={(event) => {
                        const value = event.target.value;
                        setMealPlan(value);
                        chooseHotelRate(roomType, value);
                      }}>
                        {(mealPlans.length ? mealPlans : ["EP", "CP", "MAP", "AP"]).map((plan) => <option key={plan} value={plan}>{plan}</option>)}
                      </Select>
                    </label>
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-[180px_1fr]">
                    <label className="block space-y-2 text-sm">
                      <Label>{activeSection === "guides" ? "Guide required?" : "Required?"}</Label>
                      <Select value={activeSection === "guides" ? guideRequired : "yes"} onChange={(event) => setGuideRequired(event.target.value)} disabled={activeSection !== "guides"}>
                        <option value="yes">Yes</option>
                        <option value="no">No</option>
                      </Select>
                    </label>
                    <label className="block space-y-2 text-sm">
                      <RequiredLabel>{section.title === "Transport" ? "Transport service" : section.title === "Activities" ? "Activity" : section.title === "Guides" ? "Guide" : "Meal / restaurant"}</RequiredLabel>
                      <Select value={selectedCatalog?.id ?? ""} onChange={(event) => chooseCatalog(catalogItems.find((item) => item.id === event.target.value) ?? null)} disabled={activeSection === "guides" && guideRequired === "no"}>
                        <option value="">Select from imported database</option>
                        {catalogItems.map((item) => <option key={item.id} value={item.id}>{catalogName(item)} · {catalogSubtitle(item)}</option>)}
                      </Select>
                    </label>
                  </div>
                )}

                <div className="grid gap-3 md:grid-cols-5">
                  <label className="block space-y-2 text-sm">
                    <RequiredLabel>Qty</RequiredLabel>
                    <Select value={quantity} onChange={(event) => setQuantity(event.target.value)}>
                      {positiveNumberOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                    </Select>
                  </label>
                  <label className="block space-y-2 text-sm">
                    <RequiredLabel>Supplier cost</RequiredLabel>
                    <Input value={supplierCost} onChange={(event) => setSupplierCost(event.target.value)} />
                  </label>
                  <label className="block space-y-2 text-sm">
                    <Label>Markup %</Label>
                    <Input value={markupPercent} onChange={(event) => setMarkupPercent(event.target.value)} />
                  </label>
                  <label className="block space-y-2 text-sm">
                    <Label>GST %</Label>
                    <Input value={gstPercent} onChange={(event) => setGstPercent(event.target.value)} />
                  </label>
                  <label className="block space-y-2 text-sm">
                    <Label>Client selling</Label>
                    <Input value={sellingPrice} onChange={(event) => setSellingPrice(event.target.value)} placeholder={`Auto ₹${Math.round(autoServiceTotal).toLocaleString("en-IN")}`} />
                  </label>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                  Live selling calculation: net ₹{Math.round(serviceCost).toLocaleString("en-IN")} + markup ₹{Math.round(serviceMarkup).toLocaleString("en-IN")} + GST ₹{Math.round(serviceGst).toLocaleString("en-IN")} = <strong>₹{Math.round(serviceTotal).toLocaleString("en-IN")}</strong>
                </div>
                {activeSection === "hotels" ? (
                  <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 md:grid-cols-6">
                    <label className="block space-y-2 text-sm">
                      <RequiredLabel>No. of rooms</RequiredLabel>
                      <Select value={roomCount} onChange={(event) => setRoomCount(event.target.value)}>
                        {positiveNumberOptions.slice(0, 12).map((value) => <option key={value} value={value}>{value}</option>)}
                      </Select>
                    </label>
                    <label className="block space-y-2 text-sm">
                      <Label>Pax / room</Label>
                      <Input value={activeFamily ? `${activeFamily.adults}A ${activeFamily.children}C` : ""} readOnly />
                    </label>
                    <label className="block space-y-2 text-sm">
                      <Label>Extra bed</Label>
                      <Select value={extraBedCount} onChange={(event) => setExtraBedCount(event.target.value)}>
                        {numberOptions.slice(0, 8).map((value) => <option key={value} value={value}>{value}</option>)}
                      </Select>
                    </label>
                    <label className="block space-y-2 text-sm">
                      <Label>CWEB</Label>
                      <Select value={childWithBedCount} onChange={(event) => setChildWithBedCount(event.target.value)}>
                        {numberOptions.slice(0, 8).map((value) => <option key={value} value={value}>{value}</option>)}
                      </Select>
                    </label>
                    <label className="block space-y-2 text-sm">
                      <Label>CNB</Label>
                      <Select value={childNoBedCount} onChange={(event) => setChildNoBedCount(event.target.value)}>
                        {numberOptions.slice(0, 8).map((value) => <option key={value} value={value}>{value}</option>)}
                      </Select>
                    </label>
                    <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                      Extra bed = 35% of net room rate. CWEB = 25%. CNB tracked for operations, no default charge.
                    </div>
                    {activeFamily && Number(roomCount || 0) !== Number(activeFamily.rooms || 0) ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 md:col-span-6">
                        Misconfiguration: {activeFamily.name} query has {activeFamily.rooms} room(s), but this hotel row has {roomCount || 0}. Match the room count before adding this hotel.
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <label className="block space-y-2 text-sm">
                  <Label>Operational notes</Label>
                  <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Supplier, pickup/drop, room count, children, guide, voucher, or confirmation notes" />
                </label>

                <div className="max-h-44 overflow-auto rounded-xl border border-slate-200 bg-white">
                  {filteredRows.slice(0, 8).map((item) => (
                    <button key={item.id} onClick={() => chooseCatalog(item)} className={`flex w-full items-center justify-between gap-3 border-b border-slate-100 px-3 py-2 text-left text-sm last:border-b-0 ${selectedCatalog?.id === item.id ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                      <span><strong>{catalogName(item)}</strong><br /><span className="text-xs text-slate-500">{catalogSubtitle(item)}</span></span>
                      <span className="shrink-0 font-semibold">₹{Number(inferredCost(item, selectedArea)).toLocaleString("en-IN")}</span>
                    </button>
                  ))}
                  {!filteredRows.length ? <div className="p-4 text-sm text-slate-500">No matching rows. Try another search or dataset source.</div> : null}
                </div>
              </div>

              <div className="p-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Cost preview</h3>
                    <Badge>{selectedCatalog ? "Selected" : "Required"}</Badge>
                  </div>
                  <div className="mt-4 space-y-3 text-sm">
                    <PriceLine label="Dataset net rate" value={baseNetRate} />
                    {activeSection === "hotels" ? <PriceLine label="Rooms / extra beds / CWEB net" value={serviceCost} /> : <PriceLine label="Net total" value={serviceCost} />}
                    <PriceLine label={`Markup (${markupPercent || 0}%)`} value={serviceMarkup} />
                    <PriceLine label={`GST (${gstPercent || 0}%)`} value={serviceGst} />
                    <div className="border-t border-slate-200 pt-3">
                      <PriceLine label="Given / selling total" value={serviceTotal} strong />
                    </div>
                  </div>
                  <Button className="mt-5 w-full" disabled={!selectedCatalog || !activeDayId || !supplierCost || saving} onClick={handleAddCatalog}>
                    <Plus className="h-4 w-4" /> Add to itinerary
                  </Button>
                  <p className="mt-3 text-xs text-slate-500">Dataset rates are treated as net supplier rates. Given rate is calculated from net + markup + GST unless overridden.</p>
                </div>

                <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                  <h3 className="font-semibold">Option comparison</h3>
                  <div className="mt-3 space-y-2">
                    {optionSummaries.map((option, index) => (
                      <button key={option.id} type="button" onClick={() => setActivePackageOptionId(option.id)} className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm ${activePackageOptionId === option.id ? "border-blue-300 bg-blue-50" : "border-slate-200"}`}>
                        <span>
                          <strong>Option {index + 1}</strong>
                          <br />
                          <span className="text-xs text-slate-500">{option.name}</span>
                        </span>
                        <span className="text-right">
                          <strong>₹{Math.round(option.given).toLocaleString("en-IN")}</strong>
                          <br />
                          <span className="text-xs text-slate-500">Net ₹{Math.round(option.net).toLocaleString("en-IN")}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </FlowStep>

        <FlowStep number="6" title="Flight Details">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 font-semibold"><Plane className="h-5 w-5 text-blue-600" /> Add flights manually or from API details</h3>
                <p className="mt-1 text-sm text-slate-500">Save flight sectors into the trip so the quote, booking confirmation, and customer portal can show air tickets separately.</p>
              </div>
              <div className="flex rounded-xl border border-slate-200 bg-white p-1">
                {(["round_trip", "one_way", "multi_city"] as const).map((type) => (
                  <button key={type} type="button" onClick={() => setFlightForm((current) => ({ ...current, tripType: type }))} className={`rounded-lg px-3 py-2 text-xs font-semibold ${flightForm.tripType === type ? "bg-blue-600 text-white" : "text-slate-600"}`}>
                    {type.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-4">
              <MiniField label="Departure date" type="date" value={flightForm.departureDate} onChange={(value) => setFlightForm((current) => ({ ...current, departureDate: value }))} />
              {flightForm.tripType === "round_trip" ? <MiniField label="Return date" type="date" value={flightForm.returnDate} onChange={(value) => setFlightForm((current) => ({ ...current, returnDate: value }))} /> : null}
              <MiniSelect label="Flight number" value={flightForm.flightNumber} options={commonFlightNumbers} onChange={(value) => setFlightForm((current) => ({ ...current, flightNumber: value }))} />
              <MiniSelect label="Class" value={flightForm.cabinClass} options={cabinClasses} onChange={(value) => setFlightForm((current) => ({ ...current, cabinClass: value }))} />
              <MiniSelect label="From airport" value={flightForm.fromAirport} options={ladakhAirports} onChange={(value) => setFlightForm((current) => ({ ...current, fromAirport: value }))} />
              {flightForm.tripType === "multi_city" ? (
                <MiniSelect label="Via airport" value={flightForm.viaAirport} options={ladakhAirports.filter((airport) => airport !== flightForm.fromAirport && airport !== flightForm.toAirport)} onChange={(value) => setFlightForm((current) => ({ ...current, viaAirport: value }))} />
              ) : null}
              <MiniSelect label="To airport" value={flightForm.toAirport} options={ladakhAirports} onChange={(value) => setFlightForm((current) => ({ ...current, toAirport: value }))} />
              <MiniSelect label="Departure time" value={flightForm.departureTime} options={flightTimes} onChange={(value) => setFlightForm((current) => ({ ...current, departureTime: value }))} />
              <MiniSelect label="Arrival time" value={flightForm.arrivalTime} options={flightTimes} onChange={(value) => setFlightForm((current) => ({ ...current, arrivalTime: value }))} />
              <MiniSelect label="Adults" value={flightForm.adults} options={positiveNumberOptions.slice(0, 12)} onChange={(value) => setFlightForm((current) => ({ ...current, adults: value }))} />
              <MiniSelect label="Children" value={flightForm.children} options={numberOptions.slice(0, 12)} onChange={(value) => setFlightForm((current) => ({ ...current, children: value }))} />
              <MiniSelect label="Infants" value={flightForm.infants} options={numberOptions.slice(0, 6)} onChange={(value) => setFlightForm((current) => ({ ...current, infants: value }))} />
              <MiniField label="Cost price" value={flightForm.netCost} placeholder="Net INR" onChange={(value) => setFlightForm((current) => ({ ...current, netCost: value }))} />
              <MiniField label="Given / selling" value={flightForm.givenCost} placeholder="Client INR" onChange={(value) => setFlightForm((current) => ({ ...current, givenCost: value }))} />
              <label className="block space-y-2 text-sm md:col-span-3">
                <Label>Baggage / comments</Label>
                <Input value={flightForm.baggage} onChange={(event) => setFlightForm((current) => ({ ...current, baggage: event.target.value }))} />
              </label>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_260px]">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-700"><Plane className="h-5 w-5" /></div>
                  <div className="flex-1">
                    <p className="font-semibold">
                      {flightForm.fromAirport.split(" · ")[0]} —— {flightForm.tripType === "multi_city" ? `${flightForm.viaAirport.split(" · ")[0]} —— ` : ""}{flightForm.toAirport.split(" · ")[0]} {flightForm.flightNumber ? `· ${flightForm.flightNumber}` : ""}
                    </p>
                    <p className="text-sm text-slate-500">{flightForm.departureTime} departure · {flightForm.arrivalTime} arrival · {flightForm.cabinClass}{flightForm.tripType === "round_trip" ? ` · return ${flightForm.returnDate || "date TBD"}` : ""}</p>
                  </div>
                  <Badge>{flightForm.tripType.replace("_", " ")}</Badge>
                </div>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
                <PriceLine label="Flights cost" value={Number(flightForm.netCost || 0)} />
                <PriceLine label="Flights given" value={Number(flightForm.givenCost || flightForm.netCost || 0)} strong />
                <Button className="mt-3 w-full" onClick={handleAddFlight} disabled={saving || !flightForm.netCost}><Plus className="h-4 w-4" /> Add flight</Button>
              </div>
            </div>
          </div>
        </FlowStep>

        <FlowStep number="7" title="Pricing Strategy and Cost Breakup">
          <div className="grid gap-3 md:grid-cols-4">
            <label className="block space-y-2 text-sm">
              <Label>Pricing strategy</Label>
              <Select value={pricingStrategy} onChange={(event) => setPricingStrategy(event.target.value as PricingStrategy)}>
                <option value="overall">Overall</option>
                <option value="per_person">Per-person</option>
                <option value="per_component">Per-component</option>
              </Select>
            </label>
            <label className="block space-y-2 text-sm">
              <Label>Selling currency</Label>
              <Select value="INR" disabled><option>INR</option></Select>
            </label>
            <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <input type="checkbox" checked={gstEnabled} onChange={(event) => setGstEnabled(event.target.checked)} />
              Apply GST
            </label>
            <label className="block space-y-2 text-sm">
              <Label>Round</Label>
              <Select value={roundTo} onChange={(event) => setRoundTo(event.target.value)}>
                <option value="1">No rounding</option>
                <option value="10">Round 10</option>
                <option value="100">Round 100</option>
                <option value="500">Round 500</option>
              </Select>
            </label>
          </div>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="p-3">Component</th><th className="p-3 text-right">Cost price</th><th className="p-3 text-right">Markup</th><th className="p-3 text-right">Tax</th><th className="p-3 text-right">Total</th></tr>
              </thead>
              <tbody>
                {componentBreakdown.map((row) => (
                  <tr key={row.label} className="border-t border-slate-200">
                    <td className="p-3 font-medium">{row.label}</td>
                    <td className="p-3 text-right">₹{Math.round(row.net).toLocaleString("en-IN")}</td>
                    <td className="p-3 text-right">₹{Math.round(row.markupAmount).toLocaleString("en-IN")}</td>
                    <td className="p-3 text-right">₹{Math.round(row.tax).toLocaleString("en-IN")}</td>
                    <td className="p-3 text-right font-semibold">₹{Math.round(row.total).toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={includeChildCost} onChange={(event) => setIncludeChildCost(event.target.checked)} />
              Include child cost in per-person sharing preview
            </label>
            <PerPersonPreview items={allItems} family={activeFamily} includeChildCost={includeChildCost} total={componentBreakdown.reduce((total, row) => total + row.total, 0)} />
          </div>
        </FlowStep>

        <FlowStep number="8" title="Pricing">
          <div className="grid gap-3 md:grid-cols-4">
            <MoneyCard label="Hotels" amount={sum(grouped.hotel)} icon={BedDouble} />
            <MoneyCard label="Transport" amount={sum(grouped.transfer)} icon={Bus} />
            <MoneyCard label="Activities" amount={sum(grouped.activity)} icon={WandSparkles} />
            <MoneyCard label="Meals" amount={sum(grouped.meal)} icon={Utensils} />
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            <MiniMetric label="Supplier cost" value={`₹${Number(workspace.totals.supplier_cost || liveTotals.supplier).toLocaleString("en-IN")}`} />
            <MiniMetric label="Markup" value={`₹${Number(workspace.totals.markup || liveTotals.markup).toLocaleString("en-IN")}`} />
            <MiniMetric label="GST" value={`₹${Number(workspace.totals.tax || liveTotals.gst).toLocaleString("en-IN")}`} />
            <MiniMetric label="Selling price" value={`₹${Number(workspace.totals.selling_price || liveTotals.total).toLocaleString("en-IN")}`} />
          </div>
        </FlowStep>

        <FlowStep number="9" title="Quotation, Share, and Offline Downloads">
          <div className="mb-5 grid gap-4 lg:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <Label>Inclusions</Label>
              <Textarea className="min-h-40" value={inclusions} onChange={(event) => setInclusions(event.target.value)} />
            </label>
            <label className="block space-y-2 text-sm">
              <Label>Exclusions</Label>
              <Textarea className="min-h-40" value={exclusions} onChange={(event) => setExclusions(event.target.value)} />
            </label>
            <label className="block space-y-2 text-sm">
              <Label>Terms and conditions</Label>
              <Textarea className="min-h-36" value={terms} onChange={(event) => setTerms(event.target.value)} />
            </label>
            <div className="grid gap-3">
              <label className="block space-y-2 text-sm">
                <Label>Internal comments regarding selling price</Label>
                <Textarea value={internalComments} onChange={(event) => setInternalComments(event.target.value)} placeholder="Margin note, special approval, supplier negotiation..." />
              </label>
              <label className="block space-y-2 text-sm">
                <Label>Remarks for agent/customer</Label>
                <Textarea value={customerRemarks} onChange={(event) => setCustomerRemarks(event.target.value)} placeholder="These remarks are shared with customer in WhatsApp/email text." />
              </label>
            </div>
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="font-semibold">Generate quotation directly from this trip.</h3>
              <p className="text-sm text-slate-500">Hotel, activity, transport, meal, markup, GST, and discount values are pulled from selected itinerary items.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={copyFormattedShareMessage} disabled={saving}><Copy className="h-4 w-4" /> Copy WhatsApp text</Button>
              <Button variant="outline" onClick={downloadWorkspaceCsv} disabled={saving}><Download className="h-4 w-4" /> Download CSV</Button>
              <Button variant="outline" onClick={downloadPackageWord} disabled={saving}><Download className="h-4 w-4" /> Download Word</Button>
              <Button variant="outline" onClick={printCustomerQuote} disabled={saving}><Printer className="h-4 w-4" /> Print / PDF</Button>
              <Button variant="outline" onClick={() => setShareOpen(true)} disabled={saving}><Send className="h-4 w-4" /> Share options</Button>
              <Button onClick={handleGenerateQuote} disabled={saving}><ReceiptText className="h-4 w-4" /> Generate Quote</Button>
            </div>
          </div>
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="font-semibold">Preview final package price</h3>
            <div className="mt-3 overflow-x-auto rounded-xl bg-white">
              <table className="w-full min-w-[620px] text-sm">
                <thead className="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="p-3">For</th><th className="p-3 text-right">Per pax</th><th className="p-3 text-right">Qty</th><th className="p-3 text-right">Sub total</th></tr></thead>
                <tbody>
                  {perPersonRows(activeFamily, componentBreakdown.reduce((total, row) => total + row.total, 0), includeChildCost).map((row) => (
                    <tr key={row.label} className="border-t border-slate-200"><td className="p-3">{row.label}</td><td className="p-3 text-right">₹{row.perPax.toLocaleString("en-IN")}</td><td className="p-3 text-right">{row.qty}</td><td className="p-3 text-right font-semibold">₹{row.subtotal.toLocaleString("en-IN")}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold">Quote history</h3>
                <p className="text-sm text-slate-500">Every generated quote snapshot is stored so edits have an audit trail.</p>
              </div>
              <Badge>{quoteHistory.length} saved</Badge>
            </div>
            <div className="mt-3 space-y-2">
              {quoteHistory.slice(0, 5).map((quote) => (
                <div key={quote.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                  <span>
                    <strong>{quote.title}</strong>
                    <br />
                    <span className="text-xs text-slate-500">{String(quote.metadata?.package_option_name ?? "Package")} · {String(quote.metadata?.created_at ?? quote.created_at)}</span>
                  </span>
                  <span className="font-semibold">₹{Number(quote.cost_amount ?? 0).toLocaleString("en-IN")}</span>
                </div>
              ))}
              {!quoteHistory.length ? <EmptyLine text="No quote snapshots yet. Generate a quote after selecting services." /> : null}
            </div>
          </div>
        </FlowStep>

        <FlowStep number="10" title="Booking, Payments, Invoice, Tasks">
          <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">Payment installments</h3>
                    <p className="text-sm text-slate-500">Split the final payable amount into due installments before confirmation.</p>
                  </div>
                  <Badge>Final ₹{Math.round(calculatedSellingTotal).toLocaleString("en-IN")}</Badge>
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                      <tr><th className="p-2">#</th><th className="p-2">Amount</th><th className="p-2">Percent</th><th className="p-2">Due date</th><th className="p-2" /></tr>
                    </thead>
                    <tbody>
                      {installments.map((row, index) => {
                        const amount = row.amount || String(Math.round(calculatedSellingTotal * (Number(row.percentage || 0) / 100)));
                        return (
                          <tr key={`${row.label}-${index}`}>
                            <td className="p-2 font-semibold">{row.label}</td>
                            <td className="p-2"><Input value={amount} onChange={(event) => setInstallments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, amount: event.target.value, percentage: calculatedSellingTotal ? String(Math.round((Number(event.target.value || 0) / calculatedSellingTotal) * 1000) / 10) : item.percentage } : item))} /></td>
                            <td className="p-2"><Input value={row.percentage} onChange={(event) => setInstallments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, percentage: event.target.value, amount: "" } : item))} /></td>
                            <td className="p-2"><Input type="date" value={row.dueDate} onChange={(event) => setInstallments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, dueDate: event.target.value } : item))} /></td>
                            <td className="p-2 text-right"><Button size="sm" variant="ghost" onClick={() => setInstallments((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 className="h-4 w-4 text-red-600" /></Button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setInstallments((current) => [...current, { label: `${current.length + 1}${ordinalSuffix(current.length + 1)}`, percentage: "0", amount: "", dueDate: "" }])}><Plus className="h-4 w-4" /> Add installment</Button>
                  <Button onClick={handleSavePaymentSchedule} disabled={saving}><CheckCircle2 className="h-4 w-4" /> Save schedule</Button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">Invoice setup</h3>
                    <p className="text-sm text-slate-500">GST type, HSN/SAC, buyer details, tax, and PDF-ready invoice preview.</p>
                  </div>
                  <Badge>{invoiceItems.length} saved</Badge>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-4">
                  <MiniField label="Buyer name" value={invoiceForm.buyerName} onChange={(value) => setInvoiceForm((current) => ({ ...current, buyerName: value }))} />
                  <MiniField label="Buyer GST" value={invoiceForm.buyerGst} onChange={(value) => setInvoiceForm((current) => ({ ...current, buyerGst: value }))} />
                  <MiniField label="HSN/SAC" value={invoiceForm.hsnSac} onChange={(value) => setInvoiceForm((current) => ({ ...current, hsnSac: value }))} />
                  <MiniSelect label="Tax type" value={invoiceForm.taxType} options={["GST on package", "GST on service charge", "GST + TCS", "VAT", "Hidden"]} onChange={(value) => setInvoiceForm((current) => ({ ...current, taxType: value }))} />
                  <MiniField label="Tax name" value={invoiceForm.taxName} onChange={(value) => setInvoiceForm((current) => ({ ...current, taxName: value }))} />
                  <MiniField label="GST %" value={invoiceForm.gstPercent} onChange={(value) => setInvoiceForm((current) => ({ ...current, gstPercent: value }))} />
                  <MiniField label="Issue date" type="date" value={invoiceForm.issueDate} onChange={(value) => setInvoiceForm((current) => ({ ...current, issueDate: value }))} />
                  <MiniField label="Due date" type="date" value={invoiceForm.dueDate} onChange={(value) => setInvoiceForm((current) => ({ ...current, dueDate: value }))} />
                </div>
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
                  <PriceLine label="Base amount" value={buildInvoiceSummary(workspace, componentBreakdown, invoiceForm, calculatedSellingTotal).base} />
                  <PriceLine label={`${invoiceForm.taxName} (${invoiceForm.gstPercent || 0}%)`} value={buildInvoiceSummary(workspace, componentBreakdown, invoiceForm, calculatedSellingTotal).tax} />
                  <PriceLine label="Invoice total" value={buildInvoiceSummary(workspace, componentBreakdown, invoiceForm, calculatedSellingTotal).total} strong />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" onClick={printInvoice}><Printer className="h-4 w-4" /> Print invoice / PDF</Button>
                  <Button onClick={handleSaveInvoice} disabled={saving}><ReceiptText className="h-4 w-4" /> Save invoice</Button>
                </div>
              </div>
            </div>

            <aside className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="font-semibold">Tasks & comments</h3>
                <p className="mt-1 text-sm text-slate-500">Actionable comments are saved to the trip. If an assignee email is set, the record is ready for the email reminder scheduler.</p>
                <Textarea className="mt-3" value={taskForm.comment} onChange={(event) => setTaskForm((current) => ({ ...current, comment: event.target.value }))} placeholder="Call back for the package, verify permit docs, collect passport..." />
                <label className="mt-3 flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={taskForm.actionable} onChange={(event) => setTaskForm((current) => ({ ...current, actionable: event.target.checked }))} />
                  Mark as actionable comment
                </label>
                <div className="mt-3 grid gap-2">
                  <Input type="datetime-local" value={taskForm.dueDate} onChange={(event) => setTaskForm((current) => ({ ...current, dueDate: event.target.value }))} />
                  <Input type="email" value={taskForm.assigneeEmail} onChange={(event) => setTaskForm((current) => ({ ...current, assigneeEmail: event.target.value }))} placeholder="Assign/remind email" />
                </div>
                <Button className="mt-3 w-full" onClick={handleSaveTask} disabled={saving || !taskForm.comment.trim()}><CalendarClock className="h-4 w-4" /> Save task/comment</Button>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-semibold">Saved records</h3>
                <div className="mt-3 space-y-2 text-sm">
                  <Info label="Supplier reservations" value={`${workspace.bookings.length} created`} />
                  <Info label="Payment schedules" value={`${paymentScheduleItems.length} saved`} />
                  <Info label="Tasks/comments" value={`${taskItems.length} saved`} />
                  <Info label="Invoices" value={`${invoiceItems.length} saved`} />
                </div>
              </div>
            </aside>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={handleConfirmBooking} disabled={saving}><CheckCircle2 className="h-4 w-4" /> Confirm Booking</Button>
            <Button variant="outline" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Please review itinerary: ${workspace.trip.title}`)}`, "_blank", "noopener,noreferrer")}><Send className="h-4 w-4" /> Send WhatsApp</Button>
            <Link href="/operations" className="inline-flex h-10 items-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground">Operations</Link>
            <Link href="/suppliers" className="inline-flex h-10 items-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground">Suppliers</Link>
            <Link href="/payments" className="inline-flex h-10 items-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground">Payments</Link>
            <Link href="/customers" className="inline-flex h-10 items-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground">Customers</Link>
          </div>
        </FlowStep>
      </main>

      {shareOpen ? (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-auto bg-slate-950/55 p-4 backdrop-blur-sm">
          <div className="mt-8 w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-4">
              <div>
                <h2 className="text-xl font-semibold">Share Package</h2>
                <p className="mt-1 text-sm text-slate-500">Choose what the customer receives, then copy, email, WhatsApp, or print as PDF.</p>
              </div>
              <Button variant="ghost" onClick={() => setShareOpen(false)}>×</Button>
            </div>
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="mb-3 flex flex-wrap gap-2">
                {(["whatsapp", "email"] as const).map((channel) => (
                  <Button key={channel} size="sm" variant={shareChannel === channel ? "default" : "outline"} onClick={() => setShareChannel(channel)}>
                    {channel === "whatsapp" ? "WhatsApp" : "Email"}
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                <ShareCheck label="Inc/Exc" checked={shareOptions.includeIncExc} onChange={(value) => setShareOptions((current) => ({ ...current, includeIncExc: value }))} />
                <ShareCheck label="Price breakup" checked={shareOptions.includePriceBreakup} onChange={(value) => setShareOptions((current) => ({ ...current, includePriceBreakup: value }))} />
                <ShareCheck label="Hide total price" checked={shareOptions.hideTotalPrice} onChange={(value) => setShareOptions((current) => ({ ...current, hideTotalPrice: value }))} />
                <ShareCheck label="Itinerary" checked={shareOptions.includeItinerary} onChange={(value) => setShareOptions((current) => ({ ...current, includeItinerary: value }))} />
                <ShareCheck label="Terms" checked={shareOptions.includeTerms} onChange={(value) => setShareOptions((current) => ({ ...current, includeTerms: value }))} />
                <ShareCheck label="Similar word in hotels" checked={shareOptions.similarHotelWord} onChange={(value) => setShareOptions((current) => ({ ...current, similarHotelWord: value }))} />
              </div>
            </div>
            <div className="grid gap-4 p-4 lg:grid-cols-[1fr_260px]">
              <div className="max-h-[62vh] overflow-auto rounded-2xl border border-slate-200 bg-[#fffaf0] p-4">
                <QuotePreview
                  workspace={workspace}
                  options={optionSummaries}
                  breakdown={componentBreakdown}
                  items={allItems}
                  inclusions={inclusions}
                  exclusions={exclusions}
                  terms={terms}
                  remarks={customerRemarks}
                  shareOptions={shareOptions}
                />
              </div>
              <aside className="space-y-3">
                <Button className="w-full bg-green-600 hover:bg-green-700" onClick={() => {
                  const text = buildShareText({ workspace, options: optionSummaries, breakdown: componentBreakdown, items: allItems, inclusions, exclusions, terms, remarks: customerRemarks, shareOptions });
                  const url = shareChannel === "whatsapp"
                    ? `https://wa.me/?text=${encodeURIComponent(text)}`
                    : `mailto:${workspace.customer?.email ?? ""}?subject=${encodeURIComponent(workspace.trip.title)}&body=${encodeURIComponent(text)}`;
                  window.open(url, "_blank", "noopener,noreferrer");
                }}>
                  {shareChannel === "whatsapp" ? <Send className="h-4 w-4" /> : <Mail className="h-4 w-4" />} Send via {shareChannel === "whatsapp" ? "WhatsApp" : "Email"}
                </Button>
                <Button variant="outline" className="w-full" onClick={copyFormattedShareMessage}><Copy className="h-4 w-4" /> Copy message</Button>
                <Button variant="outline" className="w-full" onClick={printCustomerQuote}><Printer className="h-4 w-4" /> Print / PDF</Button>
                <Button variant="outline" className="w-full" onClick={downloadPackageWord}><Download className="h-4 w-4" /> Download Word</Button>
                <Button variant="outline" className="w-full" onClick={downloadWorkspaceCsv}><Download className="h-4 w-4" /> Download cost CSV</Button>
              </aside>
            </div>
          </div>
        </div>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/70 bg-white/95 p-3 shadow-2xl backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <CircleDollarSign className="h-4 w-4 text-blue-600" /> Live estimated selling price:
            <strong>₹{Math.round(calculatedSellingTotal || Number(workspace.totals.selling_price || liveTotals.total)).toLocaleString("en-IN")}</strong>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleGenerateQuote} disabled={saving}><ReceiptText className="h-4 w-4" /> Quote</Button>
            <Button onClick={handleConfirmBooking} disabled={saving}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FlowStep({ number, title, children }: { number: string; title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#020617] text-sm font-semibold text-white">{number}</div>
        <h2 className="text-xl font-semibold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold">{value}</p></div>;
}

function EditableInfo({ label, value, type = "text", onSave }: { label: string; value: string; type?: string; onSave: (value: string) => Promise<unknown> }) {
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  return (
    <label className="block rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <span className="text-xs text-slate-500">{label}</span>
      <Input className="mt-2 bg-white" type={type} value={local} onChange={(event) => setLocal(event.target.value)} onBlur={() => void onSave(local)} />
    </label>
  );
}

function EmptyLine({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">{text}</div>;
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold">{value}</p></div>;
}

function MiniInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block space-y-1 text-xs text-slate-500" onClick={(event) => event.stopPropagation()}>
      {label}
      <Input className="h-9 bg-white" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function MiniField({ label, value, onChange, type = "text", placeholder = "" }: { label: string; value: string; onChange: (value: string) => void; type?: string; placeholder?: string }) {
  return (
    <label className="block space-y-2 text-sm">
      <Label>{label}</Label>
      <Input type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function MiniSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <label className="block space-y-2 text-sm">
      <Label>{label}</Label>
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Select</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </Select>
    </label>
  );
}

function RequiredLabel({ children }: { children: React.ReactNode }) {
  return <Label>{children} <span className="text-red-500">*</span></Label>;
}

function PriceLine({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return <div className={`flex items-center justify-between gap-3 ${strong ? "text-base font-semibold" : ""}`}><span className="text-slate-500">{label}</span><span>₹{Math.round(value).toLocaleString("en-IN")}</span></div>;
}

function MoneyCard({ label, amount, icon: Icon }: { label: string; amount: number; icon: typeof BedDouble }) {
  return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><Icon className="h-5 w-5 text-blue-600" /><p className="mt-3 text-sm text-slate-500">{label}</p><p className="text-xl font-semibold">₹{amount.toLocaleString("en-IN")}</p></div>;
}

function TimelineItem({ item, onChange, onDelete }: { item: ItineraryItem; onChange: (item: ItineraryItem, patch: Partial<{ title: string; cost_amount: string; description: string }>) => void; onDelete: (itemId: string) => void }) {
  const sortable = useSortable({ id: item.id });
  return (
    <div ref={sortable.setNodeRef} style={{ transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }} className="rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-sm">
      <div className="grid gap-2 md:grid-cols-[auto_1fr_120px_auto] md:items-center">
        <button {...sortable.attributes} {...sortable.listeners} className="text-slate-400"><GripVertical className="h-4 w-4" /></button>
        <Input defaultValue={item.title} onBlur={(event) => onChange(item, { title: event.target.value })} />
        <Input defaultValue={String(item.cost_amount ?? "0")} onBlur={(event) => onChange(item, { cost_amount: event.target.value })} />
        <Button variant="ghost" size="sm" onClick={() => onDelete(item.id)}><Trash2 className="h-4 w-4 text-red-600" /></Button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
        <span className="capitalize">{item.type}</span>
        <span>₹{Number(item.cost_amount ?? 0).toLocaleString("en-IN")}</span>
        {item.description ? <span>{item.description}</span> : null}
      </div>
    </div>
  );
}

function sum(items: Array<ItineraryItem & { day: ItineraryDay }>) {
  return items.reduce((total, row) => total + Number(row.cost_amount ?? 0), 0);
}

function catalogName(item: CatalogItem) {
  return String(item.name ?? item.hotel_name ?? item.attraction_name ?? item.restaurant_name ?? item.component ?? item.vehicle_type ?? item.destination ?? "Catalog item");
}

function catalogSubtitle(item: CatalogItem) {
  return [
    item.destination,
    item.location,
    item.area,
    metadataValue(item, "destination"),
    metadataValue(item, "area"),
    item.room_type,
    item.meal_plan,
    item.vehicle_type,
    Array.isArray(item.languages) ? `Languages: ${item.languages.join(", ")}` : null,
    item.phone ? `Phone: ${item.phone}` : null,
    item.availability_status,
    inferredCost(item) !== "0" ? `From ₹${Number(inferredCost(item)).toLocaleString("en-IN")}` : null
  ].filter(Boolean).join(" · ");
}

function inferredCost(item: CatalogItem, selectedArea = "") {
  const metadata = (item.metadata && typeof item.metadata === "object" ? item.metadata : {}) as Record<string, unknown>;
  const normalizedArea = selectedArea.toLowerCase();
  const routeKeys = [
    normalizedArea.includes("nubra") ? "rate_leh_nubra" : null,
    normalizedArea.includes("pangong") ? "rate_leh_pangong" : null,
    normalizedArea.includes("hanle") ? "rate_leh_hanle" : null,
    normalizedArea.includes("kargil") ? "rate_leh_kargil" : null,
    normalizedArea.includes("tso moriri") ? "rate_hanle_tso_moriri" : null,
    normalizedArea.includes("airport") ? "airport_transfer_inr" : null,
    "b2b_rate_inr",
    "selling_rate_inr",
    "local_rate_inr",
    "airport_transfer_inr",
  ].filter(Boolean) as string[];
  for (const key of routeKeys) {
    const value = metadata[key];
    if (value !== undefined && value !== null && value !== "") return String(value);
  }
  return String(item.b2b_rate_inr ?? item.selling_rate_inr ?? item.daily_rate ?? item.daily_fee ?? item.price ?? item.price_per_person ?? item.estimated_cost ?? item.final_cost_inr ?? "0");
}

function metadataValue(item: CatalogItem, key: string) {
  const metadata = item.metadata;
  if (!metadata || typeof metadata !== "object") return null;
  const value = (metadata as Record<string, unknown>)[key];
  return value === undefined || value === null ? null : String(value);
}

function unique(values: string[]) {
  return Array.from(new Set(values.filter((value) => value && value !== "undefined" && value !== "null")));
}

function markupForSection(section: WorkspaceSection["key"], option?: PackageOption) {
  if (!option) return section === "transport" ? "8" : "10";
  if (section === "transport") return option.transportMarkup;
  if (section === "activities" || section === "guides" || section === "meals") return option.activityMarkup;
  return option.hotelMarkup;
}

function addDays(date: string, offset: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + offset);
  return value.toISOString().slice(0, 10);
}

function roundAmount(value: number, roundTo: number) {
  if (!roundTo || roundTo <= 1) return Math.round(value);
  return Math.ceil(value / roundTo) * roundTo;
}

function PerPersonPreview({ family, includeChildCost, total }: { items: Array<ItineraryItem & { day: ItineraryDay }>; family?: FamilyGroup; includeChildCost: boolean; total: number }) {
  const rows = perPersonRows(family, total, includeChildCost);
  return (
    <div className="mt-3 overflow-x-auto rounded-xl bg-white">
      <table className="w-full min-w-[620px] text-sm">
        <thead className="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr><th className="p-3">For</th><th className="p-3 text-right">Price</th><th className="p-3 text-right">Qty</th><th className="p-3">Segregation</th></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-slate-200">
              <td className="p-3">{row.label}</td>
              <td className="p-3 text-right">₹{row.perPax.toLocaleString("en-IN")}</td>
              <td className="p-3 text-right">{row.qty}</td>
              <td className="p-3 text-slate-500">{row.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function perPersonRows(family: FamilyGroup | undefined, total: number, includeChildCost: boolean) {
  const adults = Math.max(Number(family?.adults || 1), 1);
  const cweb = Number(family?.childWithBed || 0);
  const cnb = Number(family?.childNoBed || 0);
  const adultShare = Math.round(total / adults);
  const childShare = includeChildCost ? Math.round(adultShare * 0.5) : 0;
  return [
    { label: `Person (Double Sharing) × ${adults} Pax`, perPax: adultShare, qty: adults, subtotal: adultShare * adults, detail: "Hotels + cabs + selected services" },
    { label: `Child with Extra Bed/Mattress × ${cweb}`, perPax: childShare, qty: cweb, subtotal: childShare * cweb, detail: includeChildCost ? "Child sharing enabled" : "Optional child cost not included" },
    { label: `Child no bed × ${cnb}`, perPax: 0, qty: cnb, subtotal: 0, detail: "Tracked for rooming and operations" }
  ];
}

function downloadText(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: unknown) {
  return `"${String(value ?? "").replaceAll("\"", "\"\"")}"`;
}

function ShareCheck({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function QuotePreview(props: {
  workspace: TripWorkspace;
  options: Array<PackageOption & { rows: Array<ItineraryItem & { day: ItineraryDay }>; net: number; given: number }>;
  breakdown: Array<{ label: string; net: number; total: number }>;
  items: Array<ItineraryItem & { day: ItineraryDay }>;
  inclusions: string;
  exclusions: string;
  terms: string;
  remarks: string;
  shareOptions: { includeIncExc: boolean; includePriceBreakup: boolean; hideTotalPrice: boolean; includeItinerary: boolean; includeTerms: boolean; similarHotelWord: boolean };
}) {
  const hotels = props.items.filter((item) => item.type === "hotel");
  const itineraryRows = props.items.filter((item) => ["flight", "transfer", "activity", "hotel", "meal"].includes(item.type));
  const total = props.breakdown.reduce((sumValue, row) => sumValue + row.total, 0);
  return (
    <div className="space-y-5 text-sm text-slate-950">
      <div className="rounded-xl bg-green-100 p-4 leading-7">
        <p>Hi {props.workspace.customer?.name || "Guest"},</p>
        <p>Greetings from VoyageOS.</p>
        <p>Thank you for your query. As per your requirements, sharing the package details below.</p>
        <p className="mt-3 font-semibold">Trip ID {props.workspace.trip.id.slice(0, 5).toUpperCase()}</p>
        <p><strong>{props.workspace.trip.title}</strong></p>
        <p>{props.workspace.trip.destination} · {props.workspace.trip.start_date ?? "Date TBD"} · {props.workspace.trip.days.length}D · {props.workspace.trip.traveler_count} pax</p>
        {!props.shareOptions.hideTotalPrice ? <p className="mt-2 text-lg font-bold">Price: INR {Math.round(total).toLocaleString("en-IN")}</p> : null}
      </div>

      {hotels.length ? (
        <div>
          <h3 className="bg-slate-200 p-2 text-center font-semibold">Hotels</h3>
          <table className="mt-2 w-full border-collapse bg-white text-xs">
            <tbody>
              {hotels.map((hotel) => (
                <tr key={hotel.id} className="border">
                  <td className="w-24 border p-2 font-semibold">Day {hotel.day.day_number}</td>
                  <td className="border p-2">
                    <strong>{hotel.title}{props.shareOptions.similarHotelWord ? " / Similar" : ""}</strong>
                    <br />{String(hotel.metadata?.room_type ?? "Room selected")} · {String(hotel.metadata?.meal_plan ?? "Meal plan selected")}
                  </td>
                  <td className="border p-2 text-right">INR {Number(hotel.cost_amount ?? 0).toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {props.shareOptions.includePriceBreakup ? (
        <div>
          <h3 className="bg-yellow-100 p-2 font-semibold">Prices (INR)</h3>
          {props.breakdown.map((row) => <p key={row.label}>{row.label}: INR {Math.round(row.total).toLocaleString("en-IN")}</p>)}
          {!props.shareOptions.hideTotalPrice ? <p className="mt-1 font-bold">Total: INR {Math.round(total).toLocaleString("en-IN")}</p> : null}
        </div>
      ) : null}

      {props.shareOptions.includeItinerary ? (
        <div>
          <h3 className="bg-slate-200 p-2 text-center font-semibold">Short Itinerary</h3>
          <table className="mt-2 w-full border-collapse bg-white text-xs">
            <tbody>
              {itineraryRows.map((item) => (
                <tr key={item.id} className="border">
                  <td className="w-24 border p-2 font-semibold">Day {item.day.day_number}</td>
                  <td className="border p-2">{item.title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {props.shareOptions.includeIncExc ? (
        <div className="grid gap-4 md:grid-cols-2">
          <TextBlock title="Inclusions" value={props.inclusions} />
          <TextBlock title="Exclusions" value={props.exclusions} />
        </div>
      ) : null}
      {props.shareOptions.includeTerms ? <TextBlock title="Terms and Conditions" value={props.terms} /> : null}
      {props.remarks ? <TextBlock title="Remarks" value={props.remarks} /> : null}
    </div>
  );
}

function TextBlock({ title, value }: { title: string; value: string }) {
  return (
    <div>
      <h3 className="bg-slate-200 p-2 text-center font-semibold">{title}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
        {value.split("\n").filter(Boolean).map((line) => <li key={line}>{line}</li>)}
      </ul>
    </div>
  );
}

function buildShareText(args: {
  workspace: TripWorkspace;
  options: Array<PackageOption & { rows: Array<ItineraryItem & { day: ItineraryDay }>; net: number; given: number }>;
  breakdown: Array<{ label: string; net: number; total: number }>;
  items: Array<ItineraryItem & { day: ItineraryDay }>;
  inclusions: string;
  exclusions: string;
  terms: string;
  remarks: string;
  shareOptions: { includeIncExc: boolean; includePriceBreakup: boolean; hideTotalPrice: boolean; includeItinerary: boolean; includeTerms: boolean; similarHotelWord: boolean };
}) {
  const total = args.breakdown.reduce((sumValue, row) => sumValue + row.total, 0);
  const lines = [
    `Hi ${args.workspace.customer?.name || "Guest"},`,
    "",
    "Greetings from VoyageOS.",
    "Thank you for your query. Sharing the package details below.",
    "",
    `Trip ID ${args.workspace.trip.id.slice(0, 5).toUpperCase()}`,
    `${args.workspace.trip.title}`,
    `${args.workspace.trip.destination} · ${args.workspace.trip.start_date ?? "Date TBD"} · ${args.workspace.trip.days.length}D · ${args.workspace.trip.traveler_count} pax`,
    args.shareOptions.hideTotalPrice ? "" : `Total Price (INR): ${Math.round(total).toLocaleString("en-IN")}`,
    ""
  ];
  if (args.shareOptions.includePriceBreakup) {
    lines.push("Price breakup:", ...args.breakdown.map((row) => `${row.label}: INR ${Math.round(row.total).toLocaleString("en-IN")}`), "");
  }
  if (args.shareOptions.includeItinerary) {
    lines.push("Short itinerary:", ...args.items.filter((item) => ["hotel", "transfer", "activity", "meal", "flight"].includes(item.type)).map((item) => `Day ${item.day.day_number}: ${item.title}${item.type === "hotel" && args.shareOptions.similarHotelWord ? " / Similar" : ""}`), "");
  }
  if (args.shareOptions.includeIncExc) {
    lines.push("Inclusions:", args.inclusions, "", "Exclusions:", args.exclusions, "");
  }
  if (args.remarks) lines.push("Remarks:", args.remarks, "");
  if (args.shareOptions.includeTerms) lines.push("Terms:", args.terms);
  return lines.filter((line) => line !== "").join("\n");
}

function buildQuoteHtml(args: Parameters<typeof buildShareText>[0]) {
  const total = args.breakdown.reduce((sumValue, row) => sumValue + row.total, 0);
  const hotelRows = args.items.filter((item) => item.type === "hotel").map((item) => `
    <section class="hotel-card">
      <div>
        <div class="pill">Day ${item.day.day_number}</div>
        <h3>${escapeHtml(item.title)}${args.shareOptions.similarHotelWord ? " / Similar" : ""}</h3>
        <p>${escapeHtml(String(item.metadata?.room_type ?? "Room selected"))} · ${escapeHtml(String(item.metadata?.meal_plan ?? "Meal plan selected"))}</p>
        <strong>INR ${Number(item.cost_amount ?? 0).toLocaleString("en-IN")}</strong>
      </div>
      <img src="${hotelImageFor(item)}" alt="${escapeHtml(item.title)}" />
    </section>`).join("");
  const itinerary = args.items.filter((item) => ["flight", "transfer", "activity", "hotel", "meal"].includes(item.type)).map((item) => `
    <div class="day-row"><span>Day ${item.day.day_number}</span><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.description ?? "")}</p></div></div>`).join("");
  return printableShell(`
    <header class="hero"><h1>${escapeHtml(args.workspace.trip.title)}</h1><p>${escapeHtml(args.workspace.trip.destination)} · ${args.workspace.trip.start_date ?? "Date TBD"} · ${args.workspace.trip.days.length} Days · ${args.workspace.trip.traveler_count} Pax</p><h2>${args.shareOptions.hideTotalPrice ? "" : `INR ${Math.round(total).toLocaleString("en-IN")}`}</h2></header>
    <section><h2>Package Overview</h2><table><tbody><tr><th>Trip ID</th><td>${args.workspace.trip.id.slice(0, 5).toUpperCase()}</td></tr><tr><th>Guest</th><td>${escapeHtml(args.workspace.customer?.name ?? "Guest")}</td></tr><tr><th>Destination</th><td>${escapeHtml(args.workspace.trip.destination)}</td></tr><tr><th>Duration</th><td>${args.workspace.trip.days.length} Days</td></tr></tbody></table></section>
    ${hotelRows ? `<section><h2>Hotels / Accommodations</h2>${hotelRows}</section>` : ""}
    ${args.shareOptions.includeItinerary ? `<section><h2>Day Wise Itinerary</h2>${itinerary}</section>` : ""}
    ${args.shareOptions.includePriceBreakup ? `<section><h2>Price Breakup</h2><table>${args.breakdown.map((row) => `<tr><td>${escapeHtml(row.label)}</td><td>INR ${Math.round(row.total).toLocaleString("en-IN")}</td></tr>`).join("")}</table></section>` : ""}
    ${args.shareOptions.includeIncExc ? `<section class="grid"><div><h2>Inclusions</h2>${htmlList(args.inclusions)}</div><div><h2>Exclusions</h2>${htmlList(args.exclusions)}</div></section>` : ""}
    ${args.shareOptions.includeTerms ? `<section><h2>Terms and Conditions</h2>${htmlList(args.terms)}</section>` : ""}
  `);
}

function buildInvoiceSummary(workspace: TripWorkspace, breakdown: Array<{ label: string; total: number }>, form: { gstPercent: string; taxType: string }, fallbackTotal: number) {
  const base = breakdown.reduce((sumValue, row) => sumValue + row.total, 0) || fallbackTotal || Number(workspace.totals.selling_price || 0);
  const tax = form.taxType === "Hidden" ? 0 : Math.round(base * (Number(form.gstPercent || 0) / 100));
  return { base, tax, total: base + tax };
}

function buildInvoiceHtml(workspace: TripWorkspace, form: { buyerName: string; buyerGst: string; hsnSac: string; taxName: string; taxType: string; gstPercent: string; issueDate: string; dueDate: string }, invoice: { base: number; tax: number; total: number }, breakdown: Array<{ label: string; total: number }>) {
  return printableShell(`
    <header class="hero"><h1>INVOICE</h1><p>Trip #${workspace.trip.id.slice(0, 5).toUpperCase()} · ${escapeHtml(workspace.trip.title)}</p><h2>INR ${Math.round(invoice.total).toLocaleString("en-IN")}</h2></header>
    <section class="grid"><div><h2>Seller</h2><p><strong>VoyageOS Agency Workspace</strong></p><p>GST details configured by agency.</p></div><div><h2>Buyer</h2><p><strong>${escapeHtml(form.buyerName || workspace.customer?.name || "Guest")}</strong></p><p>GST: ${escapeHtml(form.buyerGst || "Not provided")}</p></div></section>
    <section><h2>Overview</h2><table><tbody><tr><th>Issue Date</th><td>${form.issueDate}</td></tr><tr><th>Due Date</th><td>${form.dueDate || "TBD"}</td></tr><tr><th>HSN/SAC</th><td>${escapeHtml(form.hsnSac)}</td></tr><tr><th>Tax Type</th><td>${escapeHtml(form.taxType)}</td></tr></tbody></table></section>
    <section><h2>Particulars</h2><table><thead><tr><th>S.No.</th><th>Particulars</th><th>HSN/SAC</th><th>Amount</th></tr></thead><tbody>${breakdown.map((row, index) => `<tr><td>${index + 1}</td><td>${escapeHtml(row.label)}</td><td>${escapeHtml(form.hsnSac)}</td><td>INR ${Math.round(row.total).toLocaleString("en-IN")}</td></tr>`).join("")}<tr><th colspan="3">Tax ${escapeHtml(form.taxName)} ${form.gstPercent}%</th><th>INR ${Math.round(invoice.tax).toLocaleString("en-IN")}</th></tr><tr><th colspan="3">Total</th><th>INR ${Math.round(invoice.total).toLocaleString("en-IN")}</th></tr></tbody></table></section>
  `);
}

function printableShell(content: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>VoyageOS</title><style>
    body{font-family:Inter,Arial,sans-serif;margin:0;background:#f5f7fb;color:#0f172a} main{max-width:900px;margin:0 auto;background:white;min-height:100vh;padding:32px}
    .hero{background:#20364d;color:white;border-radius:18px;padding:28px;margin-bottom:24px}.hero h1{margin:0 0 8px;font-size:34px}.hero h2{font-size:28px;margin:16px 0 0}
    section{margin:24px 0} h2{background:#e9eef5;padding:10px 14px;border-radius:8px;font-size:18px} table{width:100%;border-collapse:collapse;background:#fff} th,td{border:1px solid #dbe3ef;padding:10px;text-align:left}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}.hotel-card{display:grid;grid-template-columns:1fr 260px;gap:20px;border:1px solid #dbe3ef;border-radius:14px;padding:16px;margin:12px 0}.hotel-card img{width:260px;height:150px;object-fit:cover;border-radius:12px}.pill{display:inline-block;background:#20364d;color:white;border-radius:8px;padding:6px 10px;font-weight:700}
    .day-row{display:grid;grid-template-columns:90px 1fr;gap:18px;border-bottom:1px solid #e5edf6;padding:14px 0}.day-row span{font-weight:700;color:#2563eb} li{margin:6px 0}@media print{body{background:white}main{padding:0}.hero{border-radius:0}.no-print{display:none}}
  </style></head><body><main>${content}</main></body></html>`;
}

function openPrintableWindow(title: string, html: string) {
  const printWindow = window.open("", "_blank", "width=980,height=720");
  if (!printWindow) return;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.title = title;
  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => printWindow.print(), 700);
}

function htmlList(value: string) {
  return `<ul>${value.split("\n").filter(Boolean).map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`;
}

function hotelImageFor(item: ItineraryItem) {
  const area = String(item.metadata?.destination ?? item.metadata?.area ?? item.title).toLowerCase();
  if (area.includes("nubra")) return "https://commons.wikimedia.org/wiki/Special:FilePath/Nubra%20Valley%20Ladakh.jpg?width=700";
  if (area.includes("pangong")) return "https://commons.wikimedia.org/wiki/Special:FilePath/Pangong%20Tso%20lake-Ladakh.jpg?width=700";
  if (area.includes("diskit")) return "https://commons.wikimedia.org/wiki/Special:FilePath/Monk%20at%20Diskit%20Gompa.jpg?width=700";
  return "https://commons.wikimedia.org/wiki/Special:FilePath/Leh%20Palace%20from%20distance.jpg?width=700";
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;");
}

function normalizedInstallments(rows: Array<{ label: string; percentage: string; amount: string; dueDate: string }>, total: number) {
  return rows.map((row) => {
    const amount = Number(row.amount || Math.round(total * (Number(row.percentage || 0) / 100)));
    return { ...row, amount, percentage: total ? Math.round((amount / total) * 1000) / 10 : Number(row.percentage || 0) };
  });
}

function ordinalSuffix(value: number) {
  if (value === 1) return "st";
  if (value === 2) return "nd";
  if (value === 3) return "rd";
  return "th";
}

function packageShareMessage(
  title: string,
  options: Array<PackageOption & { rows: Array<ItineraryItem & { day: ItineraryDay }>; net: number; given: number }>,
  breakdown: Array<{ label: string; net: number; total: number }>,
  items: Array<ItineraryItem & { day: ItineraryDay }>,
  inclusions: string,
  exclusions: string,
  terms: string,
  remarks: string
) {
  const lines = [
    `Hi, sharing the package options for ${title}.`,
    "",
    "Package prices:",
    ...options.map((option, index) => `Option ${index + 1}: ${option.name} - INR ${Math.round(option.given).toLocaleString("en-IN")} (cost INR ${Math.round(option.net).toLocaleString("en-IN")})`),
    "",
    "Component breakup:",
    ...breakdown.map((row) => `${row.label}: INR ${Math.round(row.total).toLocaleString("en-IN")}`),
    "",
    "Short itinerary:",
    ...items
      .filter((item) => ["hotel", "transfer", "activity", "flight"].includes(item.type))
      .slice(0, 18)
      .map((item) => `Day ${item.day.day_number}: ${item.title}`),
    "",
    "Inclusions:",
    inclusions,
    "",
    "Exclusions:",
    exclusions,
    "",
    remarks ? `Remarks:\n${remarks}\n` : "",
    "Terms:",
    terms
  ];
  return lines.join("\n");
}
