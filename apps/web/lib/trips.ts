import { apiRequest } from "@/lib/api-client";
import type { Booking } from "@/lib/bookings";
import type { Itinerary, ItineraryItemType } from "@/lib/itineraries";
import type { Quotation, QuotationPricingInput, QuotationPreview } from "@/lib/quotations";

export type TripWorkspace = {
  trip: Itinerary;
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    nationality: string | null;
    passport_number: string | null;
    gst_number: string | null;
  } | null;
  bookings: Booking[];
  quotation_preview: QuotationPreview;
  totals: {
    supplier_cost: string;
    markup: string;
    tax: string;
    selling_price: string;
  };
};

export type TripCreatePayload = {
  title: string;
  destination: string;
  start_date?: string | null;
  end_date?: string | null;
  traveler_count: number;
  customer_id?: string | null;
  lead_id?: string | null;
  status?: string;
};

export type CatalogDataset =
  | "hotels"
  | "hotel_room_rates"
  | "vehicles"
  | "activities"
  | "attractions"
  | "restaurants"
  | "guides"
  | "packages"
  | "routes"
  | "airports"
  | "cost_engine_configs";

export type CatalogItem = Record<string, unknown> & {
  id: string;
  name?: string;
  destination?: string;
  location?: string;
  area?: string;
  vehicle_type?: string;
  daily_rate?: string | null;
  price?: string | null;
  price_per_person?: string | null;
  estimated_cost?: string | null;
  b2b_rate_inr?: string | null;
  selling_rate_inr?: string | null;
  final_cost_inr?: string | null;
  currency?: string;
};

export type CatalogSearchResponse = {
  dataset_type: string;
  items: CatalogItem[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type TripCatalogAddPayload = {
  dataset_type: CatalogDataset;
  catalog_id: string;
  day_id?: string | null;
  service_type?: ItineraryItemType;
  quantity?: string;
  supplier_cost: string;
  selling_price?: string | null;
  markup_percent?: string;
  tax_percent?: string;
  currency?: string;
  supplier_name?: string | null;
  meal_plan?: string | null;
  room_type?: string | null;
  package_option_id?: string | null;
  package_option_name?: string | null;
  family_group_id?: string | null;
  family_group_name?: string | null;
  room_count?: number | null;
  adult_count?: number | null;
  child_count?: number | null;
  extra_bed_count?: number | null;
  child_with_bed_count?: number | null;
  child_no_bed_count?: number | null;
  net_rate?: string | null;
  given_rate?: string | null;
  notes?: string | null;
};

export type TripCustomerPayload = {
  full_name: string;
  email?: string | null;
  phone?: string | null;
  nationality?: string | null;
  passport_number?: string | null;
};

export type TripListResponse = {
  items: Itinerary[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type SuggestedItinerary = {
  template_id: string;
  package_name: string;
  days: number;
  night_stays: string[];
  average_cost: string;
  template_rows: number;
  usage_count: number;
  customer_rating: string | null;
};

export function listTrips(params: URLSearchParams) {
  return apiRequest<TripListResponse>(`/api/v1/trips?${params.toString()}`);
}

export function createTrip(payload: TripCreatePayload) {
  return apiRequest<Itinerary>("/api/v1/trips", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getTripWorkspace(tripId: string) {
  return apiRequest<TripWorkspace>(`/api/v1/trips/${tripId}/workspace`);
}

export function updateTripCustomer(tripId: string, payload: TripCustomerPayload) {
  return apiRequest<TripWorkspace>(`/api/v1/trips/${tripId}/customer`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function searchCatalog(dataset: CatalogDataset, params: URLSearchParams) {
  return apiRequest<CatalogSearchResponse>(`/api/v1/catalog/${dataset}?${params.toString()}`, { auth: false });
}

export function addCatalogItemToTrip(tripId: string, payload: TripCatalogAddPayload) {
  return apiRequest<Itinerary>(`/api/v1/trips/${tripId}/catalog-items`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listSuggestedItineraries(tripId: string) {
  return apiRequest<{ items: SuggestedItinerary[] }>(`/api/v1/trips/${tripId}/suggested-itineraries`);
}

export function useSuggestedItinerary(tripId: string, templateId: string) {
  return apiRequest<Itinerary>(`/api/v1/trips/${tripId}/suggested-itineraries/${templateId}/use`, {
    method: "POST"
  });
}

export function generateTripQuotation(tripId: string, payload: QuotationPricingInput) {
  return apiRequest<{ quotation: Quotation }>(`/api/v1/trips/${tripId}/quotation`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function confirmTrip(tripId: string) {
  return apiRequest<{ trip: Itinerary; bookings: Booking[] }>(`/api/v1/trips/${tripId}/confirm`, {
    method: "POST"
  });
}
