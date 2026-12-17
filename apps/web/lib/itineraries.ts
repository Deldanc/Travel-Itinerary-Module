export const itineraryItemTypes = ["hotel", "activity", "transfer", "flight", "meal", "note"] as const;
export type ItineraryItemType = (typeof itineraryItemTypes)[number];

export type ItineraryItem = {
  id: string;
  itinerary_day_id: string;
  type: ItineraryItemType;
  position: number;
  title: string;
  description: string | null;
  starts_at: string | null;
  ends_at: string | null;
  supplier_id: string | null;
  cost_amount: string | null;
  cost_currency: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type ItineraryDay = {
  id: string;
  itinerary_id: string;
  day_number: number;
  title: string | null;
  date: string | null;
  items: ItineraryItem[];
  created_at: string;
  updated_at: string;
};

export type Itinerary = {
  id: string;
  title: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  traveler_count: number;
  status: string;
  lead_id: string | null;
  customer_id: string | null;
  days: ItineraryDay[];
  created_at: string;
  updated_at: string;
};

export type ItineraryPayload = {
  title: string;
  destination: string;
  start_date?: string | null;
  end_date?: string | null;
  traveler_count?: number;
  status?: string;
};

export type ItineraryDayPayload = {
  title?: string | null;
  date?: string | null;
};

export type ItineraryItemPayload = {
  type: ItineraryItemType;
  title: string;
  description?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  supplier_id?: string | null;
  cost_amount?: string | null;
  cost_currency?: string;
  metadata?: Record<string, unknown>;
};

export type ItineraryListResponse = {
  items: Itinerary[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type AIItineraryGenerationPayload = {
  destination: string;
  budget_amount: string;
  budget_currency: string;
  start_date: string;
  end_date: string;
  traveler_count: number;
  travel_style: string;
  days?: number;
  nights?: number;
  accommodation_category?: "3_star" | "4_star" | "5_star";
  meal_plan?: "EP" | "CP" | "MAP" | "AP";
  guide_required?: boolean;
  vehicle_type?: "innova" | "crysta" | "xylo" | "ertiga" | "eeco_van" | "tempo_traveller" | "force_urbania";
};

export type AIItineraryGenerationResult = {
  model: string;
  itinerary: Itinerary;
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("voyageos_token") : null;
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers
    }
  });

  if (!response.ok) {
    let message = await response.text();
    try {
      const parsed = JSON.parse(message) as { detail?: string };
      message = parsed.detail ?? message;
    } catch {
      // Keep the raw text when the API does not return JSON.
    }
    throw new Error(message || `Request failed with ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function listItineraries(params: URLSearchParams) {
  return request<ItineraryListResponse>(`/api/v1/itineraries?${params.toString()}`);
}

export function createItinerary(payload: ItineraryPayload) {
  return request<Itinerary>("/api/v1/itineraries", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function generateAIItinerary(payload: AIItineraryGenerationPayload) {
  return request<AIItineraryGenerationResult>("/api/v1/ai/itineraries/generate", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getItinerary(id: string) {
  return request<Itinerary>(`/api/v1/itineraries/${id}`);
}

export function deleteItinerary(id: string) {
  return request<void>(`/api/v1/itineraries/${id}`, { method: "DELETE" });
}

export function updateItinerary(id: string, payload: Partial<ItineraryPayload>) {
  return request<Itinerary>(`/api/v1/itineraries/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function createItineraryDay(itineraryId: string, payload: ItineraryDayPayload) {
  return request<ItineraryDay>(`/api/v1/itineraries/${itineraryId}/days`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateItineraryDay(itineraryId: string, dayId: string, payload: ItineraryDayPayload) {
  return request<ItineraryDay>(`/api/v1/itineraries/${itineraryId}/days/${dayId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function deleteItineraryDay(itineraryId: string, dayId: string) {
  return request<void>(`/api/v1/itineraries/${itineraryId}/days/${dayId}`, { method: "DELETE" });
}

export function reorderItineraryDays(itineraryId: string, dayIds: string[]) {
  return request<Itinerary>(`/api/v1/itineraries/${itineraryId}/days/reorder`, {
    method: "POST",
    body: JSON.stringify({ day_ids: dayIds })
  });
}

export function createItineraryItem(itineraryId: string, dayId: string, payload: ItineraryItemPayload) {
  return request<ItineraryItem>(`/api/v1/itineraries/${itineraryId}/days/${dayId}/items`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateItineraryItem(itineraryId: string, itemId: string, payload: Partial<ItineraryItemPayload>) {
  return request<ItineraryItem>(`/api/v1/itineraries/${itineraryId}/items/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function deleteItineraryItem(itineraryId: string, itemId: string) {
  return request<void>(`/api/v1/itineraries/${itineraryId}/items/${itemId}`, { method: "DELETE" });
}

export function reorderItineraryItems(itineraryId: string, dayId: string, itemIds: string[]) {
  return request<Itinerary>(`/api/v1/itineraries/${itineraryId}/items/reorder`, {
    method: "POST",
    body: JSON.stringify({ day_id: dayId, item_ids: itemIds })
  });
}

export function moveItineraryItem(itineraryId: string, itemId: string, targetDayId: string, itemIds: string[]) {
  return request<Itinerary>(`/api/v1/itineraries/${itineraryId}/items/${itemId}/move`, {
    method: "POST",
    body: JSON.stringify({ target_day_id: targetDayId, item_ids: itemIds })
  });
}
