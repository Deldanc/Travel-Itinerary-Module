"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, FileText, Plus, RefreshCw, Trash2 } from "lucide-react";

import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createCustomerDocument,
  createCustomerNote,
  deleteCustomerDocument,
  deleteCustomerNote,
  getCustomer,
  updateCustomer
} from "@/lib/customers";
import type { CustomerDocumentPayload, CustomerPayload, CustomerProfile } from "@/lib/customers";

type CustomerProfileClientProps = {
  customerId: string;
};

const emptyDocumentForm = {
  document_type: "",
  storage_key: "",
  file_name: "",
  expires_at: ""
};

export function CustomerProfileClient({ customerId }: CustomerProfileClientProps) {
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [documentForm, setDocumentForm] = useState(emptyDocumentForm);
  const [noteBody, setNoteBody] = useState("");

  const loadCustomer = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCustomer(await getCustomer(customerId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load customer");
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void loadCustomer();
  }, [loadCustomer]);

  async function handleCustomerSubmit(payload: CustomerPayload) {
    setSaving(true);
    setError(null);
    try {
      await updateCustomer(customerId, payload);
      setEditOpen(false);
      await loadCustomer();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update customer");
    } finally {
      setSaving(false);
    }
  }

  async function handleDocumentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: CustomerDocumentPayload = {
        document_type: documentForm.document_type,
        storage_key: documentForm.storage_key,
        file_name: documentForm.file_name,
        expires_at: documentForm.expires_at || null,
        parsed_data: {}
      };
      await createCustomerDocument(customerId, payload);
      setDocumentForm(emptyDocumentForm);
      await loadCustomer();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save document");
    } finally {
      setSaving(false);
    }
  }

  async function handleNoteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createCustomerNote(customerId, noteBody);
      setNoteBody("");
      await loadCustomer();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save note");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !customer) {
    return <div className="min-h-screen bg-background p-6 text-muted-foreground">Loading customer...</div>;
  }

  if (!customer) {
    return (
      <div className="min-h-screen bg-background p-6">
        <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" href="/customers">
          <ArrowLeft className="h-4 w-4" />
          Customers
        </Link>
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error ?? "Customer not found"}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" href="/customers">
              <ArrowLeft className="h-4 w-4" />
              Customers
            </Link>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">{customer.full_name}</h1>
            <p className="text-sm text-muted-foreground">{customer.email || customer.phone || "No contact details added"}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={loadCustomer} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={() => setEditOpen(true)}>Edit customer</Button>
          </div>
        </div>
      </header>

      <main className="grid gap-4 p-4 md:grid-cols-[0.9fr_1.1fr] md:p-6">
        {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200 md:col-span-2">{error}</div> : null}

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Profile</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{customer.phone || "-"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Nationality</dt>
              <dd>{customer.nationality || "-"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Date of birth</dt>
              <dd>{customer.date_of_birth || "-"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Passport</dt>
              <dd>{customer.passport_number || "-"}</dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {customer.tags.length ? customer.tags.map((tag) => <Badge key={tag}>{tag}</Badge>) : <span className="text-sm text-muted-foreground">No tags</span>}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Documents</h2>
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={handleDocumentSubmit}>
            <div className="space-y-2">
              <Label htmlFor="document_type">Type</Label>
              <Input
                id="document_type"
                required
                placeholder="Passport"
                value={documentForm.document_type}
                onChange={(event) => setDocumentForm((current) => ({ ...current, document_type: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="file_name">File name</Label>
              <Input
                id="file_name"
                required
                placeholder="passport.pdf"
                value={documentForm.file_name}
                onChange={(event) => setDocumentForm((current) => ({ ...current, file_name: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="storage_key">Storage key</Label>
              <Input
                id="storage_key"
                required
                placeholder="customers/id/passport.pdf"
                value={documentForm.storage_key}
                onChange={(event) => setDocumentForm((current) => ({ ...current, storage_key: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expires_at">Expires</Label>
              <Input
                id="expires_at"
                type="date"
                value={documentForm.expires_at}
                onChange={(event) => setDocumentForm((current) => ({ ...current, expires_at: event.target.value }))}
              />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>
                <Plus className="h-4 w-4" />
                Add document
              </Button>
            </div>
          </form>

          <div className="mt-5 space-y-2">
            {customer.documents.length ? (
              customer.documents.map((document) => (
                <div key={document.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm">
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <div className="font-medium">{document.file_name}</div>
                      <div className="text-muted-foreground">
                        {document.document_type}
                        {document.expires_at ? ` · Expires ${document.expires_at}` : ""}
                      </div>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => void deleteCustomerDocument(customerId, document.id).then(loadCustomer)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No documents added.</p>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 md:col-span-2">
          <h2 className="font-semibold">Notes</h2>
          <form className="mt-4 space-y-3" onSubmit={handleNoteSubmit}>
            <Textarea required placeholder="Add customer note..." value={noteBody} onChange={(event) => setNoteBody(event.target.value)} />
            <Button type="submit" disabled={saving || !noteBody.trim()}>
              <Plus className="h-4 w-4" />
              Add note
            </Button>
          </form>
          <div className="mt-5 space-y-3">
            {customer.notes.length ? (
              customer.notes.map((note) => (
                <article key={note.id} className="flex justify-between gap-3 rounded-md border border-border p-3 text-sm">
                  <div>
                    <p>{note.body}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{new Date(note.created_at).toLocaleString()}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => void deleteCustomerNote(customerId, note.id).then(loadCustomer)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </article>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No notes yet.</p>
            )}
          </div>
        </section>
      </main>

      <CustomerFormDialog open={editOpen} customer={customer} saving={saving} onClose={() => setEditOpen(false)} onSubmit={handleCustomerSubmit} />
    </div>
  );
}
