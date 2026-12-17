"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowLeft, BarChart3, Bot, BriefcaseBusiness, CreditCard, Database, Home, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Settings, UsersRound } from "lucide-react";

const shellHiddenRoutes = ["/", "/login", "/register"];

const mainNav = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, description: "Daily command center" },
  { label: "CRM", href: "/crm/leads", icon: UsersRound, description: "Leads and customers" },
  { label: "Trips", href: "/trips", icon: BriefcaseBusiness, description: "Itinerary, quote, booking" },
  { label: "AI Copilot", href: "/ai-workbench", icon: Bot, description: "Generate and summarize" },
  { label: "Operations", href: "/operations", icon: BriefcaseBusiness, description: "Confirmations and vouchers" },
  { label: "Accounting", href: "/payments", icon: CreditCard, description: "Invoices and payments" },
  { label: "Reports", href: "/reports", icon: BarChart3, description: "Analytics" },
  { label: "Data", href: "/data-management", icon: Database, description: "Master datasets" },
  { label: "Settings", href: "/settings", icon: Settings, description: "Workspace setup" }
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const hidden = shellHiddenRoutes.includes(pathname) || pathname.startsWith("/quotations/share/");

  if (hidden) {
    return <>{children}</>;
  }

  return (
    <div className={`min-h-screen bg-[#eef3f8] text-slate-950 lg:grid ${collapsed ? "lg:grid-cols-[88px_minmax(0,1fr)]" : "lg:grid-cols-[272px_minmax(0,1fr)]"}`}>
      {sidebarOpen ? (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}
      <aside className={`fixed inset-y-0 left-0 z-50 w-[272px] -translate-x-full border-r border-white/70 bg-white/95 px-4 py-5 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-transform lg:sticky lg:top-0 lg:block lg:h-screen lg:translate-x-0 lg:overflow-y-auto ${sidebarOpen ? "translate-x-0" : ""} ${collapsed ? "lg:w-[88px]" : "lg:w-[272px]"}`}>
        <Link href="/" className="flex items-center gap-3 rounded-2xl px-2 py-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-white">
            <Home className="h-5 w-5" />
          </span>
          <span className={collapsed ? "lg:hidden" : ""}>
            <span className="block font-semibold">VoyageOS</span>
            <span className="block text-xs text-slate-500">Ladakh travel CRM</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="mt-4 hidden h-9 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-600 hover:bg-slate-50 lg:flex"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          <span className={collapsed ? "lg:hidden" : ""}>{collapsed ? "Open" : "Collapse"}</span>
        </button>
        <nav className="mt-5 space-y-1">
          {mainNav.map(({ label, href, icon: Icon, description }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                prefetch
                title={collapsed ? label : undefined}
                onPointerEnter={() => router.prefetch(href)}
                onClick={() => setSidebarOpen(false)}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition active:scale-[0.99] ${collapsed ? "lg:justify-center" : ""} ${active ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-950 hover:text-white"}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
                  <span className="block font-medium">{label}</span>
                  <span className={`block truncate text-xs ${active ? "text-white/70" : "text-slate-400 group-hover:text-white/70"}`}>{description}</span>
                </span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <section className="min-w-0">
        <nav className="sticky top-0 z-40 border-b border-white/70 bg-[#eef3f8]/95 px-4 py-3 backdrop-blur md:px-6" aria-label="Page navigation">
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <Link
              href="/"
              aria-label="Home"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-950 hover:text-white active:scale-[0.98]"
            >
              <Home className="h-4 w-4" />
              Home
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-950 hover:text-white active:scale-[0.98] lg:hidden"
            >
              <Menu className="h-4 w-4" />
              Menu
            </button>
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-950 hover:text-white active:scale-[0.98]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-950 hover:text-white active:scale-[0.98]"
            >
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </Link>
          </div>
        </nav>
        {children}
      </section>
    </div>
  );
}
