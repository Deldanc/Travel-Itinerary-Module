"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { Database, RefreshCw, Search, Trash2, UploadCloud } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { deleteDataset, getDatasetStats, uploadDataset } from "@/lib/imports";
import type { DatasetStats, ImportSummary } from "@/lib/imports";

const datasetTypes = [
  "countries",
  "states",
  "cities",
  "airports",
  "destinations",
  "monasteries",
  "lakes",
  "hotels",
  "hotel_room_rates",
  "vehicles",
  "routes",
  "guides",
  "drivers",
  "activities",
  "attractions",
  "restaurants",
  "packages",
  "itinerary_templates",
  "suppliers",
  "crm_leads",
  "customer_bookings",
  "customer_documents",
  "customer_quotations",
  "invoices",
  "operations",
  "ai_knowledge_base",
  "cost_engine_configs"
] as const;
type ImportScope = "master" | "agency";

export function DataManagementClient() {
  const [datasetType, setDatasetType] = useState<(typeof datasetTypes)[number]>("hotels");
  const [file, setFile] = useState<File | null>(null);
  const [scope, setScope] = useState<ImportScope>("master");
  const [updateExisting, setUpdateExisting] = useState(false);
  const [stats, setStats] = useState<DatasetStats | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadStats() {
    setError(null);
    try {
      setStats(await getDatasetStats());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dataset stats");
    }
  }

  useEffect(() => {
    void loadStats();
  }, []);

  async function handleUpload() {
    if (!file) {
      setError("Choose a CSV or Excel file first.");
      return;
    }
    setLoading(true);
    setError(null);
    setSummary(null);
    try {
      const result = await uploadDataset(datasetType, file, updateExisting, scope);
      setSummary(result);
      await loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(type: string) {
    if (!window.confirm(`Delete all imported ${type} rows from the ${scope === "master" ? "shared master catalog" : "current agency workspace"}?`)) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await deleteDataset(type, scope);
      await loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setLoading(false);
    }
  }

  const filteredImports = stats?.imports.filter((item) => [item.dataset_type, item.source_name, item.status].join(" ").toLowerCase().includes(search.toLowerCase())) ?? [];

  return (
    <main className="min-h-screen bg-[#eef3f8]">
      <header className="border-b border-white/70 bg-white/80 px-4 py-5 backdrop-blur md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-blue-700">Dataset-first CRM</p>
            <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
              <Database className="h-7 w-7 text-blue-600" />
              Data Management
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-slate-500">
              Import tourism datasets into PostgreSQL. The website reads from the database, and future AI itinerary generation should query these same tables.
            </p>
          </div>
          <Button variant="outline" onClick={() => void loadStats()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </header>

      <div className="space-y-5 p-4 md:p-6">
        <section className="grid gap-3 md:grid-cols-4 xl:grid-cols-8">
          {datasetTypes.map((type) => (
            <div key={type} className="rounded-2xl border border-white/70 bg-white p-4 shadow-sm">
              <div className="text-2xl font-semibold">{stats?.[type] ?? 0}</div>
              <div className="mt-1 text-xs font-medium capitalize text-slate-500">{type}</div>
            </div>
          ))}
        </section>

        <section className="grid gap-5 xl:grid-cols-[420px_1fr]">
          <div className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Upload dataset</h2>
            <p className="mt-1 text-sm text-slate-500">CSV and Excel files are validated, deduplicated, imported in batches, and logged.</p>
            <div className="mt-4 space-y-4">
              <label className="block space-y-2 text-sm font-medium">
                Dataset type
                <Select value={datasetType} onChange={(event) => setDatasetType(event.target.value as typeof datasetType)}>
                  {datasetTypes.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </Select>
              </label>
              <label className="block space-y-2 text-sm font-medium">
                Import scope
                <Select value={scope} onChange={(event) => setScope(event.target.value as ImportScope)}>
                  <option value="master">Shared master catalog</option>
                  <option value="agency">Current agency only</option>
                </Select>
              </label>
              <label className="block space-y-2 text-sm font-medium">
                CSV / Excel file
                <Input accept=".csv,.xlsx,.xlsm" type="file" onChange={(event: ChangeEvent<HTMLInputElement>) => setFile(event.target.files?.[0] ?? null)} />
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input checked={updateExisting} type="checkbox" onChange={(event) => setUpdateExisting(event.target.checked)} />
                Update existing duplicate rows
              </label>
              <Button className="w-full" onClick={() => void handleUpload()} disabled={loading}>
                <UploadCloud className="h-4 w-4" />
                {loading ? "Importing..." : "Import dataset"}
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Import result</h2>
            {error ? <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}
            {summary ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Metric label="Rows" value={summary.total_rows} />
                <Metric label="Inserted" value={summary.inserted_rows} />
                <Metric label="Updated" value={summary.updated_rows} />
                <Metric label="Duplicates" value={summary.duplicate_rows} />
                <Metric label="Errors" value={summary.error_rows} />
                <Metric label="Processed" value={summary.processed_rows} />
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-sm text-slate-500">
                Upload a dataset to see import progress and summary here.
              </div>
            )}
            {summary?.errors.length ? (
              <div className="mt-4 max-h-56 overflow-auto rounded-xl border border-slate-200">
                {summary.errors.slice(0, 20).map((item, index) => (
                  <pre key={index} className="border-b border-slate-100 p-3 text-xs last:border-b-0">{JSON.stringify(item, null, 2)}</pre>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <section className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-semibold">Import history</h2>
              <p className="text-sm text-slate-500">Latest dataset imports tracked from PostgreSQL.</p>
            </div>
            <div className="relative w-full md:w-80">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input className="pl-9" placeholder="Search imports" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Dataset</th>
                  <th className="px-4 py-3 font-medium">File</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Inserted</th>
                  <th className="px-4 py-3 font-medium">Duplicates</th>
                  <th className="px-4 py-3 font-medium">Errors</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredImports.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 capitalize">{item.dataset_type}</td>
                    <td className="px-4 py-3">{item.source_name}</td>
                    <td className="px-4 py-3">{item.status}</td>
                    <td className="px-4 py-3">{item.inserted_rows}</td>
                    <td className="px-4 py-3">{item.duplicate_rows}</td>
                    <td className="px-4 py-3">{item.error_rows}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="destructive" size="sm" onClick={() => void handleDelete(item.dataset_type)}>
                        <Trash2 className="h-4 w-4" />
                        Delete dataset
                      </Button>
                    </td>
                  </tr>
                ))}
                {!filteredImports.length ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-slate-500" colSpan={7}>No imports yet.</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="text-2xl font-semibold">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{label}</div>
    </div>
  );
}
