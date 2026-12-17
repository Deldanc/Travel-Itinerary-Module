"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Customer, CustomerPayload } from "@/lib/customers";
import { formatPhoneInput, isCompletePhone } from "@/lib/phone";

type CustomerFormDialogProps = {
  open: boolean;
  customer: Customer | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: CustomerPayload) => Promise<void>;
};

const emptyForm = {
  full_name: "",
  email: "",
  phone: "",
  age: "",
  gender: "",
  address: "",
  nationality: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
  preferences: "",
  date_of_birth: "",
  passport_number: "",
  tags: ""
};

export function CustomerFormDialog({ open, customer, saving, onClose, onSubmit }: CustomerFormDialogProps) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(
      customer
        ? {
            full_name: customer.full_name,
            email: customer.email ?? "",
            phone: customer.phone ?? "",
            age: customer.age?.toString() ?? "",
            gender: customer.gender ?? "",
            address: customer.address ?? "",
            nationality: customer.nationality ?? "",
            emergency_contact_name: customer.emergency_contact_name ?? "",
            emergency_contact_phone: customer.emergency_contact_phone ?? "",
            preferences: typeof customer.preferences?.notes === "string" ? customer.preferences.notes : "",
            date_of_birth: customer.date_of_birth ?? "",
            passport_number: customer.passport_number ?? "",
            tags: customer.tags.join(", ")
          }
        : emptyForm,
    );
  }, [customer, open]);

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isCompletePhone(form.phone)) return;
    if (!isCompletePhone(form.emergency_contact_phone)) return;
    await onSubmit({
      full_name: form.full_name,
      email: form.email || null,
      phone: form.phone || null,
      age: form.age ? Number(form.age) : null,
      gender: form.gender || null,
      address: form.address || null,
      nationality: form.nationality || null,
      emergency_contact_name: form.emergency_contact_name || null,
      emergency_contact_phone: form.emergency_contact_phone || null,
      preferences: form.preferences ? { notes: form.preferences } : {},
      date_of_birth: form.date_of_birth || null,
      passport_number: form.passport_number || null,
      tags: form.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    });
  }

  return (
    <Dialog
      open={open}
      title={customer ? "Edit customer" : "Create customer"}
      description="Maintain traveler profile, identity details, and segmentation tags."
      onClose={onClose}
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="customer_full_name">Full name</Label>
            <Input id="customer_full_name" required value={form.full_name} onChange={(event) => updateField("full_name", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_email">Email</Label>
            <Input id="customer_email" type="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_phone">Phone</Label>
            <Input id="customer_phone" inputMode="tel" value={form.phone} onChange={(event) => updateField("phone", formatPhoneInput(event.target.value))} placeholder="+91 9876543210" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_age">Age</Label>
            <Input id="customer_age" type="number" min="0" max="120" value={form.age} onChange={(event) => updateField("age", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_gender">Gender</Label>
            <select id="customer_gender" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.gender} onChange={(event) => updateField("gender", event.target.value)}>
              <option value="">Not specified</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="non_binary">Non-binary</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_nationality">Nationality</Label>
            <Input id="customer_nationality" value={form.nationality} onChange={(event) => updateField("nationality", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_date_of_birth">Date of birth</Label>
            <Input id="customer_date_of_birth" type="date" value={form.date_of_birth} onChange={(event) => updateField("date_of_birth", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_passport_number">Passport number</Label>
            <Input id="customer_passport_number" value={form.passport_number} onChange={(event) => updateField("passport_number", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_emergency_name">Emergency contact name</Label>
            <Input id="customer_emergency_name" value={form.emergency_contact_name} onChange={(event) => updateField("emergency_contact_name", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_emergency_phone">Emergency contact phone</Label>
            <Input id="customer_emergency_phone" inputMode="tel" value={form.emergency_contact_phone} onChange={(event) => updateField("emergency_contact_phone", formatPhoneInput(event.target.value))} placeholder="+91 9876543210" />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="customer_address">Address</Label>
            <Textarea id="customer_address" value={form.address} onChange={(event) => updateField("address", event.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="customer_preferences">Preferences</Label>
            <Textarea id="customer_preferences" placeholder="Food, hotel, room, mobility, language, special-care preferences" value={form.preferences} onChange={(event) => updateField("preferences", event.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="customer_tags">Tags</Label>
            <Input id="customer_tags" placeholder="VIP, Honeymoon, Family" value={form.tags} onChange={(event) => updateField("tags", event.target.value)} />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : customer ? "Save changes" : "Create customer"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
