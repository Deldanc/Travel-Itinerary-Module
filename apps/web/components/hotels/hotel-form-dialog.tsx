"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { DestinationCombobox } from "@/components/destination-combobox";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Hotel, HotelPayload } from "@/lib/hotels";

type HotelFormDialogProps = {
  open: boolean;
  hotel: Hotel | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: HotelPayload) => Promise<void>;
};

const emptyForm = {
  name: "",
  destination: "",
  address: "",
  star_rating: "",
  description: "",
  amenities: "",
  is_active: true
};

export function HotelFormDialog({ open, hotel, saving, onClose, onSubmit }: HotelFormDialogProps) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(
      hotel
        ? {
            name: hotel.name,
            destination: hotel.destination,
            address: hotel.address ?? "",
            star_rating: hotel.star_rating ?? "",
            description: hotel.description ?? "",
            amenities: hotel.amenities.join(", "),
            is_active: hotel.is_active
          }
        : emptyForm,
    );
  }, [hotel, open]);

  function updateField<K extends keyof typeof form>(field: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit({
      name: form.name,
      destination: form.destination,
      address: form.address || null,
      star_rating: form.star_rating || null,
      description: form.description || null,
      amenities: form.amenities
        .split(",")
        .map((amenity) => amenity.trim())
        .filter(Boolean),
      is_active: form.is_active
    });
  }

  return (
    <Dialog open={open} title={hotel ? "Edit hotel" : "Create hotel"} description="Manage hotel profile and destination inventory." onClose={onClose}>
      <form className="space-y-5" onSubmit={handleSubmit}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="hotel_name">Name</Label>
            <Input id="hotel_name" required value={form.name} onChange={(event) => updateField("name", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hotel_destination">Destination</Label>
            <DestinationCombobox required value={form.destination} onChange={(value) => updateField("destination", value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hotel_star_rating">Star rating</Label>
            <Input id="hotel_star_rating" max="5" min="0" step="0.5" type="number" value={form.star_rating} onChange={(event) => updateField("star_rating", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hotel_active">Status</Label>
            <Select id="hotel_active" value={String(form.is_active)} onChange={(event) => updateField("is_active", event.target.value === "true")}>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="hotel_address">Address</Label>
            <Input id="hotel_address" value={form.address} onChange={(event) => updateField("address", event.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="hotel_amenities">Amenities</Label>
            <Input id="hotel_amenities" placeholder="Pool, Spa, Wi-Fi" value={form.amenities} onChange={(event) => updateField("amenities", event.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="hotel_description">Description</Label>
            <Textarea id="hotel_description" value={form.description} onChange={(event) => updateField("description", event.target.value)} />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : hotel ? "Save changes" : "Create hotel"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
