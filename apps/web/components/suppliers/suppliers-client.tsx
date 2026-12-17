"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import { SupplierFormDialog } from "@/components/suppliers/supplier-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { createSupplier, deleteSupplier, listSuppliers, supplierTypes, updateSupplier } from "@/lib/suppliers";
import type { Supplier, SupplierPayload, SupplierType } from "@/lib/suppliers";

const typeLabels: Record<SupplierType, string> = {
  hotel: "Hotel",
  activity: "Activity",
  transport: "Transport",
  guide: "Guide",
  restaurant: "Restaurant",
  other: "Other"
};

const typeTones: Record<SupplierType, "neutral" | "blue" | "green" | "amber" | "red"> = {
  hotel: "blue",
  activity: "green",
  transport: "amber",
  guide: "neutral",
  restaurant: "red",
  other: "neutral"
};

export function SuppliersClient() {
  const [items, setItems] = useState<Supplier[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<SupplierType | "">("");
  const [destination, setDestination] = useState("");
  const [isActive, setIsActive] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const queryParams = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), page_size: "10" });
    if (search.trim()) {
      params.set("search", search.trim());
    }
    if (type) {
      params.set("type", type);
    }
    if (destination.trim()) {
      params.set("destination", destination.trim());
    }
    if (isActive) {
      params.set("is_active", isActive);
    }
    return params;
  }, [destination, isActive, page, search, type]);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listSuppliers(queryParams);
      setItems(response.items);
      setTotal(response.total);
      setPages(response.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load suppliers");
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  async function handleSubmit(payload: SupplierPayload) {
    setSaving(true);
    setError(null);
    try {
      if (editingSupplier) {
        await updateSupplier(editingSupplier.id, payload);
      } else {
        await createSupplier(payload);
      }
      setDialogOpen(false);
      setEditingSupplier(null);
      await loadSuppliers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save supplier");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(supplier: Supplier) {
    if (!window.confirm(`Delete supplier ${supplier.name}?`)) {
      return;
    }

    setError(null);
    try {
      await deleteSupplier(supplier.id);
      await loadSuppliers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete supplier");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Operations</p>
            <h1 className="text-2xl font-semibold tracking-tight">Suppliers</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={loadSuppliers} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button
              onClick={() => {
                setEditingSupplier(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New supplier
            </Button>
          </div>
        </div>
      </header>

      <main className="space-y-4 p-4 md:p-6">
        <section className="rounded-lg border border-border bg-card p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_180px_200px_160px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search name, email, phone, destination"
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value);
                }}
              />
            </div>
            <Select
              value={type}
              onChange={(event) => {
                setPage(1);
                setType(event.target.value as SupplierType | "");
              }}
            >
              <option value="">All types</option>
              {supplierTypes.map((value) => (
                <option key={value} value={value}>
                  {typeLabels[value]}
                </option>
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
            <Select
              value={isActive}
              onChange={(event) => {
                setPage(1);
                setIsActive(event.target.value);
              }}
            >
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
          </div>
        </section>

        {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}

        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-sm">
              <thead className="bg-muted/60 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Supplier</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Destination</th>
                  <th className="px-4 py-3 font-medium">Contact</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={6}>
                      Loading suppliers...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={6}>
                      No suppliers found.
                    </td>
                  </tr>
                ) : (
                  items.map((supplier) => (
                    <tr key={supplier.id} className="border-t border-border">
                      <td className="px-4 py-3">
                        <Link className="font-medium hover:text-primary" href={`/suppliers/${supplier.id}`}>
                          {supplier.name}
                        </Link>
                        <div className="text-muted-foreground">{supplier.website || supplier.address || "No profile details"}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={typeTones[supplier.type]}>{typeLabels[supplier.type]}</Badge>
                      </td>
                      <td className="px-4 py-3">{supplier.destination || "-"}</td>
                      <td className="px-4 py-3">{supplier.email || supplier.phone || "-"}</td>
                      <td className="px-4 py-3">
                        <Badge tone={supplier.is_active ? "green" : "neutral"}>{supplier.is_active ? "Active" : "Inactive"}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingSupplier(supplier);
                              setDialogOpen(true);
                            }}
                          >
                            <Edit3 className="h-4 w-4" />
                            Edit
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => void handleDelete(supplier)}>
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
              Showing {items.length} of {total} suppliers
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

      <SupplierFormDialog open={dialogOpen} supplier={editingSupplier} saving={saving} onClose={() => setDialogOpen(false)} onSubmit={handleSubmit} />
    </div>
  );
}
