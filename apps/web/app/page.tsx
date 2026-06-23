import {
  BarChart3,
  Bot,
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  Plane,
  Search,
  Settings,
  Sparkles,
  UsersRound
} from "lucide-react";
import type { ComponentType } from "react";

import { MetricCard } from "@/components/metric-card";
import { PipelineColumn } from "@/components/pipeline-column";

const nav: Array<[string, ComponentType<{ className?: string }>]> = [
  ["Dashboard", LayoutDashboard],
  ["CRM", UsersRound],
  ["Itineraries", Plane],
  ["Operations", CalendarDays],
  ["Accounting", CreditCard],
  ["Reports", BarChart3],
  ["Settings", Settings]
];

const pipeline = [
  {
    title: "New",
    leads: [
      { name: "Aarav Mehta", destination: "Bali honeymoon", value: "$4,800" },
      { name: "Nisha Kapoor", destination: "Dubai family trip", value: "$6,200" }
    ]
  },
  {
    title: "Follow Up",
    leads: [{ name: "Sophia Rao", destination: "Swiss Alps", value: "$12,400" }]
  },
  {
    title: "Quotation Sent",
    leads: [{ name: "Khan Group", destination: "Thailand MICE", value: "$18,900" }]
  },
  {
    title: "Won",
    leads: [{ name: "Iyer Family", destination: "Singapore", value: "$7,100" }]
  }
];

export default function Home() {
  return (
    <main className="min-h-screen bg-background">
      <div className="grid min-h-screen lg:grid-cols-[260px_1fr]">
        <aside className="hidden border-r border-border bg-card/70 px-4 py-5 lg:block">
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Plane className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">VoyageOS</div>
              <div className="text-xs text-muted-foreground">Travel operating system</div>
            </div>
          </div>
          <nav className="mt-8 space-y-1">
            {nav.map(([label, Icon]) => (
              <a
                key={label as string}
                href="#"
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <Icon className="h-4 w-4" />
                {label as string}
              </a>
            ))}
          </nav>
        </aside>

        <section className="min-w-0">
          <header className="sticky top-0 z-10 border-b border-border bg-background/90 px-4 py-3 backdrop-blur md:px-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold tracking-tight">Command Center</h1>
                <p className="text-sm text-muted-foreground">Lead to operations in one workspace.</p>
              </div>
              <div className="hidden min-w-80 items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground md:flex">
                <Search className="h-4 w-4" />
                Search leads, bookings, suppliers
              </div>
              <button className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
                <Sparkles className="h-4 w-4" />
                Ask AI
              </button>
            </div>
          </header>

          <div className="space-y-6 p-4 md:p-6">
            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <MetricCard label="Monthly revenue" value="$284.6k" delta="+18.2% from last month" />
              <MetricCard label="Lead conversion" value="31.4%" delta="+4.1% from last month" />
              <MetricCard label="Open dues" value="$42.8k" delta="12 invoices pending" />
              <MetricCard label="Trips this week" value="47" delta="9 departures today" />
            </section>

            <section className="grid gap-4 xl:grid-cols-[1.5fr_0.9fr]">
              <div className="rounded-lg border border-border bg-card p-4">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold">CRM Pipeline</h2>
                    <p className="text-sm text-muted-foreground">High-intent opportunities by stage.</p>
                  </div>
                  <button className="rounded-md border border-border px-3 py-2 text-sm">New lead</button>
                </div>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {pipeline.map((column) => (
                    <PipelineColumn key={column.title} {...column} />
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <section className="rounded-lg border border-border bg-card p-4">
                  <div className="mb-4 flex items-center gap-2">
                    <Bot className="h-5 w-5 text-primary" />
                    <h2 className="font-semibold">AI Workbench</h2>
                  </div>
                  <div className="space-y-3 text-sm">
                    {[
                      "Generate Bali itinerary for Aarav",
                      "Optimize Swiss supplier margin",
                      "Parse 3 passport uploads",
                      "Rewrite quotation terms"
                    ].map((item) => (
                      <div key={item} className="rounded-md border border-border p-3 text-muted-foreground">
                        {item}
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-lg border border-border bg-card p-4">
                  <h2 className="font-semibold">Operations Today</h2>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between rounded-md bg-muted/50 p-3">
                      <span>Arrivals</span>
                      <strong>14</strong>
                    </div>
                    <div className="flex justify-between rounded-md bg-muted/50 p-3">
                      <span>Hotel check-ins</span>
                      <strong>22</strong>
                    </div>
                    <div className="flex justify-between rounded-md bg-muted/50 p-3">
                      <span>Driver assignments</span>
                      <strong>31</strong>
                    </div>
                  </div>
                </section>
              </div>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
