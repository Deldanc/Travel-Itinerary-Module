"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, BarChart3, Bot, Building2, CreditCard, DatabaseBackup, Headphones, ScrollText, ShieldCheck, UsersRound } from "lucide-react";

import type { AuthUser } from "@/lib/auth";

const adminCards = [
  { title: "Agencies", value: "24", detail: "Manage agency workspaces, owners, and account status.", icon: Building2 },
  { title: "Subscriptions", value: "18", detail: "Plans, renewals, failed payments, and contract changes.", icon: CreditCard },
  { title: "Users", value: "412", detail: "Platform users across agencies with role and access controls.", icon: UsersRound },
  { title: "Revenue", value: "₹42.8L", detail: "MRR, expansion, overdue subscription balances, and churn risk.", icon: BarChart3 },
  { title: "AI Usage", value: "86k", detail: "Lead parsing, itinerary generation, quotation drafts, and copilot usage.", icon: Bot },
  { title: "Logs", value: "1.8k", detail: "System activity, access events, provider errors, and security events.", icon: ScrollText },
  { title: "Backups", value: "Healthy", detail: "Workspace recovery points, retention status, and restore readiness.", icon: DatabaseBackup },
  { title: "Support Tickets", value: "9", detail: "Open agency issues, escalation status, and response ownership.", icon: Headphones }
];

export function AdminClient() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem("voyageos_user");
    if (raw) {
      try {
        setUser(JSON.parse(raw) as AuthUser);
      } catch {
        localStorage.removeItem("voyageos_user");
      }
    }
    setLoaded(true);
  }, []);

  if (!loaded) {
    return <main className="min-h-screen bg-[#eef3f8] p-6" />;
  }

  if (user?.role !== "super_admin") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#eef3f8] p-6">
        <section className="w-full max-w-xl rounded-3xl border border-white/70 bg-white p-8 text-center shadow-[0_30px_90px_rgba(15,23,42,0.10)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight">Unauthorized</h1>
          <p className="mt-3 text-slate-500">This panel is only available to Super Admin users.</p>
          <Link href="/" className="mt-6 inline-flex rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white">
            Back to workspace
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#eef3f8] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="rounded-3xl bg-slate-950 p-8 text-white">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm text-blue-200">
                <ShieldCheck className="h-4 w-4" />
                Hidden Super Admin Panel
              </p>
              <h1 className="mt-2 text-4xl font-semibold tracking-tight">Platform Control Center</h1>
              <p className="mt-3 max-w-2xl text-white/70">Manage agencies, subscriptions, users, revenue, AI usage, logs, backups, and support tickets across the platform.</p>
            </div>
            <Link href="/" className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-slate-950">
              Workspace
            </Link>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {adminCards.map(({ title, value, detail, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <Icon className="h-6 w-6 text-blue-600" />
                <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">Super Admin</span>
              </div>
              <div className="mt-5 text-2xl font-semibold">{value}</div>
              <h2 className="mt-1 font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">{detail}</p>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
