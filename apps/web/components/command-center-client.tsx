"use client";

import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  Bell,
  Bot,
  BriefcaseBusiness,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Database,
  FileText,
  Gauge,
  Globe2,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UsersRound,
  XCircle
} from "lucide-react";
import type { ComponentType } from "react";

import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { askCopilot } from "@/lib/ai";
import { logout, type AuthUser } from "@/lib/auth";
import { listBookings } from "@/lib/bookings";
import { listCustomers } from "@/lib/customers";
import { listHotels } from "@/lib/hotels";
import { createItinerary, createItineraryDay, createItineraryItem, generateAIItinerary, listItineraries, updateItineraryDay } from "@/lib/itineraries";
import { ladakhDestinationCards, ladakhPackages } from "@/lib/ladakh-data";
import { listLeads } from "@/lib/leads";
import { listQuotations } from "@/lib/quotations";
import { listSuppliers } from "@/lib/suppliers";

type NavItem = {
  label: string;
  href: Route;
  icon: ComponentType<{ className?: string }>;
  description: string;
  permissions: AuthUser["role"][];
};

type Role = AuthUser["role"];

type AiMessage = {
  role: "user" | "assistant";
  content: string;
  href?: Route;
  hrefLabel?: string;
};

type SearchResult = {
  id: string;
  label: string;
  detail: string;
  module: string;
  href: Route;
};

type ModalState =
  | { type: "login"; title: string; description: string }
  | { type: "search"; title: string; description: string }
  | { type: "ai"; title: string; description: string }
  | { type: "notifications"; title: string; description: string }
  | { type: "locked"; title: string; description: string; href?: Route };

const nav: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, description: "Daily command center", permissions: ["super_admin", "agency_admin", "sales_executive", "operations", "finance", "supplier", "customer"] },
  { label: "CRM", href: "/crm/leads", icon: UsersRound, description: "Leads, customers, quotes", permissions: ["super_admin", "agency_admin", "sales_executive"] },
  { label: "AI Copilot", href: "/ai-workbench" as Route, icon: Bot, description: "Generate, parse, summarize", permissions: ["super_admin", "agency_admin", "sales_executive"] },
  { label: "Trips", href: "/trips" as Route, icon: BriefcaseBusiness, description: "Itinerary, quote, booking", permissions: ["super_admin", "agency_admin", "sales_executive", "operations", "finance"] },
  { label: "Operations", href: "/operations", icon: CalendarCheck, description: "Tours, drivers, guides", permissions: ["super_admin", "agency_admin", "operations"] },
  { label: "Accounting", href: "/payments", icon: CreditCard, description: "Invoices and payments", permissions: ["super_admin", "agency_admin", "finance"] },
  { label: "Reports", href: "/reports", icon: TrendingUp, description: "Analytics and charts", permissions: ["super_admin", "agency_admin", "finance"] },
  { label: "Customer Portal", href: "/customer-portal" as Route, icon: Globe2, description: "Own trips and documents", permissions: ["super_admin", "agency_admin", "customer"] },
  { label: "Settings", href: "/settings", icon: Settings, description: "Workspace configuration", permissions: ["super_admin", "agency_admin"] },
  { label: "Data Management", href: "/data-management" as Route, icon: Database, description: "Dataset imports", permissions: ["super_admin", "agency_admin"] },
  { label: "Super Admin", href: "/admin" as Route, icon: ShieldCheck, description: "Platform control panel", permissions: ["super_admin"] }
];

const roles: Array<{ role: Role; label: string; summary: string; focus: string }> = [
  { role: "super_admin", label: "Super Admin", summary: "Platform owner", focus: "Agencies, subscriptions, users, revenue, AI usage, logs" },
  { role: "agency_admin", label: "Agency Admin", summary: "Agency manager", focus: "Employees, roles, CRM, operations, finance, reports" },
  { role: "sales_executive", label: "Sales Executive", summary: "Sales workspace", focus: "Leads, customers, AI qualification, quotes, follow-ups" },
  { role: "operations", label: "Operations", summary: "Trip execution", focus: "Bookings, hotels, drivers, guides, confirmations" },
  { role: "finance", label: "Finance", summary: "Accounting", focus: "Invoices, payments, reports, outstanding balances" },
  { role: "supplier", label: "Supplier", summary: "Partner portal", focus: "Assigned bookings, vouchers, availability, invoices" },
  { role: "customer", label: "Customer", summary: "Traveler portal", focus: "Own trips, payments, documents, support chat" }
];

const todayStats = [
  { label: "New enquiries", value: "18", detail: "WhatsApp, Instagram, B2B, phone" },
  { label: "Active trips", value: "9", detail: "Leh, Nubra, Pangong, Sham Valley" },
  { label: "Quotes sent", value: "14", detail: "5 awaiting customer approval" },
  { label: "Confirmed bookings", value: "27", detail: "Hotels, transport, guides, permits" },
  { label: "Completed trips", value: "6", detail: "Feedback and repeat follow-up due" },
  { label: "Cancelled trips", value: "2", detail: "Refund/payment review needed" }
];

const agencyAnalytics = [
  { label: "Total Ladakh enquiries", value: "127" },
  { label: "Converted", value: "83" },
  { label: "Customers", value: "149" },
  { label: "Revenue", value: "₹81.0L" },
  { label: "Profit", value: "₹18.7L" },
  { label: "Avg package", value: "₹64k" }
];

const quickActions = [
  { label: "New enquiry", href: "/crm/leads" as Route },
  { label: "Build itinerary", href: "/trips" as Route },
  { label: "Create quote", href: "/trips" as Route },
  { label: "Book hotel", href: "/trips" as Route },
  { label: "Open booking workspace", href: "/trips" as Route },
  { label: "Create invoice", href: "/payments" as Route },
  { label: "Upload rates", href: "/data-management" as Route },
  { label: "Operations board", href: "/operations" as Route }
];

const leadStages = [
  { label: "New", count: 12, color: "bg-blue-500" },
  { label: "Qualified", count: 8, color: "bg-cyan-500" },
  { label: "Quotation", count: 6, color: "bg-amber-500" },
  { label: "Negotiation", count: 4, color: "bg-orange-500" },
  { label: "Won", count: 5, color: "bg-emerald-500" },
  { label: "Lost", count: 2, color: "bg-slate-400" }
];

const workspaceShortcuts = [
  { label: "Operations board", value: "Open", detail: "Open bookings, confirmations, suppliers, drivers, guides, and vouchers saved in your workspace.", href: "/operations" as Route },
  { label: "CRM pipeline", value: "Open", detail: "Open real leads and customers for your agency. Demo counts are not live totals.", href: "/crm/leads" as Route },
  { label: "Customer records", value: "Open", detail: "Review customer profiles, notes, documents, payments, and trip history from saved records.", href: "/customers" as Route },
  { label: "Reports", value: "Open", detail: "View analytics generated from recorded leads, bookings, quotations, payments, and suppliers.", href: "/reports" as Route }
];

const notifications: Array<{ title: string; detail: string; href: Route; tone: "ok" | "warn" | "info" }> = [
  { title: "Payment received", detail: "Open payments to review invoices, receipts, and outstanding balances.", href: "/payments" as Route, tone: "ok" },
  { title: "Hotel confirmation updated", detail: "Open Trips to verify confirmation number, voucher, and supplier notes.", href: "/trips" as Route, tone: "info" },
  { title: "Lead assigned", detail: "Open CRM to check the assigned lead and next follow-up.", href: "/crm/leads" as Route, tone: "info" },
  { title: "Passport missing", detail: "Open customers to update documents before trip confirmation.", href: "/customers" as Route, tone: "warn" },
  { title: "AI itinerary completed", detail: "Open Trips to review generated draft trip workspace.", href: "/trips" as Route, tone: "ok" },
  { title: "Supplier voucher pending", detail: "Open Trips to follow up on assigned booking documents.", href: "/trips" as Route, tone: "warn" }
];

const aiExamples = [
  "Generate Ladakh itinerary under ₹80k",
  "Create quotation for a qualified lead",
  "Find all unpaid invoices",
  "Explain the operations workflow",
  "Optimize Ladakh supplier cost",
  "Move lead to Won"
];

function copilotActionFor(message: string): Pick<AiMessage, "href" | "hrefLabel"> | null {
  const text = message.toLowerCase();
  if (text.includes("itinerary") || text.includes("plan trip") || text.includes("generate ladakh")) {
    return { href: "/ai-workbench" as Route, hrefLabel: "Open AI itinerary builder" };
  }
  if (text.includes("quote") || text.includes("quotation")) {
    return { href: "/trips" as Route, hrefLabel: "Open trip quote workspace" };
  }
  if (text.includes("unpaid") || text.includes("invoice") || text.includes("payment") || text.includes("outstanding")) {
    return { href: "/payments" as Route, hrefLabel: "Open accounting" };
  }
  if (text.includes("operation") || text.includes("departure") || text.includes("arrival") || text.includes("driver") || text.includes("guide")) {
    return { href: "/operations" as Route, hrefLabel: "Open operations" };
  }
  if (text.includes("supplier") || text.includes("cost") || text.includes("margin")) {
    return { href: "/trips" as Route, hrefLabel: "Open pricing workspace" };
  }
  if (text.includes("lead") || text.includes("won") || text.includes("crm")) {
    return { href: "/crm/leads" as Route, hrefLabel: "Open CRM leads" };
  }
  return null;
}

export function CommandCenterClient() {
  const router = useRouter();
  const [modal, setModal] = useState<ModalState | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [role, setRole] = useState<Role>("agency_admin");
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([
    { role: "assistant", content: "Hi, I am Voyage AI. Ask me to plan a trip, draft a follow-up, explain a module, or summarize an operation." }
  ]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [packageCreating, setPackageCreating] = useState<string | null>(null);

  const activeRole = user?.role ?? role;
  const googleConfigured = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);
  const selectedRole = useMemo(() => roles.find((item) => item.role === activeRole) ?? roles[1], [activeRole]);
  const visibleNav = useMemo(() => (user ? nav.filter((item) => item.permissions.includes(activeRole)) : nav.filter((item) => item.label !== "Super Admin")), [activeRole, user]);
  const isLocked = !user;

  useEffect(() => {
    if (!user) {
      return;
    }
    visibleNav.forEach((item) => {
      router.prefetch(item.href);
    });
  }, [router, user, visibleNav]);

  useEffect(() => {
    const storedScroll = sessionStorage.getItem("voyageos_dashboard_scroll");
    if (!storedScroll) return;
    const y = Number(storedScroll);
    if (!Number.isFinite(y) || y <= 0) return;
    const timeout = window.setTimeout(() => window.scrollTo({ top: y, behavior: "instant" }), 80);
    return () => window.clearTimeout(timeout);
  }, []);

  function rememberDashboardPosition() {
    sessionStorage.setItem("voyageos_dashboard_scroll", String(window.scrollY));
  }

  useEffect(() => {
    const storedUser = localStorage.getItem("voyageos_user");
    if (!storedUser) {
      setAuthLoaded(true);
      return;
    }

    try {
      setUser(JSON.parse(storedUser) as AuthUser);
    } catch {
      localStorage.removeItem("voyageos_user");
    } finally {
      setAuthLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!user || modal?.type !== "search") {
      setSearchResults([]);
      setSearchLoading(false);
      setSearchError(null);
      return;
    }

    const query = searchText.trim();
    if (query.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      setSearchError(null);
      return;
    }

    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      setSearchLoading(true);
      setSearchError(null);
      const params = new URLSearchParams({ search: query, page: "1", page_size: "5" });
      const destinationParams = new URLSearchParams({ destination: query, page: "1", page_size: "5" });

      try {
        const [leads, customers, bookings, hotels, suppliers, itineraries, quotations] = await Promise.allSettled([
          listLeads(params),
          listCustomers(params),
          listBookings(params),
          listHotels(destinationParams),
          listSuppliers(params),
          listItineraries(params),
          listQuotations()
        ]);

        if (cancelled) {
          return;
        }

        const results: SearchResult[] = [];
        if (leads.status === "fulfilled") {
          results.push(...leads.value.items.map((lead) => ({
            id: `lead-${lead.id}`,
            label: lead.full_name,
            detail: [lead.destination, lead.stage, lead.phone ?? lead.email].filter(Boolean).join(" • "),
            module: "Lead",
            href: "/crm/leads" as Route
          })));
        }
        if (customers.status === "fulfilled") {
          results.push(...customers.value.items.map((customer) => ({
            id: `customer-${customer.id}`,
            label: customer.full_name,
            detail: [customer.phone, customer.email, customer.nationality].filter(Boolean).join(" • "),
            module: "Customer",
            href: `/customers/${customer.id}` as Route
          })));
        }
        if (bookings.status === "fulfilled") {
          results.push(...bookings.value.items.map((booking) => ({
            id: `booking-${booking.id}`,
            label: booking.service_name,
            detail: [booking.guest_name, booking.destination, booking.status].filter(Boolean).join(" • "),
            module: "Booking",
            href: "/bookings" as Route
          })));
        }
        if (hotels.status === "fulfilled") {
          results.push(...hotels.value.items.map((hotel) => ({
            id: `hotel-${hotel.id}`,
            label: hotel.name,
            detail: [hotel.destination, hotel.star_rating ? `${hotel.star_rating} star` : null, hotel.address].filter(Boolean).join(" • "),
            module: "Hotel",
            href: `/hotels/${hotel.id}` as Route
          })));
        }
        if (suppliers.status === "fulfilled") {
          results.push(...suppliers.value.items.map((supplier) => ({
            id: `supplier-${supplier.id}`,
            label: supplier.name,
            detail: [supplier.type, supplier.destination, supplier.phone ?? supplier.email].filter(Boolean).join(" • "),
            module: "Supplier",
            href: `/suppliers/${supplier.id}` as Route
          })));
        }
        if (itineraries.status === "fulfilled") {
          results.push(...itineraries.value.items.map((itinerary) => ({
            id: `itinerary-${itinerary.id}`,
            label: itinerary.title,
            detail: [itinerary.destination, itinerary.status].filter(Boolean).join(" • "),
            module: "Itinerary",
            href: `/itineraries/${itinerary.id}` as Route
          })));
        }
        if (quotations.status === "fulfilled") {
          const matchedQuotes = quotations.value
            .filter((quotation) => [quotation.quote_number, quotation.status, quotation.currency, quotation.grand_total].join(" ").toLowerCase().includes(query.toLowerCase()))
            .slice(0, 5);
          results.push(...matchedQuotes.map((quotation) => ({
            id: `quotation-${quotation.id}`,
            label: quotation.quote_number,
            detail: [quotation.status, `${quotation.currency} ${quotation.grand_total}`].join(" • "),
            module: "Quotation",
            href: `/quotations/itinerary/${quotation.itinerary_id}` as Route
          })));
        }

        setSearchResults(results.slice(0, 20));
      } catch (err) {
        if (!cancelled) {
          setSearchError(err instanceof Error ? err.message : "Search failed");
        }
      } finally {
        if (!cancelled) {
          setSearchLoading(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [modal?.type, searchText, user]);

  useEffect(() => {
    let cancelled = false;

    async function checkApi() {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000"}/api/v1/health`, {
          cache: "no-store"
        });
        if (!cancelled) {
          setApiOnline(response.ok);
        }
      } catch {
        if (!cancelled) {
          setApiOnline(false);
        }
      }
    }

    void checkApi();
    const interval = window.setInterval(checkApi, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  function lock(title: string, description: string, href?: Route) {
    setModal({ type: "locked", title, description, href });
  }

  async function runCopilot(prompt = aiPrompt) {
    const trimmed = prompt.trim();
    if (!trimmed) {
      return;
    }
    if (isLocked) {
      lock("Login required", "Login to run AI actions on your real agency workspace.", "/login");
      return;
    }

    setModal({ type: "ai", title: "Voyage AI Copilot", description: "Ask questions and get live answers from Voyage AI." });
    setAiPrompt("");
    setAiError(null);
    setAiLoading(true);
    setAiMessages((current) => [...current, { role: "user", content: trimmed }]);
    try {
      if (isItineraryGenerationPrompt(trimmed)) {
        const request = parseItineraryPrompt(trimmed);
        const result = await generateAIItinerary(request);
        setAiMessages((current) => [
          ...current,
          {
            role: "assistant",
            content: `Created ${result.itinerary.title} with ${result.itinerary.days.length} day(s), hotels, activities, transfers, and estimated costs. It is saved as a draft itinerary.`,
            href: `/itineraries/${result.itinerary.id}` as Route,
            hrefLabel: "Open itinerary"
          }
        ]);
      } else {
        const response = await askCopilot(trimmed);
        const action = copilotActionFor(trimmed);
        setAiMessages((current) => [...current, { role: "assistant", content: response.answer, ...action }]);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI Copilot failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleLogout() {
    const token = localStorage.getItem("voyageos_token");
    if (token) {
      try {
        await logout(token);
      } catch {
        // Local logout still clears the stale browser session.
      }
    }
    localStorage.removeItem("voyageos_token");
    localStorage.removeItem("voyageos_user");
    setUser(null);
  }

  async function openPackageItinerary(packageName: string) {
    const selected = ladakhPackages.find((item) => item.name === packageName);
    if (!selected) return;
    if (isLocked) {
      lock("Login required", "Login to turn this package into an editable day-wise itinerary.", "/login");
      return;
    }
    setPackageCreating(selected.name);
    try {
      const itinerary = await createItinerary({
        title: selected.name,
        destination: "Ladakh",
        start_date: packageStartDate(),
        end_date: packageEndDate(selected.days),
        traveler_count: 2,
        status: "draft"
      });
      const days = packageDays(selected);
      for (let index = 0; index < days.length; index += 1) {
        const plan = days[index];
        const day = itinerary.days[index] ?? await createItineraryDay(itinerary.id, {
          title: plan.title,
          date: addDateOffset(packageStartDate(), index)
        });
        await updateItineraryDay(itinerary.id, day.id, { title: plan.title, date: addDateOffset(packageStartDate(), index) });
        await createItineraryItem(itinerary.id, day.id, {
          type: "transfer",
          title: plan.transfer,
          description: plan.routeNote,
          cost_amount: String(plan.transportCost),
          cost_currency: "INR",
          metadata: { source: "package_suggestion", package_name: selected.name, editable: true }
        });
        await createItineraryItem(itinerary.id, day.id, {
          type: "hotel",
          title: `Stay near ${plan.stay}`,
          description: `${plan.hotelNote}. Choose exact hotel, room type, and meal plan in the booking workspace.`,
          cost_amount: String(plan.hotelCost),
          cost_currency: "INR",
          metadata: { source: "package_suggestion", package_name: selected.name, stay_area: plan.stay, editable: true }
        });
        await createItineraryItem(itinerary.id, day.id, {
          type: "activity",
          title: plan.activity,
          description: "Editable sightseeing/activity line from the selected package.",
          cost_amount: String(plan.activityCost),
          cost_currency: "INR",
          metadata: { source: "package_suggestion", package_name: selected.name, editable: true }
        });
      }
      router.push(`/itineraries/${itinerary.id}` as Route);
    } catch (err) {
      setModal({
        type: "locked",
        title: "Package creation failed",
        description: err instanceof Error ? err.message : "Could not create this package itinerary. Try again from Itineraries.",
        href: "/itineraries" as Route
      });
    } finally {
      setPackageCreating(null);
    }
  }

  if (!authLoaded) {
    return <main className="min-h-screen bg-[#eef3f8]" />;
  }

  if (!user) {
    return <PublicDashboard apiOnline={apiOnline} />;
  }

  return (
    <main
      className="min-h-screen overflow-x-hidden bg-[#eef3f8] text-slate-950"
      onClickCapture={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("a[href^='/']")) rememberDashboardPosition();
      }}
    >
      {mobileSidebarOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      ) : null}
      <div
        className="grid min-h-screen grid-cols-1 lg:grid-cols-[var(--shell-sidebar)_minmax(0,1fr)]"
        style={{ "--shell-sidebar": sidebarCollapsed ? "88px" : "292px" } as CSSProperties & Record<"--shell-sidebar", string>}
      >
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-[292px] -translate-x-full overflow-y-auto border-r border-white/70 bg-white/95 px-4 py-5 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl lg:sticky lg:top-0 lg:block lg:h-screen lg:translate-x-0 ${mobileSidebarOpen ? "translate-x-0" : ""} ${sidebarCollapsed ? "lg:w-[88px]" : "lg:w-[292px]"}`}
        >
          <div className={`flex items-center gap-3 px-2 ${sidebarCollapsed ? "lg:justify-center" : ""}`}>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-white">
              <Plane className="h-5 w-5" />
            </div>
            <div className={sidebarCollapsed ? "lg:hidden" : ""}>
              <div className="font-semibold">VoyageOS</div>
              <div className="text-xs text-slate-500">AI Travel Operating System</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((current) => !current)}
            className="mt-4 hidden h-9 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-600 transition hover:bg-slate-50 lg:flex"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            <span className={sidebarCollapsed ? "lg:hidden" : ""}>{sidebarCollapsed ? "Expand" : "Collapse"}</span>
          </button>

          <button
            type="button"
            onClick={() => setModal({ type: "search", title: "Global Search", description: "Search customers, leads, bookings, invoices, suppliers, hotels, itineraries, and payments." })}
            className={`mt-6 flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-500 ${sidebarCollapsed ? "lg:justify-center" : ""}`}
          >
            <Search className="h-4 w-4" />
            <span className={sidebarCollapsed ? "lg:hidden" : ""}>Search everything</span>
            <span className={`ml-auto rounded bg-slate-100 px-1.5 py-0.5 text-[10px] ${sidebarCollapsed ? "lg:hidden" : ""}`}>⌘K</span>
          </button>

          <nav className="mt-5 space-y-1">
            {visibleNav.map(({ label, href, icon: Icon, description }) => (
              <Link
                key={label}
                href={href}
                prefetch
                title={sidebarCollapsed ? label : undefined}
                onPointerEnter={() => router.prefetch(href)}
                onClick={() => setMobileSidebarOpen(false)}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-950 hover:text-white active:scale-[0.99] ${sidebarCollapsed ? "lg:justify-center" : ""}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className={`min-w-0 flex-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                  <span className="block font-medium">{label}</span>
                  <span className="block truncate text-xs text-slate-400 group-hover:text-white/70">{description}</span>
                </span>
              </Link>
            ))}
          </nav>
        </aside>

        <section className="min-w-0">
          <header className="sticky top-0 z-20 border-b border-white/70 bg-white/80 px-4 py-3 backdrop-blur-xl md:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  aria-label="Open navigation"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white lg:hidden"
                  onClick={() => setMobileSidebarOpen(true)}
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-tight">{user ? "Agency Workspace" : "VoyageOS"}</h1>
                <p className="text-sm text-slate-500">{user ? `${selectedRole.label} workspace` : "AI-powered travel ERP and CRM for agencies, operators, and DMCs."}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModal({ type: "notifications", title: "Notification Center", description: "Payments, visas, hotel confirmations, driver assignments, customer replies, and AI completions." })}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
                >
                  <Bell className="h-4 w-4" />
                  <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] text-white">12</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: "ai", title: "Voyage AI Copilot", description: "Ask AI to generate itineraries, create quotes, email customers, find unpaid invoices, and summarize bookings." })}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-3 text-sm font-medium text-white"
                >
                  <Bot className="h-4 w-4" />
                  AI Assistant
                </button>
                <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600">
                  {apiOnline ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-amber-600" />}
                  {apiOnline === null ? "Checking API" : apiOnline ? "API online" : "API offline"}
                </div>
                {user ? (
                  <>
                    <span className="inline-flex h-10 items-center rounded-xl border border-blue-100 bg-blue-50 px-3 text-sm font-medium text-blue-700">
                      {selectedRole.label}
                    </span>
                    <button type="button" onClick={handleLogout} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium">
                      <LogOut className="h-4 w-4" />
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setModal({ type: "login", title: "Welcome Back", description: "Login to unlock your agency workspace, real records, exports, and AI actions." })}
                      className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
                    >
                      Login
                    </button>
                    <Link href="/register" className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-3 text-sm font-medium text-white">
                      Create Workspace
                    </Link>
                  </>
                )}
              </div>
            </div>
          </header>

          <div className="space-y-5 p-4 md:p-6">
            <section className="overflow-hidden rounded-3xl border border-white/70 bg-white shadow-[0_30px_90px_rgba(15,23,42,0.10)]">
              <div className="grid gap-6 p-5 lg:grid-cols-[1.2fr_0.8fr] lg:p-8">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    CRM • AI Planning • Supplier Ops • Payments • Customer Portal
                  </div>
                  <h2 className="mt-4 max-w-4xl text-4xl font-semibold tracking-tight md:text-5xl">
                    Run a travel agency from first enquiry to final payment.
                  </h2>
                  <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
                    VoyageOS turns incoming trip requests into qualified leads, real itineraries, priced quotations, supplier bookings, operations tasks, payment records, and customer-ready trip portals.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link href="/crm/leads" className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-medium text-white">
                      Explore CRM
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setModal({ type: "ai", title: "Voyage AI Copilot", description: "Try prompts like Generate Ladakh itinerary, Create quotation, or Find unpaid invoices." })}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium"
                    >
                      Try AI Copilot
                      <Bot className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-950 p-4 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium">Your Workspace</div>
                      <div className="text-xs text-white/60">Only modules allowed for this role are visible</div>
                    </div>
                    {isLocked ? <Lock className="h-4 w-4 text-white/60" /> : <Gauge className="h-4 w-4 text-emerald-300" />}
                  </div>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {(user ? [selectedRole] : roles).map((item) => (
                      <button
                        key={item.role}
                        type="button"
                        onClick={() => setRole(item.role)}
                        className={`rounded-xl border p-3 text-left transition ${
                          role === item.role ? "border-blue-400 bg-blue-500/20" : "border-white/10 bg-white/5 hover:bg-white/10"
                        }`}
                      >
                        <div className="text-sm font-medium">{item.label}</div>
                        <div className="mt-1 text-xs text-white/60">{item.summary}</div>
                      </button>
                    ))}
                  </div>
                  <div className="mt-4 rounded-xl bg-white/10 p-3">
                    <div className="text-xs uppercase tracking-wide text-white/50">Current view</div>
                    <div className="mt-1 font-medium">{selectedRole.label}</div>
                    <p className="mt-1 text-sm text-white/70">{selectedRole.focus}</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">Today&apos;s Ladakh Desk</h2>
                    <p className="text-sm text-slate-500">Enquiries, trips, quotations, bookings, and cancellation attention for the active agency workspace.</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">Agency view</span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {todayStats.map((stat) => (
                    <div key={stat.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="text-2xl font-semibold">{stat.value}</div>
                      <div className="mt-1 text-sm font-medium">{stat.label}</div>
                      <p className="mt-1 text-xs leading-5 text-slate-500">{stat.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold">Quick Actions</h2>
                <p className="mt-1 text-sm text-slate-500">One-click path from enquiry to booking and payment.</p>
                <div className="mt-4 grid gap-2">
                  {quickActions.map((action) => (
                    <Link key={action.label} href={action.href} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium transition hover:bg-slate-950 hover:text-white">
                      {action.label}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            <section className="grid gap-5 2xl:grid-cols-[360px_minmax(0,1fr)_360px]">
              <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold">Agency Analytics</h2>
                <p className="text-sm text-slate-500">Example agency snapshot; live values come from saved records.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {agencyAnalytics.map((item) => (
                    <div key={item.label} className="rounded-2xl border border-slate-200 p-3">
                      <div className="text-xl font-semibold">{item.value}</div>
                      <div className="mt-1 text-xs text-slate-500">{item.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold">Popular Ladakh Routes</h2>
                <p className="text-sm text-slate-500">Use these to steer enquiries into ready package suggestions.</p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {ladakhDestinationCards.map((card) => (
                    <div key={card.title} className="relative min-h-36 overflow-hidden rounded-2xl border border-slate-200">
                      <img className="absolute inset-0 h-full w-full object-cover" src={card.imageUrl} alt={card.title} />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                      <div className="absolute bottom-0 p-4 text-white">
                        <div className="font-semibold">{card.title}</div>
                        <p className="text-xs text-white/80">{card.subtitle}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold">Package Suggestions</h2>
                <p className="text-sm text-slate-500">Standard packages stay editable and should not force-fit the budget.</p>
                <div className="mt-4 space-y-3">
                  {ladakhPackages.map((item) => (
                    <button key={item.name} type="button" onClick={() => void openPackageItinerary(item.name)} className="block w-full rounded-2xl border border-slate-200 p-3 text-left transition hover:bg-slate-50">
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-medium">{item.name}</div>
                        <div className="text-sm font-semibold">{packageCreating === item.name ? "Opening..." : `₹${item.estimatedCost.toLocaleString("en-IN")}`}</div>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">{item.route.join(" → ")}</div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_300px]">
              <div className="space-y-5">
                <section className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
                  <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Lead Command Board</h2>
                        <p className="text-sm text-slate-500">See where enquiries are stuck and jump to the right CRM action.</p>
                      </div>
                      <Link href="/crm/leads" className="text-sm font-medium text-blue-700">Open CRM</Link>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
                      {leadStages.map((stage) => (
                        <div key={stage.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                          <div className={`h-1.5 rounded-full ${stage.color}`} />
                          <div className="mt-3 text-sm font-medium">{stage.label}</div>
                          <div className="mt-1 text-2xl font-semibold">{stage.count}</div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {[
                        { title: "Capture enquiry", detail: "Add WhatsApp, Instagram, B2B, website, or phone leads.", href: "/crm/leads" as Route, cta: "New lead" },
                        { title: "AI qualify", detail: "Parse destination, dates, budget, travelers, urgency, and lead score.", href: "/ai-workbench" as Route, cta: "Open AI" },
                        { title: "Build proposal", detail: "Create itinerary, attach hotels/transport, and generate quotation.", href: "/trips" as Route, cta: "Open trip" },
                        { title: "Confirm booking", detail: "Turn approved quote into supplier confirmations, voucher, invoice, and payment plan.", href: "/operations" as Route, cta: "Operations" }
                      ].map((item) => (
                        <Link key={item.title} href={item.href} className="rounded-2xl border border-slate-200 p-4 transition hover:bg-slate-50">
                          <div className="flex items-center justify-between gap-3">
                            <div className="font-medium">{item.title}</div>
                            <span className="rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700">{item.cta}</span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-500">{item.detail}</p>
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
                    <h2 className="text-lg font-semibold">AI Command Center</h2>
                    <p className="text-sm text-slate-500">Like ChatGPT inside your CRM.</p>
                    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                      <div className="text-sm font-medium">Hi {user?.full_name?.split(" ")[0] ?? "there"}</div>
                      <div className="mt-1 text-sm text-slate-500">What do you want to do?</div>
                      <div className="mt-3 flex gap-2">
                        <Input value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} placeholder="Ask Voyage AI..." />
                        <button
                          type="button"
                          onClick={() => void runCopilot()}
                          className="rounded-xl bg-slate-950 px-3 text-sm font-medium text-white"
                        >
                          Ask
                        </button>
                      </div>
                    </div>
                    <div className="mt-4 grid gap-2">
                      {aiExamples.map((example) => (
                        <button
                          key={example}
                          type="button"
                          onClick={() => {
                            setAiPrompt(example);
                            void runCopilot(example);
                          }}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50"
                        >
                          {example}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              </div>

              <aside className="space-y-5">
                <section className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
                  <h2 className="text-lg font-semibold">Shortcuts</h2>
                  <p className="mt-1 text-sm text-slate-500">Small jump box for daily work.</p>
                  <div className="mt-4 grid gap-2">
                    {[...workspaceShortcuts, { label: "Trips", value: "Open", detail: "Main booking workspace for itinerary, pricing, quote, supplier confirmation, and payments.", href: "/trips" as Route }].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          if (isLocked) {
                            lock(item.label, item.detail, item.href);
                            return;
                          }
                          router.push(item.href);
                        }}
                        className="rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"
                      >
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-medium">{item.label}</div>
                          <div className="text-sm font-semibold">{item.value}</div>
                        </div>
                        <div className="mt-1 line-clamp-2 text-xs text-slate-500">{item.detail}</div>
                      </button>
                    ))}
                  </div>
                </section>
              </aside>
            </section>
          </div>
        </section>
      </div>

      <Dialog open={Boolean(modal)} title={modal?.title ?? ""} description={modal?.description} onClose={() => setModal(null)}>
        {modal?.type === "login" ? (
          <div className="space-y-4">
            <Input type="email" placeholder="Email" />
            <Input type="password" placeholder="Password" />
            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-500">
                <input type="checkbox" />
                Remember me
              </label>
              <Link href={"/forgot-password" as Route} className="text-blue-700">Forgot password?</Link>
            </div>
            <Link href="/login" className="flex h-10 items-center justify-center rounded-xl bg-slate-950 text-sm font-medium text-white">
              Login
            </Link>
            {googleConfigured ? (
              <Link href="/login" className="flex h-10 items-center justify-center rounded-xl border border-slate-200 text-sm font-medium">
                Continue with Google
              </Link>
            ) : null}
          </div>
        ) : null}

        {modal?.type === "search" ? (
          <div className="space-y-4">
            <Input autoFocus value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search customer, invoice, hotel, lead..." />
            {!user ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                Login to search real workspace records.
              </div>
            ) : searchText.trim().length < 2 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                Type at least 2 characters to search leads, customers, bookings, hotels, suppliers, itineraries, and quotations.
              </div>
            ) : searchLoading ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                Searching your workspace...
              </div>
            ) : searchError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {searchError}
              </div>
            ) : searchResults.length ? (
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {searchResults.map((result) => (
                  <Link
                    key={result.id}
                    href={result.href}
                    onClick={() => setModal(null)}
                    className="block rounded-xl border border-slate-200 p-3 transition hover:border-blue-200 hover:bg-blue-50/50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-medium">{result.label}</div>
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600">{result.module}</span>
                    </div>
                    <div className="mt-1 text-sm text-slate-500">{result.detail || "Open record"}</div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                No matching records found for &quot;{searchText.trim()}&quot;.
              </div>
            )}
          </div>
        ) : null}

        {modal?.type === "ai" ? (
          <div className="space-y-3">
            <div className="max-h-72 space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3">
              {aiMessages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={`rounded-2xl px-3 py-2 text-sm leading-6 ${message.role === "user" ? "ml-8 bg-slate-950 text-white" : "mr-8 bg-white text-slate-700"}`}>
                  <div>{message.content}</div>
                  {message.href ? (
                    <Link href={message.href} className="mt-2 inline-flex rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white">
                      {message.hrefLabel ?? "Open"}
                    </Link>
                  ) : null}
                </div>
              ))}
              {aiLoading ? <div className="mr-8 rounded-2xl bg-white px-3 py-2 text-sm text-slate-500">Thinking...</div> : null}
            </div>
            {aiError ? <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{aiError}</div> : null}
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void runCopilot();
              }}
            >
              <Input value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} placeholder="Ask Voyage AI..." />
              <button type="submit" disabled={aiLoading} className="rounded-xl bg-slate-950 px-4 text-sm font-medium text-white disabled:opacity-60">
                Ask
              </button>
            </form>
            {aiExamples.map((example) => (
              <button key={example} type="button" onClick={() => void runCopilot(example)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50">
                {example}
              </button>
            ))}
            {isLocked ? (
              <Link href="/login" className="inline-flex rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white">
                Login to run AI
              </Link>
            ) : null}
          </div>
        ) : null}

        {modal?.type === "notifications" ? (
          <div className="space-y-2">
            {notifications.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                onClick={() => setModal(null)}
                className="block rounded-xl border border-slate-200 p-3 text-sm transition hover:border-blue-200 hover:bg-blue-50/50"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{item.title}</span>
                  <span className={`rounded-full px-2 py-1 text-xs ${item.tone === "ok" ? "bg-emerald-50 text-emerald-700" : item.tone === "warn" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}>
                    Open
                  </span>
                </div>
                <p className="mt-1 text-slate-500">{item.detail}</p>
              </Link>
            ))}
          </div>
        ) : null}

        {modal?.type === "locked" ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Sign in to access your agency workspace and unlock real data/actions.
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/login" className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white">
                Login
              </Link>
              <Link href="/register" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium">
                Create Agency
              </Link>
              {modal.href ? (
                <Link href={modal.href} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium">
                  View Demo Page
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </Dialog>
    </main>
  );
}

function PublicDashboard({ apiOnline }: { apiOnline: boolean | null }) {
  const features = [
    { title: "CRM and Lead Management", description: "Capture travel enquiries, parse requirements, qualify leads, and manage customer follow-ups.", icon: UsersRound },
    { title: "AI Itinerary Builder", description: "Generate and edit day-wise itineraries with hotels, activities, transfers, timelines, and costs.", icon: Plane },
    { title: "Quotation Builder", description: "Convert itineraries into quotations with markup, tax, discount, profit, PDF, and share links.", icon: FileText },
    { title: "Bookings and Operations", description: "Track hotels, flights, activities, transfers, drivers, guides, confirmations, and vouchers.", icon: BriefcaseBusiness },
    { title: "Accounting", description: "Manage invoices, payment records, outstanding balances, and customer or supplier ledgers.", icon: CreditCard },
    { title: "Portals", description: "Give customers and suppliers restricted access to trips, documents, vouchers, assigned bookings, and support.", icon: Globe2 }
  ];

  return (
    <main className="min-h-screen bg-[#eef3f8] text-slate-950">
      <header className="border-b border-white/70 bg-white/85 px-4 py-4 backdrop-blur-xl md:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-white">
              <Plane className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">VoyageOS</div>
              <div className="text-xs text-slate-500">AI Travel Operating System</div>
            </div>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600">
              {apiOnline ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-amber-600" />}
              {apiOnline === null ? "Checking API" : apiOnline ? "API online" : "API offline"}
            </div>
            <Link href="/login" className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium">
              Login
            </Link>
            <Link href="/register" className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-medium text-white">
              Create Workspace
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-8 md:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:py-12">
        <div className="flex flex-col justify-center">
          <div className="inline-flex w-fit items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            <Sparkles className="h-3.5 w-3.5" />
            Built for travel agencies, tour operators, DMCs, and corporate travel teams
          </div>
          <h1 className="mt-5 max-w-4xl text-4xl font-semibold tracking-tight md:text-6xl">
            One operating system for leads, trips, bookings, finance, and AI.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600">
            VoyageOS helps a travel business move from enquiry to AI qualification, itinerary, quotation, supplier booking, operations, payment tracking, customer portal, and reports.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/register" className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-medium text-white">
              Create agency workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/login" className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium">
              Login to workspace
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border border-white/70 bg-slate-950 p-5 text-white shadow-[0_30px_90px_rgba(15,23,42,0.18)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Live Workspace Preview</div>
              <div className="text-xs text-white/55">Demo view. Real records unlock after login.</div>
            </div>
            <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-medium text-emerald-200">Role aware</span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              { label: "CRM", value: "AI qualified leads", icon: UsersRound },
              { label: "Itineraries", value: "Editable day plans", icon: Plane },
              { label: "Quotations", value: "Markup and GST ready", icon: FileText },
              { label: "Operations", value: "Tours, drivers, vouchers", icon: CalendarCheck }
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.08] p-4">
                <Icon className="h-5 w-5 text-blue-200" />
                <div className="mt-4 text-lg font-semibold">{label}</div>
                <div className="mt-1 text-xs text-white/60">{value}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/10 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Bot className="h-4 w-4 text-blue-200" />
              Voyage AI Copilot
            </div>
            <p className="mt-2 text-sm leading-6 text-white/65">
              Parse enquiries, generate itineraries, draft follow-ups, create quotes, and summarize agency work from one assistant.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-10 md:px-8">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {features.map(({ title, description, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
            </article>
          ))}
        </div>
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-600">
          Public visitors see the product preview. After login, each agency sees only its own customers, bookings, quotations, itineraries, suppliers, payments, and reports based on the signed-in role.
        </div>
      </section>
    </main>
  );
}

function isItineraryGenerationPrompt(prompt: string) {
  const lowered = prompt.toLowerCase();
  return lowered.includes("generate") && lowered.includes("itinerary");
}

function parseItineraryPrompt(prompt: string) {
  const destination = extractDestination(prompt);
  const budget = extractBudget(prompt);
  const start = new Date();
  start.setDate(start.getDate() + 14);
  const end = new Date(start);
  end.setDate(end.getDate() + 4);

  return {
    destination,
    budget_amount: String(budget.amount),
    budget_currency: budget.currency,
    start_date: formatDate(start),
    end_date: formatDate(end),
    traveler_count: 2,
    travel_style: "balanced"
  };
}

function packageDays(selected: (typeof ladakhPackages)[number]) {
  const standard = [
    {
      title: "Arrive Leh and acclimatize",
      stay: "Leh",
      transfer: "Kushok Bakula Rimpochee Airport to Leh hotel",
      routeNote: "Short airport pickup. Keep sightseeing light due to altitude.",
      hotelNote: "Leh hotel base for acclimatization",
      activity: "Shanti Stupa sunset and Leh Market orientation",
      hotelCost: 4200,
      transportCost: 1800,
      activityCost: 500
    },
    {
      title: "Leh local monasteries",
      stay: "Leh",
      transfer: "Leh local sightseeing circuit",
      routeNote: "Shey, Thiksey, Hemis, Leh Palace depending on guest pace.",
      hotelNote: "Second Leh night before high-pass travel",
      activity: "Shey Palace, Thiksey Monastery, Hemis and Leh Palace",
      hotelCost: 4200,
      transportCost: 3500,
      activityCost: 1200
    },
    {
      title: "Sham Valley excursion",
      stay: "Leh",
      transfer: "Leh to Sham Valley and return",
      routeNote: "Indus-Zanskar Sangam, Magnetic Hill and Pathar Sahib.",
      hotelNote: "Return to Leh for convenient next morning departure",
      activity: "Sangam, Magnetic Hill, Gurudwara Pathar Sahib",
      hotelCost: 4200,
      transportCost: 4500,
      activityCost: 800
    },
    {
      title: "Nubra Valley via Khardung La",
      stay: "Hunder / Diskit, Nubra",
      transfer: "Leh to Nubra via Khardung La",
      routeNote: "Do not return to Leh; overnight in Nubra for Diskit and Hunder.",
      hotelNote: "Nubra stay near Diskit/Hunder for route convenience",
      activity: "Diskit Monastery, Maitreya Buddha and Hunder dunes",
      hotelCost: 7800,
      transportCost: 8900,
      activityCost: 1500
    },
    {
      title: "Pangong via Shyok",
      stay: "Spangmik / Pangong",
      transfer: "Nubra to Pangong via Shyok route",
      routeNote: "Subject to road status; backup is return Leh then Pangong next day.",
      hotelNote: "Pangong-side camp or hotel for sunset/sunrise access",
      activity: "Pangong Tso lake viewpoints",
      hotelCost: 7200,
      transportCost: 9400,
      activityCost: 700
    },
    {
      title: "Return to Leh via Chang La",
      stay: "Leh",
      transfer: "Pangong to Leh via Chang La",
      routeNote: "Long return drive; keep evening flexible.",
      hotelNote: "Final Leh night before departure",
      activity: "Chang La photo stops and final market time",
      hotelCost: 4200,
      transportCost: 8650,
      activityCost: 500
    },
    {
      title: "Departure from Leh",
      stay: "Departure",
      transfer: "Leh hotel to airport drop",
      routeNote: "Airport drop with buffer for security and weather.",
      hotelNote: "No overnight stay unless flight buffer is needed",
      activity: "Trip closure and document handover",
      hotelCost: 0,
      transportCost: 1800,
      activityCost: 0
    }
  ];

  if (selected.days <= 5) return standard.slice(0, 4).concat(standard[6]);
  if (selected.days === 6) return standard.slice(0, 6);
  return standard.slice(0, selected.days);
}

function packageStartDate() {
  const value = new Date();
  value.setDate(value.getDate() + 14);
  return formatDate(value);
}

function packageEndDate(days: number) {
  return addDateOffset(packageStartDate(), Math.max(days - 1, 0));
}

function addDateOffset(date: string, offset: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + offset);
  return formatDate(value);
}

function extractDestination(prompt: string) {
  const generateMatch = prompt.match(/generate\s+(.+?)\s+itinerary/i);
  const forMatch = prompt.match(/itinerary\s+(?:for|to|in)\s+(.+?)(?:\s+under|\s+below|\s+within|$)/i);
  const raw = generateMatch?.[1] ?? forMatch?.[1] ?? "Ladakh";
  return raw.replace(/\b(a|an|the)\b/gi, "").replace(/\s+/g, " ").trim() || "Ladakh";
}

function extractBudget(prompt: string) {
  const rupeeMatch = prompt.match(/₹\s*(\d+(?:\.\d+)?)\s*(k|lakh|lac)?/i);
  const underMatch = prompt.match(/(?:under|below|within)\s+(\d+(?:\.\d+)?)\s*(k|lakh|lac)?/i);
  const match = rupeeMatch ?? underMatch;
  if (!match) {
    return { amount: 80000, currency: "INR" };
  }

  const number = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  const multiplier = unit === "k" ? 1000 : unit === "lakh" || unit === "lac" ? 100000 : 1;
  return { amount: Math.round(number * multiplier), currency: "INR" };
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}
