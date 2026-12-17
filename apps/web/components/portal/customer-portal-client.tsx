"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { CreditCard, Download, FileText, MessageCircle, RefreshCw, Send } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getCustomerPortal, portalAssetUrl, sendPortalMessage } from "@/lib/portal";
import type { CustomerPortal, PortalItineraryDay } from "@/lib/portal";

type CustomerPortalClientProps = {
  bookingId: string;
};

const itemTone: Record<string, "neutral" | "blue" | "green" | "amber" | "red"> = {
  hotel: "blue",
  activity: "green",
  transfer: "amber",
  flight: "amber",
  meal: "green",
  note: "neutral"
};

export function CustomerPortalClient({ bookingId }: CustomerPortalClientProps) {
  const [portal, setPortal] = useState<CustomerPortal | null>(null);
  const [activeDayId, setActiveDayId] = useState<string | null>(null);
  const [senderName, setSenderName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextPortal = await getCustomerPortal(bookingId);
      setPortal(nextPortal);
      setActiveDayId((current) => current ?? nextPortal.itinerary.days[0]?.id ?? null);
      setSenderName((current) => current || nextPortal.customer?.full_name || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load trip");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  const activeDay = useMemo<PortalItineraryDay | null>(() => {
    return portal?.itinerary.days.find((day) => day.id === activeDayId) ?? portal?.itinerary.days[0] ?? null;
  }, [activeDayId, portal]);

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim()) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      await sendPortalMessage(bookingId, message.trim(), senderName.trim() || portal?.customer?.full_name);
      setMessage("");
      await loadPortal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  }

  if (loading && !portal) {
    return <div className="min-h-screen bg-background p-6 text-sm text-muted-foreground">Loading trip...</div>;
  }

  if (error && !portal) {
    return <div className="min-h-screen bg-background p-6 text-sm text-red-600">{error}</div>;
  }

  if (!portal) {
    return <div className="min-h-screen bg-background p-6 text-sm text-muted-foreground">Trip not found.</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card px-4 py-5 md:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Booking {portal.booking_id.slice(0, 8)}</p>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{portal.itinerary.title}</h1>
            <p className="text-sm text-muted-foreground">
              {portal.itinerary.destination} · {portal.itinerary.traveler_count} travelers
              {portal.itinerary.start_date ? ` · ${new Date(portal.itinerary.start_date).toLocaleDateString()}` : ""}
              {portal.itinerary.end_date ? ` - ${new Date(portal.itinerary.end_date).toLocaleDateString()}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium hover:bg-muted" href={portalAssetUrl(portal.itinerary.vouchers_download_url)}>
              <Download className="h-4 w-4" />
              Download vouchers
            </a>
            <Button variant="outline" onClick={loadPortal} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-4 p-4 lg:grid-cols-[1fr_380px] md:p-6">
        <section className="space-y-4">
          {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}

          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-semibold">Interactive Itinerary</h2>
                <p className="text-sm text-muted-foreground">Tap a day to inspect services and download individual vouchers.</p>
              </div>
              <Badge tone="blue">{portal.itinerary.status}</Badge>
            </div>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {portal.itinerary.days.map((day) => (
                <button
                  type="button"
                  key={day.id}
                  className={`min-w-28 rounded-md border px-3 py-2 text-left text-sm ${activeDay?.id === day.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted"}`}
                  onClick={() => setActiveDayId(day.id)}
                >
                  <div className="font-medium">Day {day.day_number}</div>
                  <div className="text-xs opacity-80">{day.date ? new Date(day.date).toLocaleDateString() : day.title || "Flexible"}</div>
                </button>
              ))}
            </div>
          </div>

          {activeDay ? (
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-col gap-1 border-b border-border pb-4">
                <h2 className="text-xl font-semibold">Day {activeDay.day_number}{activeDay.title ? ` · ${activeDay.title}` : ""}</h2>
                <p className="text-sm text-muted-foreground">{activeDay.date ? new Date(activeDay.date).toDateString() : "Date to be confirmed"}</p>
              </div>
              <div className="mt-4 space-y-3">
                {activeDay.items.length ? activeDay.items.map((item) => (
                  <article key={item.id} className="rounded-lg border border-border p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={itemTone[item.type] ?? "neutral"}>{item.type}</Badge>
                          <span className="text-sm text-muted-foreground">{timeRange(item.starts_at, item.ends_at)}</span>
                        </div>
                        <h3 className="mt-2 font-semibold">{item.title}</h3>
                        {item.description ? <p className="mt-1 text-sm text-muted-foreground">{item.description}</p> : null}
                      </div>
                      <a className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted" href={portalAssetUrl(item.voucher_url)}>
                        <Download className="h-4 w-4" />
                        Voucher
                      </a>
                    </div>
                  </article>
                )) : <p className="py-8 text-center text-sm text-muted-foreground">No services added for this day yet.</p>}
              </div>
            </div>
          ) : null}

          <Documents documents={portal.documents} />
        </section>

        <aside className="space-y-4">
          <PaymentStatus portal={portal} />
          <Chat
            portal={portal}
            senderName={senderName}
            message={message}
            sending={sending}
            onSenderNameChange={setSenderName}
            onMessageChange={setMessage}
            onSubmit={submitMessage}
          />
        </aside>
      </main>
    </div>
  );
}

function PaymentStatus({ portal }: { portal: CustomerPortal }) {
  const payment = portal.payment_status;
  const tone = payment.status === "paid" ? "green" : payment.status === "partially_paid" ? "amber" : "blue";
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Payment Status</h2>
          <p className="text-sm text-muted-foreground">{payment.invoices.length} invoice{payment.invoices.length === 1 ? "" : "s"}</p>
        </div>
        <Badge tone={tone}>{payment.status.replace("_", " ")}</Badge>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
        <Metric label="Total" value={`${payment.currency} ${payment.total_amount}`} />
        <Metric label="Paid" value={`${payment.currency} ${payment.amount_paid}`} />
        <Metric label="Due" value={`${payment.currency} ${payment.balance_due}`} />
      </div>
      <div className="mt-4 space-y-2">
        {payment.invoices.map((invoice) => (
          <div key={invoice.id} className="rounded-md border border-border p-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-medium">{invoice.invoice_number}</div>
                <div className="text-muted-foreground">Balance {invoice.currency} {invoice.balance_due}</div>
              </div>
              {invoice.stripe_checkout_url && Number(invoice.balance_due) > 0 ? (
                <a className="inline-flex h-8 items-center gap-2 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted" href={invoice.stripe_checkout_url}>
                  <CreditCard className="h-4 w-4" />
                  Pay
                </a>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Documents({ documents }: { documents: CustomerPortal["documents"] }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="font-semibold">Documents</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {documents.length ? documents.map((document) => (
          <a key={document.id} className="flex items-start gap-3 rounded-lg border border-border p-3 hover:bg-muted/50" href={portalAssetUrl(document.download_url)}>
            <FileText className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <span>
              <span className="block text-sm font-medium">{document.file_name}</span>
              <span className="block text-xs text-muted-foreground">{document.document_type}{document.expires_at ? ` · expires ${new Date(document.expires_at).toLocaleDateString()}` : ""}</span>
            </span>
          </a>
        )) : <p className="text-sm text-muted-foreground">No documents shared yet.</p>}
      </div>
    </section>
  );
}

function Chat({
  portal,
  senderName,
  message,
  sending,
  onSenderNameChange,
  onMessageChange,
  onSubmit
}: {
  portal: CustomerPortal;
  senderName: string;
  message: string;
  sending: boolean;
  onSenderNameChange: (value: string) => void;
  onMessageChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <MessageCircle className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-semibold">Chat With Agent</h2>
      </div>
      <div className="mt-4 max-h-80 space-y-3 overflow-y-auto pr-1">
        {portal.messages.length ? portal.messages.map((item) => (
          <div key={item.id} className={`rounded-lg p-3 text-sm ${item.sender_type === "customer" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
            <div className="flex justify-between gap-3 text-xs opacity-80">
              <span>{item.sender_name}</span>
              <span>{new Date(item.created_at).toLocaleString()}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap">{item.body}</p>
          </div>
        )) : <p className="text-sm text-muted-foreground">No messages yet.</p>}
      </div>
      <form className="mt-4 space-y-3" onSubmit={onSubmit}>
        <Input placeholder="Your name" value={senderName} onChange={(event) => onSenderNameChange(event.target.value)} />
        <Textarea required placeholder="Write a message to your travel agent" value={message} onChange={(event) => onMessageChange(event.target.value)} />
        <Button className="w-full" type="submit" disabled={sending}>
          <Send className="h-4 w-4" />
          {sending ? "Sending..." : "Send message"}
        </Button>
      </form>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted/50 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 font-semibold">{value}</div>
    </div>
  );
}

function timeRange(startsAt: string | null, endsAt: string | null) {
  if (!startsAt) {
    return "Flexible";
  }
  return endsAt ? `${startsAt.slice(0, 5)} - ${endsAt.slice(0, 5)}` : startsAt.slice(0, 5);
}
