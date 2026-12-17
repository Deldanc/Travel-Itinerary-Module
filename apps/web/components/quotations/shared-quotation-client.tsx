"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { downloadQuotationPdf, getSharedQuotation } from "@/lib/quotations";
import type { Quotation } from "@/lib/quotations";

type SharedQuotationClientProps = {
  token: string;
};

export function SharedQuotationClient({ token }: SharedQuotationClientProps) {
  const [quotation, setQuotation] = useState<Quotation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadQuotation() {
      setLoading(true);
      setError(null);
      try {
        setQuotation(await getSharedQuotation(token));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load quotation");
      } finally {
        setLoading(false);
      }
    }

    void loadQuotation();
  }, [token]);

  if (loading) {
    return <div className="min-h-screen bg-background p-6 text-sm text-muted-foreground">Loading quotation...</div>;
  }

  if (error || !quotation) {
    return <div className="min-h-screen bg-background p-6 text-sm text-red-600">{error ?? "Quotation not found"}</div>;
  }

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-5xl rounded-lg border border-border bg-card p-5 md:p-8">
        <div className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Quotation</p>
            <h1 className="text-2xl font-semibold tracking-tight">{quotation.quote_number}</h1>
            <Badge tone={quotation.status === "accepted" ? "green" : "blue"}>{quotation.status}</Badge>
          </div>
          <div className="text-left md:text-right">
            <p className="text-sm text-muted-foreground">Grand total</p>
            <p className="text-3xl font-semibold">
              {quotation.currency} {quotation.grand_total}
            </p>
            <button
              className="mt-3 inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium hover:bg-muted"
              type="button"
              onClick={() => {
                void downloadQuotationPdf(quotation.id, quotation.quote_number, false);
              }}
            >
              <Download className="h-4 w-4" />
              Download PDF
            </button>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-sm">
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
              {quotation.line_items.map((item) => (
                <tr key={item.id ?? `${item.position}-${item.description}`} className="border-t border-border">
                  <td className="px-3 py-2">{item.description}</td>
                  <td className="px-3 py-2">{item.category}</td>
                  <td className="px-3 py-2">
                    {quotation.currency} {item.unit_price}
                  </td>
                  <td className="px-3 py-2">
                    {item.markup_percent}% · {quotation.currency} {item.markup_amount}
                  </td>
                  <td className="px-3 py-2">
                    {item.tax_rate}% · {quotation.currency} {item.tax_amount}
                  </td>
                  <td className="px-3 py-2 text-right font-medium">
                    {quotation.currency} {item.line_total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ml-auto mt-6 max-w-sm space-y-2 text-sm">
          <TotalRow label="Subtotal" value={`${quotation.currency} ${quotation.subtotal}`} />
          <TotalRow label="Markup" value={`${quotation.currency} ${quotation.markup_total}`} />
          <TotalRow label="GST" value={`${quotation.currency} ${quotation.tax_total}`} />
          <TotalRow label="Discount" value={`${quotation.currency} ${quotation.discount_amount}`} />
          <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
            <span>Total</span>
            <span>
              {quotation.currency} {quotation.grand_total}
            </span>
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <TextBlock title="Inclusions" value={quotation.inclusions} />
          <TextBlock title="Exclusions" value={quotation.exclusions} />
          <TextBlock title="Terms" value={quotation.terms} />
        </div>
      </div>
    </main>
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

function TextBlock({ title, value }: { title: string; value: string | null }) {
  return (
    <section className="rounded-lg border border-border p-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{value || "Not specified"}</p>
    </section>
  );
}
