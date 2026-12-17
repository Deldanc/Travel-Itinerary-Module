"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Mail, MoreVertical, Phone, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createTrip, listTrips } from "@/lib/trips";
import { deleteItinerary } from "@/lib/itineraries";
import type { Itinerary } from "@/lib/itineraries";

const statuses = ["", "draft", "in_progress", "confirmed", "on_tour", "completed", "cancelled"] as const;

const statusLabels: Record<string, string> = {
  "": "All trips",
  draft: "Draft",
  in_progress: "In Progress",
  confirmed: "Confirmed",
  on_tour: "On Tour",
  completed: "Completed",
  cancelled: "Cancelled"
};

export function TripsClient() {
  const router = useRouter();
  const [items, setItems] = useState<Itinerary[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const params = useMemo(() => {
    const next = new URLSearchParams({ page: "1", page_size: "30" });
    if (search.trim()) next.set("search", search.trim());
    if (status) next.set("status", status);
    return next;
  }, [search, status]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listTrips(params);
      setItems(response.items);
      setSelectedIds((current) => new Set(response.items.filter((item) => current.has(item.id)).map((item) => item.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load trips");
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreateWorkspace() {
    setSaving(true);
    setError(null);
    try {
      const trip = await createTrip({
        title: "New Ladakh booking",
        destination: "Ladakh",
        start_date: null,
        end_date: null,
        traveler_count: 2,
        status: "draft"
      });
      router.push(`/trips/${trip.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create booking workspace");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTrip(trip: Itinerary) {
    if (!window.confirm(`Delete "${trip.title}" and all its itinerary items?`)) return;
    setError(null);
    try {
      await deleteItinerary(trip.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete trip");
    }
  }

  async function handleBulkDelete() {
    if (!selectedIds.size) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected trip${selectedIds.size === 1 ? "" : "s"}? This removes their days and items.`)) return;
    setSaving(true);
    setError(null);
    try {
      await Promise.all(Array.from(selectedIds).map((id) => deleteItinerary(id)));
      setSelectedIds(new Set());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete selected trips");
    } finally {
      setSaving(false);
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-[#eef3f8]">
      <header className="border-b border-white/70 bg-white/85 px-4 py-5 backdrop-blur md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-blue-700">Main Module</p>
            <h1 className="text-3xl font-semibold tracking-tight">Trips</h1>
            <p className="mt-1 text-sm text-slate-500">Every booking workspace starts here: itinerary, suppliers, pricing, quotation, confirmation, payments, and documents.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={load} disabled={loading}><RefreshCw className="h-4 w-4" /> Refresh</Button>
            <Button variant="outline" onClick={handleBulkDelete} disabled={!selectedIds.size || saving}><Trash2 className="h-4 w-4 text-red-600" /> Delete selected</Button>
            <Button onClick={handleCreateWorkspace} disabled={saving}><Plus className="h-4 w-4" /> {saving ? "Opening..." : "New booking"}</Button>
          </div>
        </div>
      </header>

      <main className="space-y-5 p-4 md:p-6">
        <section className="rounded-2xl border border-white/70 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input className="pl-9" placeholder="Search trip, destination, customer..." value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <div className="flex flex-wrap gap-2">
              {statuses.map((value) => (
                <Button key={value || "all"} size="sm" variant={status === value ? "default" : "outline"} onClick={() => setStatus(value)}>
                  {statusLabels[value]}
                </Button>
              ))}
            </div>
          </div>
        </section>

        {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}

        <section className="overflow-hidden rounded-2xl border border-white/70 bg-white shadow-sm">
          <div className="hidden grid-cols-[52px_110px_1.4fr_1.4fr_1fr_1fr_84px] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:grid">
            <span />
            <span>ID</span>
            <span>Contact</span>
            <span>Details</span>
            <span>Team</span>
            <span>Tags</span>
            <span className="text-right">Actions</span>
          </div>
          <div className="divide-y divide-slate-100">
            {items.map((trip) => (
              <Link key={trip.id} href={`/trips/${trip.id}`} className="grid gap-3 px-4 py-4 transition hover:bg-blue-50/40 lg:grid-cols-[52px_110px_1.4fr_1.4fr_1fr_1fr_84px] lg:items-center">
                <div onClick={(event) => event.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(trip.id)}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                    onChange={() => toggleSelected(trip.id)}
                    aria-label={`Select ${trip.title}`}
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-blue-700">#{trip.id.slice(0, 5).toUpperCase()}</p>
                  <p className="text-xs text-slate-500">{trip.status.replace("_", " ")}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-950">{trip.title || "Untitled booking"}</p>
                  <p className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> Phone not linked</span>
                    <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> Email not linked</span>
                  </p>
                </div>
                <div>
                  <p className="font-medium">{trip.destination}</p>
                  <p className="mt-1 text-xs text-slate-500">{trip.start_date ?? "TBD"} - {trip.end_date ?? "TBD"} · {trip.days.length}D · {trip.traveler_count} pax</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Workspace team</p>
                  <p className="text-xs text-slate-500">Assigned after employee setup</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">{trip.status.replace("_", " ")}</span>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">Ladakh</span>
                </div>
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      void handleDeleteTrip(trip);
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                  <MoreVertical className="mt-2 h-4 w-4 text-slate-400" />
                </div>
              </Link>
            ))}
            {!items.length ? (
              <div className="p-10 text-center text-slate-500">
                {loading ? "Loading trips..." : "No trips found. Create the first booking workspace."}
              </div>
            ) : null}
          </div>
        </section>
      </main>

    </div>
  );
}
