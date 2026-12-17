const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export type ImportSummary = {
  dataset_type: string;
  source_name: string;
  total_rows: number;
  processed_rows: number;
  inserted_rows: number;
  updated_rows: number;
  duplicate_rows: number;
  error_rows: number;
  errors: Array<Record<string, unknown>>;
};

export type DatasetStats = {
  countries: number;
  states: number;
  cities: number;
  destinations: number;
  monasteries: number;
  lakes: number;
  hotels: number;
  hotel_room_rates: number;
  vehicles: number;
  drivers: number;
  restaurants: number;
  guides: number;
  activities: number;
  attractions: number;
  packages: number;
  itinerary_templates: number;
  routes: number;
  airports: number;
  suppliers: number;
  crm_leads: number;
  customer_bookings: number;
  customer_documents: number;
  customer_quotations: number;
  invoices: number;
  operations: number;
  ai_knowledge_base: number;
  cost_engine_configs: number;
  imports: Array<{
    id: string;
    dataset_type: string;
    source_name: string;
    status: string;
    total_rows: number;
    inserted_rows: number;
    duplicate_rows: number;
    error_rows: number;
    created_at: string;
    completed_at: string | null;
  }>;
};

function authHeaders(): HeadersInit {
  if (typeof window === "undefined") {
    return {};
  }
  const token = localStorage.getItem("voyageos_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function uploadDataset(datasetType: string, file: File, updateExisting = false, scope: "master" | "agency" = "master") {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(`${baseUrl}/api/v1/import/${datasetType}?update_existing=${updateExisting}&scope=${scope}`, {
    method: "POST",
    body: formData,
    credentials: "include",
    headers: authHeaders()
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response.json() as Promise<ImportSummary>;
}

export async function getDatasetStats() {
  const response = await fetch(`${baseUrl}/api/v1/import/stats/summary`, { credentials: "include", headers: authHeaders() });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response.json() as Promise<DatasetStats>;
}

export async function deleteDataset(datasetType: string, scope: "master" | "agency" = "master") {
  const response = await fetch(`${baseUrl}/api/v1/import/${datasetType}?confirm=true&scope=${scope}`, {
    method: "DELETE",
    credentials: "include",
    headers: authHeaders()
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response.json() as Promise<{ dataset_type: string; deleted: number }>;
}
