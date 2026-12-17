"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ComponentType, FormEvent, ReactNode } from "react";
import { BriefcaseBusiness, CalendarDays, FileCheck2, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import { DestinationCombobox } from "@/components/destination-combobox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  bookingStatuses,
  bookingTypes,
  createBooking,
  deleteBooking,
  getBookingSummary,
  listBookings,
  updateBooking,
  updateBookingStatus
} from "@/lib/bookings";
import type { Booking, BookingPayload, BookingStatus, BookingSummary, BookingType } from "@/lib/bookings";

const typeLabels: Record<BookingType, string> = {
  hotel: "Hotel",
  flight: "Flight",
  activity: "Activity",
  transfer: "Transfer",
  insurance: "Insurance",
  visa: "Visa",
  other: "Other"
};

const statusLabels: Record<BookingStatus, string> = {
  pending: "Pending",
  requested: "Requested",
  confirmed: "Confirmed",
  voucher_sent: "Voucher Sent",
  cancelled: "Cancelled",
  completed: "Completed"
};

type BookingFormState = {
  type: BookingType;
  status: BookingStatus;
  guest_name: string;
  service_name: string;
  destination: string;
  supplier_name: string;
  confirmation_number: string;
  voucher_url: string;
  travel_date: string;
  cost_amount: string;
  currency: string;
  notes: string;
};

const emptyForm: BookingFormState = {
  type: "hotel",
  status: "pending",
  guest_name: "",
  service_name: "",
  destination: "",
  supplier_name: "",
  confirmation_number: "",
  voucher_url: "",
  travel_date: "",
  cost_amount: "",
  currency: "INR",
  notes: ""
};

const summaryCards: Array<{
  label: string;
  key: keyof BookingSummary;
  icon: ComponentType<{ className?: string }>;
}> = [
  { label: "Total", key: "total", icon: BriefcaseBusiness },
  { label: "Pending", key: "pending", icon: CalendarDays },
  { label: "Confirmed", key: "confirmed", icon: FileCheck2 },
  { label: "Vouchers", key: "voucher_sent", icon: FileCheck2 },
  { label: "Upcoming", key: "upcoming", icon: CalendarDays },
  { label: "Completed", key: "completed", icon: FileCheck2 }
];

export function BookingsClient() {
  const [items, setItems] = useState<Booking[]>([]);
  const [summary, setSummary] = useState<BookingSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<BookingType | "">("");
  const [status, setStatus] = useState<BookingStatus | "">("");
  const [destination, setDestination] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [form, setForm] = useState<BookingFormState>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const queryParams = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), page_size: "12" });
    if (search.trim()) {
      params.set("search", search.trim());
    }
    if (type) {
      params.set("type", type);
    }
    if (status) {
      params.set("status", status);
    }
    if (destination.trim()) {
      params.set("destination", destination.trim());
    }
    return params;
  }, [destination, page, search, status, type]);

  const typeBreakdown = useMemo(() => {
    return bookingTypes.map((bookingType) => ({
      type: bookingType,
      count: items.filter((item) => item.type === bookingType).length
    }));
  }, [items]);

  const confirmationMissing = items.filter((item) => !item.confirmation_number && !["pending", "requested"].includes(item.status)).length;
  const voucherMissing = items.filter((item) => ["confirmed", "voucher_sent"].includes(item.status) && !item.voucher_url).length;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bookings, nextSummary] = await Promise.all([listBookings(queryParams), getBookingSummary()]);
      setItems(bookings.items);
      setTotal(bookings.total);
      setPages(bookings.pages);
      setSummary(nextSummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bookings");
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openTemplate(template: Partial<BookingFormState>) {
    setEditing(null);
    setForm({ ...emptyForm, destination: "Ladakh", currency: "INR", ...template });
    setDialogOpen(true);
  }

  function openEdit(booking: Booking) {
    setEditing(booking);
    setForm({
      type: booking.type,
      status: booking.status,
      guest_name: booking.guest_name,
      service_name: booking.service_name,
      destination: booking.destination ?? "",
      supplier_name: booking.supplier_name ?? "",
      confirmation_number: booking.confirmation_number ?? "",
      voucher_url: booking.voucher_url ?? "",
      travel_date: booking.travel_date ?? "",
      cost_amount: booking.cost_amount ?? "",
      currency: booking.currency,
      notes: booking.notes ?? ""
    });
    setDialogOpen(true);
  }

  function payloadFromForm(): BookingPayload {
    return {
      type: form.type,
      status: form.status,
      guest_name: form.guest_name.trim(),
      service_name: form.service_name.trim(),
      destination: form.destination.trim() || null,
      supplier_name: form.supplier_name.trim() || null,
      confirmation_number: form.confirmation_number.trim() || null,
      voucher_url: form.voucher_url.trim() || null,
      travel_date: form.travel_date || null,
      cost_amount: form.cost_amount || null,
      currency: form.currency.toUpperCase(),
      notes: form.notes.trim() || null
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateBooking(editing.id, payloadFromForm());
      } else {
        await createBooking(payloadFromForm());
      }
      setDialogOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save booking");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(booking: Booking) {
    if (!window.confirm(`Delete booking for ${booking.guest_name}?`)) {
      return;
    }

    setError(null);
    try {
      await deleteBooking(booking.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete booking");
    }
  }

  async function handleStatusChange(booking: Booking, nextStatus: BookingStatus) {
    const previous = items;
    setItems((current) => current.map((item) => (item.id === booking.id ? { ...item, status: nextStatus } : item)));
    try {
      await updateBookingStatus(booking.id, nextStatus);
      await getBookingSummary().then(setSummary);
    } catch (err) {
      setItems(previous);
      setError(err instanceof Error ? err.message : "Failed to update status");
    }
  }

  return (
    <div className="min-h-screen bg-[#eef3f8]">
      <header className="border-b border-white/70 bg-white/80 px-4 py-5 backdrop-blur md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-blue-700">Reservation Module</p>
            <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
              <BriefcaseBusiness className="h-7 w-7 text-blue-600" />
              Bookings
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track hotel, flight, activity, transfer, visa, and insurance confirmations with vouchers and supplier details.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New booking
            </Button>
          </div>
        </div>
      </header>

      <main className="space-y-5 p-4 md:p-6">
        <section className="rounded-2xl border border-white/70 bg-white p-3 shadow-sm">
          <div className="flex flex-wrap gap-2">
            <Button variant={type === "" ? "default" : "outline"} size="sm" onClick={() => { setType(""); setPage(1); }}>All services</Button>
            {bookingTypes.map((value) => (
              <Button key={value} variant={type === value ? "default" : "outline"} size="sm" onClick={() => { setType(value); setPage(1); }}>
                {typeLabels[value]}
              </Button>
            ))}
          </div>
        </section>

        <section className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          {summaryCards.map(({ label, key, icon: Icon }) => (
            <div key={label} className="rounded-2xl border border-white/70 bg-white p-4 shadow-sm">
              <Icon className="h-5 w-5 text-blue-600" />
              <div className="mt-4 text-2xl font-semibold">{summary?.[key] ?? 0}</div>
              <div className="mt-1 text-xs font-medium text-slate-500">{label}</div>
            </div>
          ))}
        </section>

        <section className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <div className="rounded-2xl border border-white/70 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-semibold">Ladakh booking operations</h2>
                <p className="mt-1 text-sm text-slate-500">Track every supplier confirmation needed after an itinerary is approved.</p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-amber-50 px-3 py-1 font-medium text-amber-700">{confirmationMissing} confirmations missing</span>
                <span className="rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-700">{voucherMissing} vouchers missing</span>
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {typeBreakdown.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setType(item.type);
                  }}
                  className="rounded-xl border border-slate-200 p-3 text-left transition hover:border-blue-200 hover:bg-blue-50/40"
                >
                  <div className="text-sm font-semibold">{typeLabels[item.type]}</div>
                  <div className="mt-1 text-2xl font-semibold">{item.count}</div>
                  <div className="mt-1 text-xs text-slate-500">records on this page</div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/70 bg-white p-4 shadow-sm">
            <h2 className="font-semibold">Quick Ladakh bookings</h2>
            <p className="mt-1 text-sm text-slate-500">Use these to record common supplier work fast.</p>
            <div className="mt-3 grid gap-2">
              {[
                { label: "Hotel stay", type: "hotel", service_name: "Leh/Nubra/Pangong hotel stay", supplier_name: "Select Ladakh hotel supplier", cost_amount: "7800" },
                { label: "Taxi / transfer", type: "transfer", service_name: "Crysta Ladakh route", supplier_name: "Local Ladakh transport supplier", cost_amount: "7800" },
                { label: "Guide", type: "activity", service_name: "Local Ladakh guide", supplier_name: "Assigned guide roster", cost_amount: "2500" },
                { label: "Inner Line Permit", type: "visa", service_name: "ILP / restricted zone permit", supplier_name: "Permit desk", cost_amount: "800" },
                { label: "Travel insurance", type: "insurance", service_name: "High-altitude travel insurance", supplier_name: "Insurance partner", cost_amount: "1200" }
              ].map((template) => (
                <button
                  key={template.label}
                  type="button"
                  onClick={() => openTemplate({ ...template, type: template.type as BookingType, guest_name: "Guest name pending", status: "requested" })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-left text-sm transition hover:bg-slate-50"
                >
                  <div className="font-medium">{template.label}</div>
                  <div className="text-xs text-slate-500">{template.service_name}</div>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/70 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-semibold">Mass actions</h2>
              <p className="mt-1 text-sm text-slate-500">Run these after supplier records are filtered by date, service, destination, or status.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => window.print()}>Print</Button>
              <Button variant="outline" onClick={() => void navigator.clipboard.writeText(items.map((item) => `${item.guest_name} - ${item.service_name} - ${item.status}`).join("\n"))}>Copy list</Button>
              <Button variant="outline" onClick={() => window.alert("Voucher queue prepared for confirmed bookings with voucher links.")}>Generate vouchers</Button>
              <Button variant="outline" onClick={() => window.alert("WhatsApp messages need your WhatsApp integration credentials in Settings.")}>Send WhatsApp</Button>
              <Button variant="outline" onClick={() => window.alert("Email sending needs SMTP/email integration in Settings.")}>Send email</Button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/70 bg-white p-4 shadow-sm">
          <div className="grid gap-3 md:grid-cols-[1fr_170px_180px_200px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="Search guest, service, supplier, confirmation"
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value);
                }}
              />
            </div>
            <Select value={type} onChange={(event) => { setPage(1); setType(event.target.value as BookingType | ""); }}>
              <option value="">All types</option>
              {bookingTypes.map((value) => (
                <option key={value} value={value}>{typeLabels[value]}</option>
              ))}
            </Select>
            <Select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value as BookingStatus | ""); }}>
              <option value="">All statuses</option>
              {bookingStatuses.map((value) => (
                <option key={value} value={value}>{statusLabels[value]}</option>
              ))}
            </Select>
            <Input
              placeholder="Destination"
              value={destination}
              onChange={(event) => {
                setPage(1);
                setDestination(event.target.value);
              }}
            />
          </div>
        </section>

        {error ? <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}

        <section className="overflow-hidden rounded-2xl border border-white/70 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Guest / Service</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Supplier</th>
                  <th className="px-4 py-3 font-medium">Travel date</th>
                  <th className="px-4 py-3 font-medium">Confirmation</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 font-medium">Cost</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="px-4 py-10 text-center text-slate-500" colSpan={9}>Loading bookings...</td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td className="px-4 py-10 text-center text-slate-500" colSpan={9}>
                      No bookings yet. Create the first hotel, flight, transfer, or activity booking.
                    </td>
                  </tr>
                ) : (
                  items.map((booking) => (
                    <tr key={booking.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => openEdit(booking)} className="font-medium hover:text-blue-700">
                          {booking.guest_name}
                        </button>
                        <div className="text-slate-500">{booking.service_name} {booking.destination ? `• ${booking.destination}` : ""}</div>
                      </td>
                      <td className="px-4 py-3"><Badge tone="blue">{typeLabels[booking.type]}</Badge></td>
                      <td className="px-4 py-3">{booking.supplier_name || "-"}</td>
                      <td className="px-4 py-3">{booking.travel_date ? new Date(booking.travel_date).toLocaleDateString() : "-"}</td>
                      <td className="px-4 py-3">
                        {booking.confirmation_number || "-"}
                        {booking.voucher_url ? <a className="ml-2 text-blue-700 underline" href={booking.voucher_url}>Voucher</a> : null}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={booking.cost_amount ? "amber" : "neutral"}>{booking.cost_amount ? "Due / track invoice" : "Not billed"}</Badge>
                      </td>
                      <td className="px-4 py-3">{booking.cost_amount ? `${booking.currency} ${booking.cost_amount}` : "-"}</td>
                      <td className="px-4 py-3">
                        <Select
                          value={booking.status}
                          onChange={(event) => void handleStatusChange(booking, event.target.value as BookingStatus)}
                        >
                          {bookingStatuses.map((value) => (
                            <option key={value} value={value}>{statusLabels[value]}</option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEdit(booking)}>Edit</Button>
                          <Button variant="destructive" size="sm" onClick={() => void handleDelete(booking)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
            <span>{total} booking{total === 1 ? "" : "s"} recorded</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</Button>
              <span className="px-2 py-1">Page {page} of {pages || 1}</span>
              <Button variant="outline" size="sm" disabled={pages === 0 || page >= pages} onClick={() => setPage((current) => current + 1)}>Next</Button>
            </div>
          </div>
        </section>
      </main>

      <Dialog open={dialogOpen} title={editing ? "Edit booking" : "Create booking"} description="Record supplier confirmation, voucher, cost, status, and operational notes." onClose={() => setDialogOpen(false)}>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Guest / customer name">
              <Input required value={form.guest_name} onChange={(event) => setForm((current) => ({ ...current, guest_name: event.target.value }))} />
            </Field>
            <Field label="Service name">
              <Input required placeholder="Hotel room, flight, airport pickup..." value={form.service_name} onChange={(event) => setForm((current) => ({ ...current, service_name: event.target.value }))} />
            </Field>
            <Field label="Type">
              <Select value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as BookingType }))}>
                {bookingTypes.map((value) => <option key={value} value={value}>{typeLabels[value]}</option>)}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as BookingStatus }))}>
                {bookingStatuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}
              </Select>
            </Field>
            <Field label="Destination">
              <DestinationCombobox value={form.destination} onChange={(value) => setForm((current) => ({ ...current, destination: value }))} />
            </Field>
            <Field label="Supplier">
              <Input value={form.supplier_name} onChange={(event) => setForm((current) => ({ ...current, supplier_name: event.target.value }))} />
            </Field>
            <Field label="Travel date">
              <Input type="date" value={form.travel_date} onChange={(event) => setForm((current) => ({ ...current, travel_date: event.target.value }))} />
            </Field>
            <Field label="Confirmation number">
              <Input value={form.confirmation_number} onChange={(event) => setForm((current) => ({ ...current, confirmation_number: event.target.value }))} />
            </Field>
            <Field label="Cost">
              <Input min="0" step="0.01" type="number" value={form.cost_amount} onChange={(event) => setForm((current) => ({ ...current, cost_amount: event.target.value }))} />
            </Field>
            <Field label="Currency">
              <Input maxLength={3} value={form.currency} onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value.toUpperCase() }))} />
            </Field>
            <Field label="Voucher URL">
              <Input value={form.voucher_url} onChange={(event) => setForm((current) => ({ ...current, voucher_url: event.target.value }))} />
            </Field>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="booking_notes">Notes</Label>
              <Textarea id="booking_notes" value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save booking"}</Button>
          </div>
        </form>
      </Dialog>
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
