import Link from "next/link";
import type { Route } from "next";
import { BarChart3, CreditCard, Plane, TrendingUp, UsersRound } from "lucide-react";
import type { ComponentType } from "react";
import { RoleGate } from "@/components/role-gate";

const bars = [
  ["Leh", 88],
  ["Nubra", 74],
  ["Pangong", 62],
  ["Hanle", 56],
  ["Tso Moriri", 41]
];

const funnel = [
  ["Leads", 120],
  ["Qualified", 82],
  ["Quoted", 54],
  ["Won", 31]
];

const statCards: Array<{
  label: string;
  value: string;
  note: string;
  icon: ComponentType<{ className?: string }>;
  href: Route;
}> = [
  { label: "Revenue", value: "₹28.4L", note: "+18.2%", icon: CreditCard, href: "/payments" },
  { label: "Bookings", value: "47", note: "Trips this week", icon: Plane, href: "/bookings" as Route },
  { label: "Conversion", value: "31.4%", note: "+4.1%", icon: TrendingUp, href: "/crm/leads" },
  { label: "Customers", value: "1,284", note: "Active travelers", icon: UsersRound, href: "/customers" }
];

export default function ReportsPage() {
  return (
    <RoleGate allow={["super_admin", "agency_admin", "finance"]}>
    <main className="min-h-screen bg-[#eef3f8] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="rounded-3xl bg-white p-8 shadow-sm">
          <p className="text-sm text-blue-700">MIS & Analytics</p>
          <h1 className="mt-2 flex items-center gap-2 text-4xl font-semibold tracking-tight">
            <BarChart3 className="h-8 w-8 text-blue-600" />
            Reports
          </h1>
          <p className="mt-3 max-w-2xl text-slate-500">
            Management view for revenue, destination popularity, lead sources, conversion, employee performance, supplier performance, and customer satisfaction.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-4">
          {statCards.map(({ label, value, note, icon: Icon, href }) => (
            <Link key={label} href={href} className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm transition hover:-translate-y-0.5">
              <Icon className="h-6 w-6 text-blue-600" />
              <div className="mt-4 text-3xl font-semibold">{value}</div>
              <div className="mt-1 text-sm font-medium">{label}</div>
              <p className="mt-2 text-sm text-slate-500">{note}</p>
            </Link>
          ))}
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Top Destinations</h2>
            <div className="mt-5 space-y-4">
              {bars.map(([label, value]) => (
                <div key={label as string}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{label as string}</span>
                    <span className="text-slate-500">{value as number}%</span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100">
                    <div className="h-3 rounded-full bg-blue-600" style={{ width: `${value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Conversion Funnel</h2>
            <div className="mt-5 grid grid-cols-4 items-end gap-3">
              {funnel.map(([label, value]) => (
                <div key={label as string} className="text-center">
                  <div className="mx-auto flex w-full max-w-24 items-end rounded-t-xl bg-blue-100" style={{ height: `${Number(value) * 1.4}px` }}>
                    <div className="w-full rounded-t-xl bg-blue-600" style={{ height: "72%" }} />
                  </div>
                  <div className="mt-2 text-lg font-semibold">{value as number}</div>
                  <div className="text-xs text-slate-500">{label as string}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {["Employee performance", "Supplier performance", "Customer satisfaction"].map((title) => (
            <div key={title} className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm">
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-slate-500">Use source modules to drill down into records, owners, suppliers, feedback, and profit impact.</p>
            </div>
          ))}
        </section>
      </div>
    </main>
    </RoleGate>
  );
}
