"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Download, FileText, RefreshCw, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadQuotationPdf, listQuotations } from "@/lib/quotations";
import type { Quotation } from "@/lib/quotations";

export function QuotationsClient() {
  const [items, setItems] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setItems(await listQuotations());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load quotations");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) {
      return items;
    }
    return items.filter((quotation) =>
      [quotation.quote_number, quotation.status, quotation.currency, quotation.grand_total]
        .join(" ")
        .toLowerCase()
        .includes(value)
    );
  }, [items, search]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Sales</p>
            <h1 className="text-2xl font-semibold tracking-tight">Quotations</h1>
          </div>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </header>

      <main className="space-y-4 p-4 md:p-6">
        <section className="rounded-lg border border-border bg-card p-4">
          <div className="relative max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search quote number, status, currency, total" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
        </section>

        {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}

        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr_180px] gap-4 border-b border-border bg-muted/60 px-4 py-3 text-sm font-medium text-muted-foreground">
            <div>Quotation</div>
            <div>Status</div>
            <div>Grand total</div>
            <div>Created</div>
            <div className="text-right">Actions</div>
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading quotations...</div>
          ) : filtered.length ? (
            filtered.map((quotation) => (
              <div key={quotation.id} className="grid grid-cols-[1.2fr_1fr_1fr_1fr_180px] gap-4 border-b border-border px-4 py-3 text-sm last:border-b-0">
                <div className="font-medium">{quotation.quote_number}</div>
                <div><Badge tone={quotation.status === "accepted" ? "green" : "blue"}>{quotation.status}</Badge></div>
                <div>{quotation.currency} {quotation.grand_total}</div>
                <div>{new Date(quotation.created_at).toLocaleDateString()}</div>
                <div className="flex justify-end gap-2">
                  <Link className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 hover:bg-muted" href={`/quotations/itinerary/${quotation.itinerary_id}`}>
                    <FileText className="h-4 w-4" />
                    Open
                  </Link>
                  <button
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 hover:bg-muted"
                    type="button"
                    onClick={() => void downloadQuotationPdf(quotation.id, quotation.quote_number)}
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-sm text-muted-foreground">No quotations found. Create one from an itinerary.</div>
          )}
        </section>
      </main>
    </div>
  );
}
