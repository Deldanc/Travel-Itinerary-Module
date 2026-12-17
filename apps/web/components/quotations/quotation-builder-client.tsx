"use client";

import Link from "next/link";
import type { Route } from "next";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeft, Download, FileText, Link2, RefreshCw, Save } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getItinerary } from "@/lib/itineraries";
import type { Itinerary } from "@/lib/itineraries";
import { createInvoiceFromQuotation } from "@/lib/payments";
import {
  createQuotationShareLink,
  downloadQuotationPdf,
  previewQuotationFromItinerary,
  saveQuotationFromItinerary
} from "@/lib/quotations";
import type { Quotation, QuotationPreview, QuotationPricingInput } from "@/lib/quotations";

type QuotationBuilderClientProps = {
  itineraryId: string;
};

const defaultPricing: QuotationPricingInput = {
  currency: "USD",
  hotel_markup_percent: "15",
  transport_markup_percent: "12",
  activity_markup_percent: "10",
  default_markup_percent: "8",
  gst_percent: "5",
  discount_amount: "0",
  inclusions: "Accommodation and services mentioned in the itinerary.",
  exclusions: "Flights, visa fees, personal expenses, and anything not mentioned in inclusions.",
  terms: "Rates are subject to availability. Booking is confirmed after payment receipt."
};

export function QuotationBuilderClient({ itineraryId }: QuotationBuilderClientProps) {
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [pricing, setPricing] = useState<QuotationPricingInput>(defaultPricing);
  const [preview, setPreview] = useState<QuotationPreview | null>(null);
  const [quotation, setQuotation] = useState<Quotation | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [invoiceUrl, setInvoiceUrl] = useState<Route | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pricedItems = useMemo(() => itinerary?.days.flatMap((day) => day.items).filter((item) => Number(item.cost_amount || 0) > 0) ?? [], [itinerary]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextItinerary = await getItinerary(itineraryId);
      setItinerary(nextItinerary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load itinerary");
    } finally {
      setLoading(false);
    }
  }, [itineraryId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      setError(null);
      try {
        setPreview(await previewQuotationFromItinerary(itineraryId, pricing));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to calculate quotation");
      }
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [itineraryId, pricing]);

  function updatePricing(field: keyof QuotationPricingInput, value: string) {
    setPricing((current) => ({ ...current, [field]: value }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const saved = await saveQuotationFromItinerary(itineraryId, pricing);
      setQuotation(saved);
      setPreview(saved);
      setShareUrl(null);
      setInvoiceUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save quotation");
    } finally {
      setSaving(false);
    }
  }

  async function handleShare() {
    if (!quotation) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const link = await createQuotationShareLink(quotation.id);
      setShareUrl(`${window.location.origin}/quotations/share/${link.share_token}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create share link");
    } finally {
      setSaving(false);
    }
  }

  async function handleInvoice() {
    if (!quotation) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const invoice = await createInvoiceFromQuotation(quotation.id);
      setInvoiceUrl(`/payments?invoice=${invoice.id}` as Route);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate invoice");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" href={`/itineraries/${itineraryId}`}>
              <ArrowLeft className="h-4 w-4" />
              Itinerary builder
            </Link>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">Quotation Builder</h1>
            <p className="text-sm text-muted-foreground">{itinerary ? `${itinerary.title} · ${itinerary.destination}` : "Live itinerary pricing"}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4" />
              Save quotation
            </Button>
            <Button variant="outline" onClick={handleShare} disabled={!quotation || saving}>
              <Link2 className="h-4 w-4" />
              Share
            </Button>
            <Button variant="outline" onClick={handleInvoice} disabled={!quotation || saving}>
              <FileText className="h-4 w-4" />
              Generate invoice
            </Button>
            {quotation ? (
              <button
                className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  setError(null);
                  try {
                    await downloadQuotationPdf(quotation.id, quotation.quote_number);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Failed to download PDF");
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                <Download className="h-4 w-4" />
                PDF
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="grid gap-4 p-4 xl:grid-cols-[360px_1fr] xl:p-6">
        <aside className="space-y-4 rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Pricing Controls</h2>
          <div className="grid gap-3">
            <Field label="Currency"><Input value={pricing.currency} onChange={(event) => updatePricing("currency", event.target.value.toUpperCase())} /></Field>
            <Field label="Hotel margin % on net"><Input min="0" step="0.001" type="number" value={pricing.hotel_markup_percent} onChange={(event) => updatePricing("hotel_markup_percent", event.target.value)} /></Field>
            <Field label="Transport margin % on net"><Input min="0" step="0.001" type="number" value={pricing.transport_markup_percent} onChange={(event) => updatePricing("transport_markup_percent", event.target.value)} /></Field>
            <Field label="Activity markup %"><Input min="0" step="0.001" type="number" value={pricing.activity_markup_percent} onChange={(event) => updatePricing("activity_markup_percent", event.target.value)} /></Field>
            <Field label="Default markup %"><Input min="0" step="0.001" type="number" value={pricing.default_markup_percent} onChange={(event) => updatePricing("default_markup_percent", event.target.value)} /></Field>
            <Field label="GST %"><Input min="0" step="0.001" type="number" value={pricing.gst_percent} onChange={(event) => updatePricing("gst_percent", event.target.value)} /></Field>
            <Field label="Discount"><Input min="0" step="0.01" type="number" value={pricing.discount_amount} onChange={(event) => updatePricing("discount_amount", event.target.value)} /></Field>
            <Field label="Inclusions"><Textarea value={pricing.inclusions ?? ""} onChange={(event) => updatePricing("inclusions", event.target.value)} /></Field>
            <Field label="Exclusions"><Textarea value={pricing.exclusions ?? ""} onChange={(event) => updatePricing("exclusions", event.target.value)} /></Field>
            <Field label="Terms"><Textarea value={pricing.terms ?? ""} onChange={(event) => updatePricing("terms", event.target.value)} /></Field>
          </div>
        </aside>

        <section className="space-y-4">
          {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}
          {shareUrl ? <div className="rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">Share link: <span className="text-foreground">{shareUrl}</span></div> : null}
          {invoiceUrl ? <div className="rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">Invoice generated: <Link className="text-foreground underline" href={invoiceUrl}>Open payments</Link></div> : null}

          <div className="rounded-lg border border-border bg-card p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <h2 className="text-xl font-semibold">Live Quotation Preview</h2>
                <p className="text-sm text-muted-foreground">{preview?.quote_number ?? quotation?.quote_number ?? "Preview"} · {pricedItems.length} priced itinerary items</p>
              </div>
              <div className="rounded-md bg-muted/50 p-4 text-right">
                <div className="text-sm text-muted-foreground">Grand total</div>
                <div className="text-2xl font-semibold">{preview?.currency ?? pricing.currency} {preview?.grand_total ?? "0.00"}</div>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-sm">
                <thead className="bg-muted/60 text-left text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Description</th>
                    <th className="px-3 py-2 font-medium">Category</th>
                    <th className="px-3 py-2 font-medium">Base</th>
                    <th className="px-3 py-2 font-medium">Markup</th>
                    <th className="px-3 py-2 font-medium">GST</th>
                    <th className="px-3 py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {preview?.line_items.length ? (
                    preview.line_items.map((item) => (
                      <tr key={`${item.position}-${item.description}`} className="border-t border-border">
                        <td className="px-3 py-2">{item.description}</td>
                        <td className="px-3 py-2"><Badge tone={item.category === "hotel" ? "blue" : item.category === "transport" ? "amber" : "green"}>{item.category}</Badge></td>
                        <td className="px-3 py-2">{preview.currency} {item.unit_price}</td>
                        <td className="px-3 py-2">{item.markup_percent}% · {preview.currency} {item.markup_amount}</td>
                        <td className="px-3 py-2">{item.tax_rate}% · {preview.currency} {item.tax_amount}</td>
                        <td className="px-3 py-2 text-right font-medium">{preview.currency} {item.line_total}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="px-3 py-8 text-center text-muted-foreground" colSpan={6}>
                        Add costs to itinerary items to generate quotation lines.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="ml-auto mt-6 max-w-sm space-y-2 text-sm">
              <TotalRow label="Subtotal" value={`${preview?.currency ?? pricing.currency} ${preview?.subtotal ?? "0.00"}`} />
              <TotalRow label="Markup" value={`${preview?.currency ?? pricing.currency} ${preview?.markup_total ?? "0.00"}`} />
              <TotalRow label="GST" value={`${preview?.currency ?? pricing.currency} ${preview?.tax_total ?? "0.00"}`} />
              <TotalRow label="Discount" value={`${preview?.currency ?? pricing.currency} ${preview?.discount_amount ?? "0.00"}`} />
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                <span>Total</span>
                <span>{preview?.currency ?? pricing.currency} {preview?.grand_total ?? "0.00"}</span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}
