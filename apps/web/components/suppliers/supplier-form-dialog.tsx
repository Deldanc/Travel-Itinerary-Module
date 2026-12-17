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
import { formatPhoneInput, isCompletePhone } from "@/lib/phone";
import { supplierTypes } from "@/lib/suppliers";
import type { Supplier, SupplierPayload, SupplierType } from "@/lib/suppliers";

type SupplierFormDialogProps = {
  open: boolean;
  supplier: Supplier | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: SupplierPayload) => Promise<void>;
};

const emptyForm = {
  type: "hotel" as SupplierType,
  name: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  destination: "",
  payment_terms: "",
  tax_id: "",
  is_active: true
};

const typeLabels: Record<SupplierType, string> = {
  hotel: "Hotel",
  activity: "Activity",
  transport: "Transport",
  guide: "Guide",
  restaurant: "Restaurant",
  other: "Other"
};

export function SupplierFormDialog({ open, supplier, saving, onClose, onSubmit }: SupplierFormDialogProps) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(
      supplier
        ? {
            type: supplier.type,
            name: supplier.name,
            email: supplier.email ?? "",
            phone: supplier.phone ?? "",
            website: supplier.website ?? "",
            address: supplier.address ?? "",
            destination: supplier.destination ?? "",
            payment_terms: supplier.payment_terms ?? "",
            tax_id: supplier.tax_id ?? "",
            is_active: supplier.is_active
          }
        : emptyForm,
    );
  }, [open, supplier]);

  function updateField<K extends keyof typeof form>(field: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isCompletePhone(form.phone)) return;
    await onSubmit({
      type: form.type,
      name: form.name,
      email: form.email || null,
      phone: form.phone || null,
      website: form.website || null,
      address: form.address || null,
      destination: form.destination || null,
      payment_terms: form.payment_terms || null,
      tax_id: form.tax_id || null,
      is_active: form.is_active,
      metadata: {}
    });
  }

  return (
    <Dialog
      open={open}
      title={supplier ? "Edit supplier" : "Create supplier"}
      description="Manage hotel, activity, transport, and other supplier profiles."
      onClose={onClose}
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="supplier_type">Supplier type</Label>
            <Select id="supplier_type" value={form.type} onChange={(event) => updateField("type", event.target.value as SupplierType)}>
              {supplierTypes.map((type) => (
                <option key={type} value={type}>
                  {typeLabels[type]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier_name">Name</Label>
            <Input id="supplier_name" required value={form.name} onChange={(event) => updateField("name", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier_email">Email</Label>
            <Input id="supplier_email" type="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier_phone">Phone</Label>
            <Input id="supplier_phone" inputMode="tel" value={form.phone} onChange={(event) => updateField("phone", formatPhoneInput(event.target.value))} placeholder="+91 9876543210" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier_destination">Destination</Label>
            <DestinationCombobox value={form.destination} onChange={(value) => updateField("destination", value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier_website">Website</Label>
            <Input id="supplier_website" value={form.website} onChange={(event) => updateField("website", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier_tax_id">Tax ID</Label>
            <Input id="supplier_tax_id" value={form.tax_id} onChange={(event) => updateField("tax_id", event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier_active">Status</Label>
            <Select id="supplier_active" value={String(form.is_active)} onChange={(event) => updateField("is_active", event.target.value === "true")}>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="supplier_payment_terms">Payment terms</Label>
            <Input id="supplier_payment_terms" value={form.payment_terms} onChange={(event) => updateField("payment_terms", event.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="supplier_address">Address</Label>
            <Textarea id="supplier_address" value={form.address} onChange={(event) => updateField("address", event.target.value)} />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : supplier ? "Save changes" : "Create supplier"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
