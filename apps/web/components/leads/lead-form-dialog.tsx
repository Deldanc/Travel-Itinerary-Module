"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { DestinationCombobox } from "@/components/destination-combobox";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Lead, LeadPayload, LeadSource } from "@/lib/leads";
import { formatPhoneInput, isCompletePhone } from "@/lib/phone";

type LeadFormDialogProps = {
  open: boolean;
  lead: Lead | null;
  saving: boolean;
  sources: LeadSource[];
  onClose: () => void;
  onSubmit: (payload: LeadPayload) => Promise<void>;
};

type LeadFormState = {
  full_name: string;
  email: string;
  phone: string;
  destination: string;
  travel_start_date: string;
  travel_end_date: string;
  days: string;
  budget_amount: string;
  budget_currency: string;
  traveler_count: number;
  adults: number;
  children: number;
  travel_style: string;
  comments: string;
  raw_message: string;
  source_id: string;
};

const emptyForm: LeadFormState = {
  full_name: "",
  email: "",
  phone: "",
  destination: "",
  travel_start_date: "",
  travel_end_date: "",
  days: "",
  budget_amount: "",
  budget_currency: "INR",
  traveler_count: 2,
  adults: 2,
  children: 0,
  travel_style: "",
  comments: "",
  raw_message: "",
  source_id: ""
};

export function LeadFormDialog({ open, lead, saving, sources, onClose, onSubmit }: LeadFormDialogProps) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(
      lead
        ? {
            full_name: lead.full_name,
            email: lead.email ?? "",
            phone: lead.phone ?? "",
            destination: lead.destination ?? "",
            travel_start_date: lead.travel_start_date ?? "",
            travel_end_date: lead.travel_end_date ?? "",
            days: lead.days?.toString() ?? "",
            budget_amount: lead.budget_amount ?? "",
            budget_currency: lead.budget_currency,
            traveler_count: lead.traveler_count,
            adults: lead.adults,
            children: lead.children,
            travel_style: lead.travel_style ?? "",
            comments: lead.comments ?? "",
            raw_message: lead.raw_message ?? "",
            source_id: lead.source_id ?? ""
          }
        : emptyForm,
    );
  }, [lead, open]);

  function updateField<K extends keyof typeof form>(field: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isCompletePhone(form.phone)) return;
    await onSubmit({
      ...form,
      email: form.email || null,
      phone: form.phone || null,
      destination: form.destination || null,
      travel_start_date: form.travel_start_date || null,
      travel_end_date: form.travel_end_date || null,
      days: form.days ? Number(form.days) : null,
      budget_amount: form.budget_amount || null,
      travel_style: form.travel_style || null,
      comments: form.comments || null,
      raw_message: form.raw_message || null,
      source_id: form.source_id || null,
      adults: Number(form.adults || 0),
      children: Number(form.children || 0),
      traveler_count: Number(form.adults || 0) + Number(form.children || 0) || Number(form.traveler_count || 1)
    });
  }

  return (
    <Dialog
      open={open}
      title={lead ? "Edit lead" : "Create lead"}
      description="Capture enquiry source, destination, trip duration, optional guest details, and sales notes."
      onClose={onClose}
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <section className="rounded-xl border border-border bg-muted/30 p-4">
          <h3 className="font-semibold">Query Source</h3>
          <p className="mt-1 text-sm text-muted-foreground">Where did this enquiry come from?</p>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="source_id">Source</Label>
              <select
                id="source_id"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={form.source_id}
                onChange={(event) => updateField("source_id", event.target.value)}
              >
                <option value="">Unassigned source</option>
                {sources.map((source) => (
                  <option key={source.id} value={source.id}>{source.name} · {source.channel}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="raw_message">Initial enquiry / query</Label>
              <Input id="raw_message" placeholder="Need Ladakh for 5 nights, 4 adults..." value={form.raw_message} onChange={(event) => updateField("raw_message", event.target.value)} />
            </div>
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="full_name">Guest name <span className="text-muted-foreground">(optional)</span></Label>
            <Input id="full_name" placeholder="Guest not provided yet" value={form.full_name} onChange={(event) => updateField("full_name", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" inputMode="tel" value={form.phone} onChange={(event) => updateField("phone", formatPhoneInput(event.target.value))} placeholder="+91 9876543210" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="destination">Destination</Label>
            <DestinationCombobox value={form.destination} onChange={(value) => updateField("destination", value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="travel_start_date">Start date</Label>
            <Input
              id="travel_start_date"
              type="date"
              value={form.travel_start_date}
              onChange={(event) => updateField("travel_start_date", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="travel_end_date">End date</Label>
            <Input
              id="travel_end_date"
              type="date"
              value={form.travel_end_date}
              onChange={(event) => updateField("travel_end_date", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="budget_amount">Budget</Label>
            <Input
              id="budget_amount"
              min="0"
              step="0.01"
              type="number"
              value={form.budget_amount}
              onChange={(event) => updateField("budget_amount", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="days">Days</Label>
            <Input
              id="days"
              min="1"
              max="31"
              type="number"
              value={form.days}
              onChange={(event) => updateField("days", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="adults">Adults</Label>
            <Input
              id="adults"
              min="0"
              type="number"
              value={form.adults}
              onChange={(event) => updateField("adults", Number(event.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="children">Children</Label>
            <Input
              id="children"
              min="0"
              type="number"
              value={form.children}
              onChange={(event) => updateField("children", Number(event.target.value))}
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="travel_style">Travel style</Label>
            <Input id="travel_style" value={form.travel_style} onChange={(event) => updateField("travel_style", event.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="comments">Sales comments</Label>
            <Input id="comments" placeholder="Guest preferences, hotel category, must-cover places, urgency..." value={form.comments} onChange={(event) => updateField("comments", event.target.value)} />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : lead ? "Save changes" : "Create lead"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
