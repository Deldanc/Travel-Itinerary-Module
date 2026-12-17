"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Bus,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileCheck2,
  Hotel,
  Map,
  Mountain,
  Route,
  ShieldAlert,
  UserRound,
  Waves
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RoleGate } from "@/components/role-gate";
import { Select } from "@/components/ui/select";

type AddonStatus = "not_started" | "checking" | "submitted" | "confirmed" | "blocked";

type Addon = {
  id: string;
  title: string;
  subtitle: string;
  owner: string;
  icon: typeof FileCheck2;
  tone: "blue" | "green" | "amber" | "red";
  route: string;
  whyItMatters: string;
  requiredInfo: string[];
  actions: { label: string; href: string }[];
};

const addons: Addon[] = [
  {
    id: "permits",
    title: "Permit system",
    subtitle: "ILP / protected-area tracker",
    owner: "Operations",
    icon: FileCheck2,
    tone: "blue",
    route: "Nubra, Pangong, Tso Moriri, Hanle, Dah-Hanu/Batalik where applicable",
    whyItMatters: "Restricted/border-area routes must be checked before finalizing the trip. Do not assume every route is open for every nationality.",
    requiredInfo: ["Guest names as per ID/passport", "Nationality", "ID/passport number", "Travel dates", "Restricted-area route", "Hotel/camp stay area"],
    actions: [
      { label: "Open itinerary", href: "/itineraries" },
      { label: "Attach documents", href: "/customers" }
    ]
  },
  {
    id: "season",
    title: "Season planner",
    subtitle: "Jun-Sep open passes",
    owner: "Planning",
    icon: CalendarDays,
    tone: "blue",
    route: "Khardung La, Chang La, Shyok, Manali-Leh, Srinagar-Leh",
    whyItMatters: "Ladakh routing changes by month, snowfall, acclimatization rules, and road advisories.",
    requiredInfo: ["Trip month", "Arrival mode", "Departure mode", "Client age group", "Buffer day availability", "Backup route"],
    actions: [
      { label: "Plan itinerary", href: "/itineraries" },
      { label: "Check bookings", href: "/bookings" }
    ]
  },
  {
    id: "ams",
    title: "AMS risk flag",
    subtitle: "Altitude over itinerary",
    owner: "Sales + Ops",
    icon: ShieldAlert,
    tone: "red",
    route: "Leh acclimatization, Khardung La, Chang La, Pangong, Hanle",
    whyItMatters: "High passes and lake/camp nights should not be pushed before the guest is acclimatized.",
    requiredInfo: ["Arrival altitude/time", "First 48-hour plan", "Medical notes if shared", "Senior citizens/children", "Emergency contact", "Oxygen support availability"],
    actions: [
      { label: "Review itinerary", href: "/itineraries" },
      { label: "Open customer file", href: "/customers" }
    ]
  },
  {
    id: "roads",
    title: "Road status",
    subtitle: "BRO / local advisory desk",
    owner: "Operations",
    icon: Route,
    tone: "amber",
    route: "Khardung La, Chang La, Shyok, Wari La, Zojila",
    whyItMatters: "Final movement should be confirmed near travel date; mountain roads can change quickly.",
    requiredInfo: ["Route/date", "Vehicle type", "Driver assigned", "Weather note", "Backup stay", "Client notification sent"],
    actions: [
      { label: "Assign driver", href: "/bookings" },
      { label: "Open operations", href: "/operations" }
    ]
  },
  {
    id: "activities",
    title: "Activity booking",
    subtitle: "Rafting, camping, trek",
    owner: "Sales",
    icon: Waves,
    tone: "green",
    route: "Nimmu rafting, Nubra camel ride, monastery visits, Sham Valley, trek add-ons",
    whyItMatters: "Activities need timing, age checks, supplier confirmation, and cancellation terms.",
    requiredInfo: ["Activity date/time", "Guest count", "Age restrictions", "Supplier", "Inclusions", "Cancellation policy"],
    actions: [
      { label: "Create booking", href: "/bookings" },
      { label: "Build quote", href: "/quotations" }
    ]
  },
  {
    id: "guides",
    title: "Guide management",
    subtitle: "Local guide roster",
    owner: "Operations",
    icon: UserRound,
    tone: "green",
    route: "Leh heritage, monasteries, Sham Valley, Nubra, Pangong",
    whyItMatters: "Guides should be assigned by language, route knowledge, availability, and contactability.",
    requiredInfo: ["Guide name", "Phone", "Language", "Route", "Reporting time", "Fee/day"],
    actions: [
      { label: "Open bookings", href: "/bookings" },
      { label: "Open suppliers", href: "/suppliers" }
    ]
  },
  {
    id: "camps",
    title: "Camp inventory",
    subtitle: "Tents, capacity, dates",
    owner: "Supplier Desk",
    icon: Hotel,
    tone: "green",
    route: "Nubra, Pangong, Tso Moriri, Sham Valley",
    whyItMatters: "Camp stays are capacity-sensitive; meal plan, heating, power backup, and washroom type matter.",
    requiredInfo: ["Camp name", "Stay area", "Tent count", "Meal plan", "Heating/power", "Voucher deadline"],
    actions: [
      { label: "Source hotels", href: "/hotels" },
      { label: "Open suppliers", href: "/suppliers" }
    ]
  },
  {
    id: "whatsapp",
    title: "WhatsApp notify",
    subtitle: "Booking confirmations",
    owner: "Sales + Ops",
    icon: Bell,
    tone: "green",
    route: "Customer confirmations, driver reporting, hotel voucher, payment reminders",
    whyItMatters: "Ladakh trips need timely reminders for permits, acclimatization, pickup time, and road changes.",
    requiredInfo: ["Customer phone", "Trip ID", "Pickup time", "Hotel/camp", "Driver contact", "Payment status"],
    actions: [
      { label: "Customer portal", href: "/trip/demo" },
      { label: "Open bookings", href: "/bookings" }
    ]
  }
];

const guideRoster = [
  { name: "Tsering Angchuk", language: "English, Hindi, Ladakhi", route: "Leh monasteries + Sham Valley", phone: "+91 98XXXXXX21", fee: "INR 2500/day", status: "Available" },
  { name: "Stanzin Dolma", language: "English, Hindi", route: "Leh heritage + customer assistance", phone: "+91 94XXXXXX78", fee: "INR 2800/day", status: "On request" },
  { name: "Rigzin Namgyal", language: "Hindi, Ladakhi", route: "Nubra + Pangong road trip", phone: "+91 99XXXXXX44", fee: "INR 3200/day", status: "Confirm 48h prior" }
];

const campInventory = [
  { camp: "Pangong Sarai Camp", area: "Spangmik / Pangong", capacity: "18 tents", meal: "MAP/AP", status: "Confirm for July departures" },
  { camp: "Pangong Delight Camp", area: "Lukung / Pangong", capacity: "24 tents", meal: "MAP/AP", status: "Budget groups" },
  { camp: "Stone Hedge Ladakh", area: "Hunder / Nubra", capacity: "Premium rooms/tents", meal: "MAP/AP", status: "Good for luxury Nubra halt" },
  { camp: "Local Sham Valley homestays", area: "Ulley / Alchi belt", capacity: "Small groups only", meal: "CP/MAP", status: "Check family availability" }
];

const movementRows = [
  { route: "Leh arrival", check: "Airport pickup + acclimatization", owner: "Driver desk", status: "Confirm pickup board", icon: Bus },
  { route: "Leh to Nubra", check: "Khardung La road + Nubra stay", owner: "Operations", status: "Road check 24h prior", icon: Mountain },
  { route: "Nubra to Pangong", check: "Shyok route condition + lake camp", owner: "Supplier desk", status: "Backup via Leh if blocked", icon: Route },
  { route: "Final Leh night", check: "Hotel voucher + airport drop", owner: "Hotels", status: "Voucher before departure", icon: Hotel }
];

const statusLabels: Record<AddonStatus, string> = {
  not_started: "Not started",
  checking: "Checking",
  submitted: "Submitted",
  confirmed: "Confirmed",
  blocked: "Blocked"
};

export default function OperationsPage() {
  return (
    <RoleGate allow={["super_admin", "agency_admin", "operations"]}>
      <OperationsContent />
    </RoleGate>
  );
}

function OperationsContent() {
  const [statuses, setStatuses] = useState<Record<string, AddonStatus>>(() => Object.fromEntries(addons.map((addon) => [addon.id, "checking" as AddonStatus])));
  const [selectedAddon, setSelectedAddon] = useState(addons[0]);
  const [messageCopied, setMessageCopied] = useState(false);
  const completed = useMemo(() => Object.values(statuses).filter((status) => status === "confirmed").length, [statuses]);

  async function copyWhatsAppTemplate() {
    const text = [
      "Hello, your Ladakh trip operations update:",
      "- Please keep photo ID/passport copies ready for route permits if applicable.",
      "- First 48 hours in Leh are planned for acclimatization.",
      "- Hotel/camp vouchers and driver details will be shared after supplier confirmation.",
      "- Road movement may be adjusted if BRO/local advisories change."
    ].join("\n");
    await navigator.clipboard.writeText(text);
    setMessageCopied(true);
    setTimeout(() => setMessageCopied(false), 2500);
  }

  return (
    <main className="min-h-screen bg-[#eef3f8] p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="overflow-hidden rounded-3xl bg-slate-950 p-6 text-white md:p-8">
          <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-center">
            <div>
              <Badge tone="blue">Ladakh operations</Badge>
              <h1 className="mt-4 flex items-center gap-2 text-3xl font-semibold tracking-tight md:text-4xl">
                <CalendarDays className="h-8 w-8" />
                Route, permit, guide, camp, and guest readiness board.
              </h1>
              <p className="mt-3 max-w-3xl text-white/70">
                Use this board after itinerary approval and before vouchers are issued. It keeps the Ladakh-specific operational checks visible: permits, road status, altitude risk, guides, camps, activities, and customer notifications.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-slate-950" href="/itineraries">
                  Plan itinerary
                </Link>
                <Link className="rounded-xl border border-white/20 px-4 py-2 text-sm font-medium text-white" href="/bookings">
                  Confirm bookings
                </Link>
                <Link className="rounded-xl border border-white/20 px-4 py-2 text-sm font-medium text-white" href="/hotels">
                  Source hotels/camps
                </Link>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-5">
              <p className="text-sm text-white/60">Operational readiness</p>
              <div className="mt-2 text-5xl font-semibold">{completed}/{addons.length}</div>
              <p className="mt-2 text-sm text-white/70">add-ons confirmed for the active trip workflow.</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-emerald-400" style={{ width: `${(completed / addons.length) * 100}%` }} />
              </div>
            </div>
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {addons.map((addon) => {
            const Icon = addon.icon;
            return (
              <button
                key={addon.id}
                type="button"
                onClick={() => setSelectedAddon(addon)}
                className={`rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                  selectedAddon.id === addon.id ? "border-blue-400 bg-white" : "border-white/70 bg-white"
                }`}
              >
                <Icon className="h-6 w-6 text-blue-600" />
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{addon.title}</h2>
                    <p className="text-sm text-slate-500">{addon.subtitle}</p>
                  </div>
                  <Badge tone={addon.tone}>{statusLabels[statuses[addon.id] ?? "checking"]}</Badge>
                </div>
              </button>
            );
          })}
        </section>

        <section className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-sm text-blue-700">{selectedAddon.owner}</p>
                <h2 className="mt-1 text-2xl font-semibold">{selectedAddon.title}</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{selectedAddon.whyItMatters}</p>
              </div>
              <Select
                value={statuses[selectedAddon.id]}
                onChange={(event) => setStatuses((current) => ({ ...current, [selectedAddon.id]: event.target.value as AddonStatus }))}
              >
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 font-semibold">
                <Map className="h-5 w-5 text-blue-600" />
                Applies to
              </div>
              <p className="mt-2 text-sm text-slate-600">{selectedAddon.route}</p>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="font-semibold">Required information</h3>
                <div className="mt-3 grid gap-2">
                  {selectedAddon.requiredInfo.map((item) => (
                    <div key={item} className="flex items-start gap-2 rounded-xl border border-slate-100 bg-white p-3 text-sm">
                      <ClipboardCheck className="mt-0.5 h-4 w-4 text-emerald-600" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-semibold">Next action</h3>
                <div className="mt-3 grid gap-2">
                  {selectedAddon.actions.map((action) => (
                    <Link key={action.label} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium transition hover:bg-slate-950 hover:text-white" href={action.href as "/"}>
                      {action.label}
                    </Link>
                  ))}
                  <Button variant="outline" onClick={() => setStatuses((current) => ({ ...current, [selectedAddon.id]: "confirmed" }))}>
                    <CheckCircle2 className="h-4 w-4" />
                    Mark confirmed
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <aside className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Customer notification</h2>
            <p className="mt-2 text-sm text-slate-500">Copy a clean operations update for WhatsApp or email. This keeps customer communication tied to the actual trip workflow.</p>
            <Button className="mt-4 w-full" onClick={() => void copyWhatsAppTemplate()}>
              <Copy className="h-4 w-4" />
              {messageCopied ? "Copied" : "Copy update message"}
            </Button>
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                Important
              </div>
              <p className="mt-2">Road and permit rules can change. Treat this as your agency checklist, then verify current advisories before final departure.</p>
            </div>
          </aside>
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <Panel title="Movement checks" description="The sequence your team should clear before the guest starts moving.">
            {movementRows.map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.route} className="grid gap-3 rounded-2xl border border-slate-100 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                  <Icon className="h-5 w-5 text-blue-600" />
                  <div>
                    <h3 className="font-semibold">{row.route}</h3>
                    <p className="text-sm text-slate-500">{row.check}</p>
                  </div>
                  <Badge tone="amber">{row.status}</Badge>
                </div>
              );
            })}
          </Panel>

          <Panel title="Guide roster" description="Use route knowledge and language fit before assigning a guide.">
            {guideRoster.map((guide) => (
              <div key={guide.name} className="rounded-2xl border border-slate-100 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{guide.name}</h3>
                    <p className="text-sm text-slate-500">{guide.language}</p>
                  </div>
                  <Badge tone="green">{guide.status}</Badge>
                </div>
                <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                  <span>{guide.route}</span>
                  <span>{guide.phone}</span>
                  <span>{guide.fee}</span>
                </div>
              </div>
            ))}
          </Panel>
        </section>

        <Panel title="Camp and hotel capacity" description="Camp stays should be confirmed separately from day-wise itinerary text.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Camp / hotel</th>
                  <th className="px-4 py-3 font-medium">Area</th>
                  <th className="px-4 py-3 font-medium">Capacity</th>
                  <th className="px-4 py-3 font-medium">Meal plan</th>
                  <th className="px-4 py-3 font-medium">Operational note</th>
                </tr>
              </thead>
              <tbody>
                {campInventory.map((camp) => (
                  <tr key={camp.camp} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium">{camp.camp}</td>
                    <td className="px-4 py-3">{camp.area}</td>
                    <td className="px-4 py-3">{camp.capacity}</td>
                    <td className="px-4 py-3">{camp.meal}</td>
                    <td className="px-4 py-3">{camp.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <section className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-[1fr_260px] md:items-end">
            <div>
              <h2 className="font-semibold">Quick supplier note</h2>
              <p className="mt-1 text-sm text-slate-500">Use this when calling a hotel, guide, camp, or transport supplier.</p>
              <Input className="mt-3" placeholder="Example: 2 rooms MAP, Pangong Sarai, 14 Jul, voucher needed by 12 Jul" />
            </div>
            <Link className="rounded-xl bg-slate-950 px-4 py-3 text-center text-sm font-medium text-white" href="/suppliers">
              Open supplier ledger
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function Panel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-3xl border border-white/70 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-5">
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      <div className="grid gap-3 p-5">{children}</div>
    </section>
  );
}
