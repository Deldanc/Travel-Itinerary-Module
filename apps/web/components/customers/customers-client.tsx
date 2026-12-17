"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  createCustomer,
  deleteCustomer,
  listCustomers,
  updateCustomer
} from "@/lib/customers";
import type { Customer, CustomerPayload } from "@/lib/customers";

export function CustomersClient() {
  const [items, setItems] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [nationality, setNationality] = useState("");
  const [hasPassport, setHasPassport] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const queryParams = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), page_size: "10" });
    if (search.trim()) {
      params.set("search", search.trim());
    }
    if (nationality.trim()) {
      params.set("nationality", nationality.trim());
    }
    if (hasPassport) {
      params.set("has_passport", hasPassport);
    }
    return params;
  }, [hasPassport, nationality, page, search]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listCustomers(queryParams);
      setItems(response.items);
      setTotal(response.total);
      setPages(response.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load customers");
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  async function handleSubmit(payload: CustomerPayload) {
    setSaving(true);
    setError(null);
    try {
      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, payload);
      } else {
        await createCustomer(payload);
      }
      setDialogOpen(false);
      setEditingCustomer(null);
      await loadCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save customer");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(customer: Customer) {
    if (!window.confirm(`Delete customer profile for ${customer.full_name}?`)) {
      return;
    }

    setError(null);
    try {
      await deleteCustomer(customer.id);
      await loadCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete customer");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">CRM</p>
            <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={loadCustomers} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button
              onClick={() => {
                setEditingCustomer(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New customer
            </Button>
          </div>
        </div>
      </header>

      <main className="space-y-4 p-4 md:p-6">
        <section className="rounded-lg border border-border bg-card p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_220px_180px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search name, email, phone, passport"
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value);
                }}
              />
            </div>
            <Input
              placeholder="Nationality"
              value={nationality}
              onChange={(event) => {
                setPage(1);
                setNationality(event.target.value);
              }}
            />
            <Select
              value={hasPassport}
              onChange={(event) => {
                setPage(1);
                setHasPassport(event.target.value);
              }}
            >
              <option value="">All passports</option>
              <option value="true">Has passport</option>
              <option value="false">No passport</option>
            </Select>
          </div>
        </section>

        {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}

        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-sm">
              <thead className="bg-muted/60 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Nationality</th>
                  <th className="px-4 py-3 font-medium">Passport</th>
                  <th className="px-4 py-3 font-medium">Tags</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={6}>
                      Loading customers...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={6}>
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  items.map((customer) => (
                    <tr key={customer.id} className="border-t border-border">
                      <td className="px-4 py-3">
                        <Link className="font-medium hover:text-primary" href={`/customers/${customer.id}`}>
                          {customer.full_name}
                        </Link>
                        <div className="text-muted-foreground">{customer.email || customer.phone || "No contact added"}</div>
                      </td>
                      <td className="px-4 py-3">{customer.nationality || "-"}</td>
                      <td className="px-4 py-3">{customer.passport_number || "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {customer.tags.length ? customer.tags.map((tag) => <Badge key={tag}>{tag}</Badge>) : "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3">{new Date(customer.created_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingCustomer(customer);
                              setDialogOpen(true);
                            }}
                          >
                            <Edit3 className="h-4 w-4" />
                            Edit
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => void handleDelete(customer)}>
                            <Trash2 className="h-4 w-4" />
                            Delete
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
            <span>
              Showing {items.length} of {total} customers
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                Previous
              </Button>
              <span>
                Page {page} of {pages || 1}
              </span>
              <Button variant="outline" size="sm" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)}>
                Next
              </Button>
            </div>
          </div>
        </section>
      </main>

      <CustomerFormDialog open={dialogOpen} customer={editingCustomer} saving={saving} onClose={() => setDialogOpen(false)} onSubmit={handleSubmit} />
    </div>
  );
}
