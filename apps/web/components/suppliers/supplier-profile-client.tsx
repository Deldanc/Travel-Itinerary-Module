"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Plus, RefreshCw, Trash2 } from "lucide-react";

import { SupplierFormDialog } from "@/components/suppliers/supplier-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  createSupplierContact,
  createSupplierLedgerEntry,
  deleteSupplierContact,
  deleteSupplierLedgerEntry,
  getSupplier,
  ledgerEntryTypes,
  updateSupplier
} from "@/lib/suppliers";
import type { LedgerEntryType, SupplierContactPayload, SupplierLedgerPayload, SupplierPayload, SupplierProfile } from "@/lib/suppliers";
import { formatPhoneInput, isCompletePhone } from "@/lib/phone";

type SupplierProfileClientProps = {
  supplierId: string;
};

const typeLabels = {
  hotel: "Hotel",
  activity: "Activity",
  transport: "Transport",
  guide: "Guide",
  restaurant: "Restaurant",
  other: "Other"
};

const emptyContact = {
  full_name: "",
  role: "",
  email: "",
  phone: "",
  is_primary: false
};

const emptyLedger = {
  entry_type: "debit" as LedgerEntryType,
  amount: "",
  currency: "USD",
  memo: "",
  reference: "",
  posted_at: ""
};

export function SupplierProfileClient({ supplierId }: SupplierProfileClientProps) {
  const [supplier, setSupplier] = useState<SupplierProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [contactForm, setContactForm] = useState(emptyContact);
  const [ledgerForm, setLedgerForm] = useState(emptyLedger);

  const loadSupplier = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSupplier(await getSupplier(supplierId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load supplier");
    } finally {
      setLoading(false);
    }
  }, [supplierId]);

  useEffect(() => {
    void loadSupplier();
  }, [loadSupplier]);

  async function handleSupplierSubmit(payload: SupplierPayload) {
    setSaving(true);
    setError(null);
    try {
      await updateSupplier(supplierId, payload);
      setEditOpen(false);
      await loadSupplier();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update supplier");
    } finally {
      setSaving(false);
    }
  }

  async function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isCompletePhone(contactForm.phone)) {
      setError("Phone must have a country code and exactly 10 digits after it.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload: SupplierContactPayload = {
        full_name: contactForm.full_name,
        role: contactForm.role || null,
        email: contactForm.email || null,
        phone: contactForm.phone || null,
        is_primary: contactForm.is_primary
      };
      await createSupplierContact(supplierId, payload);
      setContactForm(emptyContact);
      await loadSupplier();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save contact");
    } finally {
      setSaving(false);
    }
  }

  async function handleLedgerSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: SupplierLedgerPayload = {
        entry_type: ledgerForm.entry_type,
        amount: ledgerForm.amount,
        currency: ledgerForm.currency,
        memo: ledgerForm.memo || null,
        reference: ledgerForm.reference || null,
        posted_at: ledgerForm.posted_at || null
      };
      await createSupplierLedgerEntry(supplierId, payload);
      setLedgerForm(emptyLedger);
      await loadSupplier();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save ledger entry");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !supplier) {
    return <div className="min-h-screen bg-background p-6 text-muted-foreground">Loading supplier...</div>;
  }

  if (!supplier) {
    return (
      <div className="min-h-screen bg-background p-6">
        <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" href="/suppliers">
          <ArrowLeft className="h-4 w-4" />
          Suppliers
        </Link>
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error ?? "Supplier not found"}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" href="/suppliers">
              <ArrowLeft className="h-4 w-4" />
              Suppliers
            </Link>
            <div className="mt-2 flex items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{supplier.name}</h1>
              <Badge tone={supplier.is_active ? "green" : "neutral"}>{supplier.is_active ? "Active" : "Inactive"}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{supplier.destination || "No destination assigned"}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={loadSupplier} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={() => setEditOpen(true)}>Edit supplier</Button>
          </div>
        </div>
      </header>

      <main className="grid gap-4 p-4 md:grid-cols-[0.85fr_1.15fr] md:p-6">
        {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200 md:col-span-2">{error}</div> : null}

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Profile</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Type</dt>
              <dd>{typeLabels[supplier.type]}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Email</dt>
              <dd>{supplier.email || "-"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{supplier.phone || "-"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Website</dt>
              <dd>{supplier.website || "-"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Tax ID</dt>
              <dd>{supplier.tax_id || "-"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Ledger balance</dt>
              <dd className="font-medium">USD {supplier.ledger_balance}</dd>
            </div>
          </dl>
          <div className="mt-4 rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">
            {supplier.payment_terms || "No payment terms added."}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Contacts</h2>
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={handleContactSubmit}>
            <div className="space-y-2">
              <Label htmlFor="contact_full_name">Name</Label>
              <Input id="contact_full_name" required value={contactForm.full_name} onChange={(event) => setContactForm((current) => ({ ...current, full_name: event.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact_role">Role</Label>
              <Input id="contact_role" value={contactForm.role} onChange={(event) => setContactForm((current) => ({ ...current, role: event.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact_email">Email</Label>
              <Input id="contact_email" type="email" value={contactForm.email} onChange={(event) => setContactForm((current) => ({ ...current, email: event.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact_phone">Phone</Label>
              <Input id="contact_phone" inputMode="tel" value={contactForm.phone} onChange={(event) => setContactForm((current) => ({ ...current, phone: formatPhoneInput(event.target.value) }))} placeholder="+91 9876543210" />
            </div>
            <label className="flex items-center gap-2 text-sm md:col-span-2">
              <input
                type="checkbox"
                checked={contactForm.is_primary}
                onChange={(event) => setContactForm((current) => ({ ...current, is_primary: event.target.checked }))}
              />
              Primary contact
            </label>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>
                <Plus className="h-4 w-4" />
                Add contact
              </Button>
            </div>
          </form>
          <div className="mt-5 space-y-2">
            {supplier.contacts.length ? (
              supplier.contacts.map((contact) => (
                <div key={contact.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm">
                  <div>
                    <div className="font-medium">
                      {contact.full_name} {contact.is_primary ? <Badge tone="green">Primary</Badge> : null}
                    </div>
                    <div className="text-muted-foreground">{[contact.role, contact.email, contact.phone].filter(Boolean).join(" · ") || "No contact details"}</div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => void deleteSupplierContact(supplierId, contact.id).then(loadSupplier)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No contacts added.</p>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 md:col-span-2">
          <h2 className="font-semibold">Supplier Ledger</h2>
          <form className="mt-4 grid gap-3 md:grid-cols-[140px_160px_120px_1fr_1fr_180px] md:items-end" onSubmit={handleLedgerSubmit}>
            <div className="space-y-2">
              <Label htmlFor="ledger_type">Type</Label>
              <Select id="ledger_type" value={ledgerForm.entry_type} onChange={(event) => setLedgerForm((current) => ({ ...current, entry_type: event.target.value as LedgerEntryType }))}>
                {ledgerEntryTypes.map((value) => (
                  <option key={value} value={value}>
                    {value === "debit" ? "Debit" : "Credit"}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ledger_amount">Amount</Label>
              <Input id="ledger_amount" required min="0.01" step="0.01" type="number" value={ledgerForm.amount} onChange={(event) => setLedgerForm((current) => ({ ...current, amount: event.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ledger_currency">Currency</Label>
              <Input id="ledger_currency" value={ledgerForm.currency} onChange={(event) => setLedgerForm((current) => ({ ...current, currency: event.target.value.toUpperCase() }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ledger_memo">Memo</Label>
              <Input id="ledger_memo" value={ledgerForm.memo} onChange={(event) => setLedgerForm((current) => ({ ...current, memo: event.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ledger_reference">Reference</Label>
              <Input id="ledger_reference" value={ledgerForm.reference} onChange={(event) => setLedgerForm((current) => ({ ...current, reference: event.target.value }))} />
            </div>
            <Button type="submit" disabled={saving}>
              <Plus className="h-4 w-4" />
              Add entry
            </Button>
          </form>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead className="bg-muted/60 text-left text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Date</th>
                  <th className="px-3 py-2 font-medium">Type</th>
                  <th className="px-3 py-2 font-medium">Amount</th>
                  <th className="px-3 py-2 font-medium">Memo</th>
                  <th className="px-3 py-2 font-medium">Reference</th>
                  <th className="px-3 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {supplier.ledger_entries.length ? (
                  supplier.ledger_entries.map((entry) => (
                    <tr key={entry.id} className="border-t border-border">
                      <td className="px-3 py-2">{new Date(entry.posted_at).toLocaleDateString()}</td>
                      <td className="px-3 py-2">
                        <Badge tone={entry.entry_type === "debit" ? "amber" : "green"}>{entry.entry_type}</Badge>
                      </td>
                      <td className="px-3 py-2">{`${entry.currency} ${entry.amount}`}</td>
                      <td className="px-3 py-2">{entry.memo || "-"}</td>
                      <td className="px-3 py-2">{entry.reference || "-"}</td>
                      <td className="px-3 py-2 text-right">
                        <Button variant="ghost" size="sm" onClick={() => void deleteSupplierLedgerEntry(supplierId, entry.id).then(loadSupplier)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-3 py-8 text-center text-muted-foreground" colSpan={6}>
                      No ledger entries.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <SupplierFormDialog open={editOpen} supplier={supplier} saving={saving} onClose={() => setEditOpen(false)} onSubmit={handleSupplierSubmit} />
    </div>
  );
}
