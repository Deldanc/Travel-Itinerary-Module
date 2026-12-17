"use client";

import { FormEvent, useState } from "react";
import type { ReactNode } from "react";
import { Bot } from "lucide-react";
import { useRouter } from "next/navigation";

import { DestinationCombobox } from "@/components/destination-combobox";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { generateAIItinerary } from "@/lib/itineraries";

type AIItineraryDialogProps = {
  open: boolean;
  onClose: () => void;
};

function initialDates() {
  const start = new Date();
  start.setDate(start.getDate() + 14);
  const end = new Date(start);
  end.setDate(end.getDate() + 5);
  return {
    start_date: start.toISOString().slice(0, 10),
    end_date: end.toISOString().slice(0, 10)
  };
}

export function AIItineraryDialog({ open, onClose }: AIItineraryDialogProps) {
  const router = useRouter();
  const [dates] = useState(initialDates);
  const [form, setForm] = useState({
    destination: "Ladakh",
    budget_amount: "85000",
    budget_currency: "INR",
    start_date: dates.start_date,
    end_date: dates.end_date,
    days: "6",
    nights: "5",
    traveler_count: "2",
    travel_style: "balanced",
    accommodation_category: "3_star",
    meal_plan: "MAP",
    guide_required: "no",
    vehicle_type: "innova"
  });
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const result = await generateAIItinerary({
        destination: form.destination.trim(),
        budget_amount: form.budget_amount,
        budget_currency: form.budget_currency.toUpperCase(),
        start_date: form.start_date,
        end_date: form.end_date,
        days: Number(form.days),
        nights: Number(form.nights),
        traveler_count: Number(form.traveler_count),
        travel_style: form.travel_style,
        accommodation_category: form.accommodation_category as "3_star" | "4_star" | "5_star",
        meal_plan: form.meal_plan as "EP" | "CP" | "MAP" | "AP",
        guide_required: form.guide_required === "yes",
        vehicle_type: form.vehicle_type as "innova" | "crysta" | "xylo" | "ertiga" | "eeco_van" | "tempo_traveller" | "force_urbania"
      });
      router.push(`/itineraries/${result.itinerary.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate itinerary");
      setGenerating(false);
    }
  }

  return (
    <Dialog
      open={open}
      title="Generate itinerary with AI"
      description="Build a Ladakh-specific route with hotel category, meal plan, guide, vehicle, and live estimated costs."
      onClose={generating ? () => undefined : onClose}
    >
      <form className="grid gap-4" onSubmit={handleSubmit}>
        <Field label="Destination">
          <DestinationCombobox
            required
            placeholder="Ladakh, Leh, Nubra, Pangong"
            value={form.destination}
            onChange={(destination) => {
              setForm((current) => ({
                ...current,
                destination,
                budget_currency: "INR"
              }));
            }}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="No. of days">
            <Input
              required
              min="1"
              max="31"
              type="number"
              value={form.days}
              onChange={(event) => {
                const days = Number(event.target.value || 1);
                const start = new Date(form.start_date);
                const end = new Date(start);
                end.setDate(start.getDate() + Math.max(days - 1, 0));
                setForm((current) => ({
                  ...current,
                  days: event.target.value,
                  nights: String(Math.max(days - 1, 0)),
                  end_date: end.toISOString().slice(0, 10)
                }));
              }}
            />
          </Field>
          <Field label="No. of nights">
            <Input
              required
              min="0"
              max="30"
              type="number"
              value={form.nights}
              onChange={(event) => setForm((current) => ({ ...current, nights: event.target.value }))}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
          <Field label="Total budget">
            <Input
              required
              min="1"
              step="0.01"
              type="number"
              value={form.budget_amount}
              onChange={(event) => setForm((current) => ({ ...current, budget_amount: event.target.value }))}
            />
          </Field>
          <Field label="Currency">
            <Input
              required
              maxLength={3}
              minLength={3}
              value={form.budget_currency}
              onChange={(event) => setForm((current) => ({ ...current, budget_currency: event.target.value.toUpperCase() }))}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date">
            <Input
              required
              type="date"
              value={form.start_date}
              onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))}
            />
          </Field>
          <Field label="End date">
            <Input
              required
              min={form.start_date}
              type="date"
              value={form.end_date}
              onChange={(event) => {
                const start = new Date(form.start_date);
                const end = new Date(event.target.value);
                const days = Math.max(Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1, 1);
                setForm((current) => ({ ...current, end_date: event.target.value, days: String(days), nights: String(Math.max(days - 1, 0)) }));
              }}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Travelers">
            <Input
              required
              min="1"
              max="50"
              type="number"
              value={form.traveler_count}
              onChange={(event) => setForm((current) => ({ ...current, traveler_count: event.target.value }))}
            />
          </Field>
          <Field label="Travel style">
            <Select
              value={form.travel_style}
              onChange={(event) => setForm((current) => ({ ...current, travel_style: event.target.value }))}
            >
              <option value="budget">Budget</option>
              <option value="balanced">Balanced</option>
              <option value="luxury">Luxury</option>
              <option value="adventure">Adventure</option>
              <option value="family-friendly">Family-friendly</option>
              <option value="romantic">Romantic</option>
              <option value="culture and food">Culture and food</option>
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Accommodation category">
            <Select value={form.accommodation_category} onChange={(event) => setForm((current) => ({ ...current, accommodation_category: event.target.value }))}>
              <option value="3_star">3 star</option>
              <option value="4_star">4 star</option>
              <option value="5_star">5 star</option>
            </Select>
          </Field>
          <Field label="Meal plan">
            <Select value={form.meal_plan} onChange={(event) => setForm((current) => ({ ...current, meal_plan: event.target.value }))}>
              <option value="EP">EP - room only</option>
              <option value="CP">CP - breakfast</option>
              <option value="MAP">MAP - breakfast + dinner</option>
              <option value="AP">AP - all meals</option>
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Guide required">
            <Select value={form.guide_required} onChange={(event) => setForm((current) => ({ ...current, guide_required: event.target.value }))}>
              <option value="no">No</option>
              <option value="yes">Yes - add local Ladakh guide</option>
            </Select>
          </Field>
          <Field label="Vehicle type">
            <Select value={form.vehicle_type} onChange={(event) => setForm((current) => ({ ...current, vehicle_type: event.target.value }))}>
              <option value="innova">Innova</option>
              <option value="crysta">Crysta</option>
              <option value="xylo">Xylo</option>
              <option value="ertiga">Ertiga</option>
              <option value="eeco_van">Eeco Van</option>
              <option value="tempo_traveller">Tempo Traveller</option>
              <option value="force_urbania">Force Urbania</option>
            </Select>
          </Field>
        </div>

        {error ? <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={generating} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={generating}>
            <Bot className="h-4 w-4" />
            {generating ? "Generating..." : "Generate itinerary"}
          </Button>
        </div>
      </form>
    </Dialog>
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
