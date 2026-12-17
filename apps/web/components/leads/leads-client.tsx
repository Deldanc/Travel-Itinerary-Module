"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot, Edit3, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import { AILeadParserDialog } from "@/components/leads/ai-lead-parser-dialog";
import { LeadFormDialog } from "@/components/leads/lead-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  getLeadSourceSummary,
  getPackageSuggestions,
  createLead,
  deleteLead,
  leadStages,
  listLeadSources,
  listLeads,
  updateLead,
  updateLeadStatus
} from "@/lib/leads";
import type { Lead, LeadPayload, LeadSource, LeadSourceSummary, LeadStage, PackageSuggestion } from "@/lib/leads";

const stageLabels: Record<LeadStage, string> = {
  new: "New",
  contacted: "Contacted",
  follow_up: "Follow Up",
  quotation_sent: "Quotation Sent",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost"
};

const stageTones: Record<LeadStage, "neutral" | "blue" | "green" | "amber" | "red"> = {
  new: "neutral",
  contacted: "blue",
  follow_up: "amber",
  quotation_sent: "blue",
  negotiation: "amber",
  won: "green",
  lost: "red"
};

export function LeadsClient() {
  const [items, setItems] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [destination, setDestination] = useState("");
  const [stage, setStage] = useState<LeadStage | "">("");
  const [sourceId, setSourceId] = useState("");
  const [sources, setSources] = useState<LeadSource[]>([]);
  const [sourceSummary, setSourceSummary] = useState<LeadSourceSummary[]>([]);
  const [packageSuggestions, setPackageSuggestions] = useState<PackageSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [parserOpen, setParserOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);

  const queryParams = useMemo(() => {
    const params = new URLSearchParams({
      page: String(page),
      page_size: "10"
    });

    if (search.trim()) {
      params.set("search", search.trim());
    }
    if (stage) {
      params.set("stage", stage);
    }
    if (destination.trim()) {
      params.set("destination", destination.trim());
    }
    if (sourceId) {
      params.set("source_id", sourceId);
    }

    return params;
  }, [destination, page, search, sourceId, stage]);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listLeads(queryParams);
      setItems(response.items);
      setTotal(response.total);
      setPages(response.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load leads");
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    async function loadSourceData() {
      try {
        const [nextSources, nextSummary] = await Promise.all([listLeadSources(), getLeadSourceSummary()]);
        setSources(nextSources);
        setSourceSummary(nextSummary);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load enquiry sources");
      }
    }
    void loadSourceData();
  }, []);

  useEffect(() => {
    async function loadPackages() {
      const params = new URLSearchParams();
      if (destination.trim()) {
        params.set("destination", destination.trim());
      }
      const leadWithDates = items.find((item) => item.destination && (item.travel_start_date || item.travel_end_date));
      if (leadWithDates?.travel_start_date && leadWithDates.travel_end_date) {
        const days = Math.max(
          1,
          Math.round((new Date(leadWithDates.travel_end_date).getTime() - new Date(leadWithDates.travel_start_date).getTime()) / 86_400_000) + 1,
        );
        params.set("days", String(days));
      }
      if (!params.size) {
        setPackageSuggestions([]);
        return;
      }
      try {
        setPackageSuggestions(await getPackageSuggestions(params));
      } catch {
        setPackageSuggestions([]);
      }
    }
    void loadPackages();
  }, [destination, items]);

  function openCreateDialog() {
    setEditingLead(null);
    setDialogOpen(true);
  }

  function openEditDialog(lead: Lead) {
    setEditingLead(lead);
    setDialogOpen(true);
  }

  async function handleSubmit(payload: LeadPayload) {
    setSaving(true);
    setError(null);
    try {
      if (editingLead) {
        await updateLead(editingLead.id, payload);
      } else {
        await createLead(payload);
      }
      setDialogOpen(false);
      setEditingLead(null);
      await loadLeads();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save lead");
    } finally {
      setSaving(false);
    }
  }

  async function handleParsedLead() {
    setPage(1);
    await loadLeads();
  }

  async function handleStatusChange(lead: Lead, nextStage: LeadStage) {
    const previous = items;
    setItems((current) => current.map((item) => (item.id === lead.id ? { ...item, stage: nextStage } : item)));
    setError(null);

    try {
      await updateLeadStatus(lead.id, nextStage);
    } catch (err) {
      setItems(previous);
      setError(err instanceof Error ? err.message : "Failed to update status");
    }
  }

  async function handleDelete(lead: Lead) {
    const confirmed = window.confirm(`Delete lead for ${lead.full_name}?`);
    if (!confirmed) {
      return;
    }

    setError(null);
    try {
      await deleteLead(lead.id);
      await loadLeads();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete lead");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 px-4 py-5 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">CRM</p>
            <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={loadLeads} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={openCreateDialog}>
              <Plus className="h-4 w-4" />
              New query
            </Button>
            <Button variant="secondary" onClick={() => setParserOpen(true)}>
              <Bot className="h-4 w-4" />
              Parse enquiry
            </Button>
          </div>
        </div>
      </header>

      <main className="space-y-4 p-4 md:p-6">
        <section className="rounded-lg border border-border bg-card p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_200px_200px_220px]">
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
              value={stage}
              onChange={(event) => {
                setPage(1);
                setStage(event.target.value as LeadStage | "");
              }}
            >
              <option value="">All statuses</option>
              {leadStages.map((value) => (
                <option key={value} value={value}>
                  {stageLabels[value]}
                </option>
              ))}
            </Select>
            <Select
              value={sourceId}
              onChange={(event) => {
                setPage(1);
                setSourceId(event.target.value);
              }}
            >
              <option value="">All sources</option>
              {sources.map((source) => (
                <option key={source.id} value={source.id}>{source.name}</option>
              ))}
            </Select>
            <Input
              placeholder="Destination filter"
              value={destination}
              onChange={(event) => {
                setPage(1);
                setDestination(event.target.value);
              }}
            />
          </div>
        </section>

        {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}

        <section className="rounded-lg border border-border bg-card p-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">CRM insights</h2>
                  <p className="text-sm text-muted-foreground">Source volume and reusable packages for the current query.</p>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
                  {sourceSummary.reduce((sum, item) => sum + item.query_count, 0)} enquiries
                </span>
              </div>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {sourceSummary.slice(0, 8).map((source) => (
                  <button
                    key={source.source_id ?? "unassigned"}
                    type="button"
                    onClick={() => {
                      setPage(1);
                      setSourceId(source.source_id ?? "");
                    }}
                    className="shrink-0 rounded-full border border-border px-3 py-2 text-left text-sm transition hover:bg-muted"
                  >
                    <span className="font-medium">{source.name}</span>
                    <span className="ml-2 text-muted-foreground">{source.query_count} · {source.won_count} won</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full xl:w-[440px]">
              <div className="text-sm font-medium">Package suggestions</div>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {packageSuggestions.length ? packageSuggestions.slice(0, 4).map((suggestion) => (
                  <a key={suggestion.id} href={`/itineraries/${suggestion.id}`} className="block w-64 shrink-0 rounded-xl border border-border p-3 text-sm transition hover:bg-muted">
                    <div className="truncate font-medium">{suggestion.title}</div>
                    <div className="mt-1 text-muted-foreground">{suggestion.destination} · {suggestion.days}D/{suggestion.nights}N</div>
                  </a>
                )) : (
                  <div className="rounded-xl border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                    Add a destination filter to suggest similar packages.
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-sm">
              <thead className="bg-muted/60 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Query / Guest</th>
                  <th className="px-4 py-3 font-medium">Destination</th>
                  <th className="px-4 py-3 font-medium">Dates</th>
                  <th className="px-4 py-3 font-medium">Budget</th>
                  <th className="px-4 py-3 font-medium">Travelers</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={7}>
                      Loading leads...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-muted-foreground" colSpan={7}>
                      No leads found.
                    </td>
                  </tr>
                ) : (
                  items.map((lead) => (
                    <tr key={lead.id} className="border-t border-border">
                      <td className="px-4 py-3">
                        <div className="font-medium">{lead.full_name}</div>
                        <div className="text-muted-foreground">{lead.email || lead.phone || "No contact added"}</div>
                      </td>
                      <td className="px-4 py-3">{lead.destination || "-"}</td>
                      <td className="px-4 py-3">
                        {lead.travel_start_date || lead.travel_end_date ? `${lead.travel_start_date ?? "TBD"} - ${lead.travel_end_date ?? "TBD"}` : "-"}
                      </td>
                      <td className="px-4 py-3">
                        {lead.budget_amount ? `${lead.budget_currency} ${lead.budget_amount}` : "-"}
                      </td>
                      <td className="px-4 py-3">{lead.traveler_count}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Badge tone={stageTones[lead.stage]}>{stageLabels[lead.stage]}</Badge>
                          <Select
                            className="h-8 w-40"
                            value={lead.stage}
                            onChange={(event) => void handleStatusChange(lead, event.target.value as LeadStage)}
                          >
                            {leadStages.map((value) => (
                              <option key={value} value={value}>
                                {stageLabels[value]}
                              </option>
                            ))}
                          </Select>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEditDialog(lead)}>
                            <Edit3 className="h-4 w-4" />
                            Edit
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => void handleDelete(lead)}>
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
              Showing {items.length} of {total} leads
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

      <LeadFormDialog open={dialogOpen} lead={editingLead} saving={saving} sources={sources} onClose={() => setDialogOpen(false)} onSubmit={handleSubmit} />
      <AILeadParserDialog open={parserOpen} onClose={() => setParserOpen(false)} onCreated={handleParsedLead} />
    </div>
  );
}
