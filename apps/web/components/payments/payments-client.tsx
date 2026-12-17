"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CreditCard, RefreshCw, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createStripeCheckout, getPaymentsSummary, listInvoices, paymentMethods, recordInvoicePayment } from "@/lib/payments";
import type { Invoice, InvoiceStatus, PaymentMethod, PaymentsSummary } from "@/lib/payments";

const statusTone: Record<InvoiceStatus, "neutral" | "blue" | "green" | "amber" | "red"> = {
  draft: "neutral",
  issued: "blue",
  partially_paid: "amber",
  paid: "green",
  void: "neutral",
  overdue: "red"
};

export function PaymentsClient() {
  const [items, setItems] = useState<Invoice[]>([]);
  const [summary, setSummary] = useState<PaymentsSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [outstandingOnly, setOutstandingOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null);
  const [paymentForm, setPaymentForm] = useState({ amount: "", method: "bank_transfer" as PaymentMethod, reference: "" });

  const queryParams = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), page_size: "10" });
    if (status) {
      params.set("status", status);
    }
    if (search.trim()) {
      params.set("search", search.trim());
    }
    if (outstandingOnly) {
      params.set("outstanding_only", "true");
    }
    return params;
  }, [outstandingOnly, page, search, status]);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [invoiceResponse, nextSummary] = await Promise.all([listInvoices(queryParams), getPaymentsSummary()]);
      setItems(invoiceResponse.items);
      setTotal(invoiceResponse.total);
      setPages(invoiceResponse.pages);
      setSummary(nextSummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load payments");
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  function openPaymentDialog(invoice: Invoice) {
    setPaymentInvoice(invoice);
    setPaymentForm({ amount: invoice.balance_due, method: "bank_transfer", reference: "" });
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentInvoice) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await recordInvoicePayment(paymentInvoice.id, {
        amount: paymentForm.amount,
        currency: paymentInvoice.currency,
        method: paymentForm.method,
        reference: paymentForm.reference || null
      });
      setPaymentInvoice(null);
      await loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setSaving(false);
    }
  }

  async function handleStripe(invoice: Invoice) {
    setSaving(true);
    setError(null);
    try {
      const checkout = await createStripeCheckout(invoice.id);
      window.location.href = checkout.checkout_url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create Stripe checkout");
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Finance</p>
            <h1 className="text-2xl font-semibold tracking-tight">Payments</h1>
          </div>
          <Button variant="outline" onClick={loadPayments} disabled={loading}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </header>

      <main className="space-y-4 p-4 md:p-6">
        <section className="grid gap-4 md:grid-cols-4">
          <SummaryCard label="Invoices" value={String(summary?.invoice_count ?? 0)} />
          <SummaryCard label="Outstanding" value={summary ? summary.outstanding_balance : "0.00"} />
          <SummaryCard label="Invoiced" value={summary ? summary.total_invoiced : "0.00"} />
          <SummaryCard label="Collected" value={summary ? summary.total_collected : "0.00"} />
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_220px_180px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search invoice number"
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value);
                }}
              />
            </div>
            <Select
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value);
              }}
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="issued">Issued</option>
              <option value="partially_paid">Partially paid</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
              <option value="void">Void</option>
            </Select>
            <Button
              type="button"
              variant={outstandingOnly ? "default" : "outline"}
              onClick={() => {
                setPage(1);
                setOutstandingOnly((value) => !value);
              }}
            >
              Outstanding only
            </Button>
          </div>
        </section>

        {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}

        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead className="bg-muted/60 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Invoice</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Paid</th>
                  <th className="px-4 py-3 font-medium">Outstanding</th>
                  <th className="px-4 py-3 font-medium">Due</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td className="px-4 py-8 text-center text-muted-foreground" colSpan={7}>Loading invoices...</td></tr>
                ) : items.length === 0 ? (
                  <tr><td className="px-4 py-8 text-center text-muted-foreground" colSpan={7}>No invoices found.</td></tr>
                ) : (
                  items.map((invoice) => (
                    <tr key={invoice.id} className="border-t border-border">
                      <td className="px-4 py-3">
                        <div className="font-medium">{invoice.invoice_number}</div>
                        <div className="text-muted-foreground">{invoice.customer_id ? `Customer ${invoice.customer_id.slice(0, 8)}` : "No customer linked"}</div>
                      </td>
                      <td className="px-4 py-3"><Badge tone={statusTone[invoice.status]}>{invoice.status.replace("_", " ")}</Badge></td>
                      <td className="px-4 py-3">{invoice.currency} {invoice.total_amount}</td>
                      <td className="px-4 py-3">{invoice.currency} {invoice.amount_paid}</td>
                      <td className="px-4 py-3 font-medium">{invoice.currency} {invoice.balance_due}</td>
                      <td className="px-4 py-3">{invoice.due_at ? new Date(invoice.due_at).toLocaleDateString() : "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" disabled={Number(invoice.balance_due) <= 0} onClick={() => openPaymentDialog(invoice)}>
                            Record
                          </Button>
                          <Button variant="outline" size="sm" disabled={Number(invoice.balance_due) <= 0 || saving} onClick={() => void handleStripe(invoice)}>
                            <CreditCard className="h-4 w-4" />
                            Stripe
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
            <span>Showing {items.length} of {total} invoices</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
              <span>Page {page} of {pages || 1}</span>
              <Button variant="outline" size="sm" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          </div>
        </section>
      </main>

      <Dialog open={Boolean(paymentInvoice)} title="Record payment" description={paymentInvoice?.invoice_number} onClose={() => setPaymentInvoice(null)}>
        <form className="grid gap-4" onSubmit={submitPayment}>
          <Field label="Amount"><Input required min="0.01" step="0.01" type="number" value={paymentForm.amount} onChange={(event) => setPaymentForm((current) => ({ ...current, amount: event.target.value }))} /></Field>
          <Field label="Method">
            <Select value={paymentForm.method} onChange={(event) => setPaymentForm((current) => ({ ...current, method: event.target.value as PaymentMethod }))}>
              {paymentMethods.map((method) => <option key={method} value={method}>{method.replace("_", " ")}</option>)}
            </Select>
          </Field>
          <Field label="Reference"><Input value={paymentForm.reference} onChange={(event) => setPaymentForm((current) => ({ ...current, reference: event.target.value }))} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPaymentInvoice(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Record payment"}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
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
