export const bookingTypes = ["hotel", "flight", "activity", "transfer", "insurance", "visa", "other"] as const;
export const bookingStatuses = ["pending", "requested", "confirmed", "voucher_sent", "cancelled", "completed"] as const;

export type BookingType = (typeof bookingTypes)[number];
export type BookingStatus = (typeof bookingStatuses)[number];

export type Booking = {
  id: string;
  type: BookingType;
  status: BookingStatus;
  guest_name: string;
  service_name: string;
  destination: string | null;
  supplier_name: string | null;
  confirmation_number: string | null;
  voucher_url: string | null;
  travel_date: string | null;
  cost_amount: string | null;
  currency: string;
  notes: string | null;
  itinerary_id: string | null;
  customer_id: string | null;
  supplier_id: string | null;
  created_at: string;
  updated_at: string;
};

export type BookingPayload = {
  type: BookingType;
  status?: BookingStatus;
  guest_name: string;
  service_name: string;
  destination?: string | null;
  supplier_name?: string | null;
  confirmation_number?: string | null;
  voucher_url?: string | null;
  travel_date?: string | null;
  cost_amount?: string | null;
  currency?: string;
  notes?: string | null;
  itinerary_id?: string | null;
  customer_id?: string | null;
  supplier_id?: string | null;
};

export type BookingListResponse = {
  items: Booking[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type BookingSummary = {
  total: number;
  pending: number;
  confirmed: number;
  voucher_sent: number;
  cancelled: number;
  completed: number;
  upcoming: number;
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers
      }
    });
  } catch {
    throw new Error(`Cannot reach VoyageOS API at ${baseUrl}. Start FastAPI on port 8000 and refresh.`);
  }

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function listBookings(params: URLSearchParams) {
  return request<BookingListResponse>(`/api/v1/bookings?${params.toString()}`);
}

export function getBookingSummary() {
  return request<BookingSummary>("/api/v1/bookings/summary");
}

export function createBooking(payload: BookingPayload) {
  return request<Booking>("/api/v1/bookings", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateBooking(id: string, payload: Partial<BookingPayload>) {
  return request<Booking>(`/api/v1/bookings/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function updateBookingStatus(id: string, status: BookingStatus) {
  return request<Booking>(`/api/v1/bookings/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });
}

export function deleteBooking(id: string) {
  return request<void>(`/api/v1/bookings/${id}`, {
    method: "DELETE"
  });
}

/**
 * Create a booking from an itinerary item
 * Automatically maps itinerary item type and details to a booking
 */
export function createBookingFromItineraryItem(
  itineraryId: string,
  item: {
    title: string;
    type: string;
    cost_amount?: number | string;
    day_number?: number;
  },
  customFields?: Partial<BookingPayload>
) {
  const payload: BookingPayload = {
    type: mapItemTypeToBookingType(item.type),
    status: "pending",
    guest_name: "",
    service_name: item.title,
    cost_amount: String(item.cost_amount ?? 0),
    currency: "INR",
    itinerary_id: itineraryId,
    travel_date: null,
    ...customFields
  };
  return createBooking(payload);
}

/**
 * Bulk create bookings for all items in an itinerary (except notes)
 */
export function createBulkBookingsFromItinerary(
  itineraryId: string,
  items: Array<{
    title: string;
    type: string;
    cost_amount?: number | string;
  }>
) {
  const filtered = items.filter(item => item.type !== "note");
  return Promise.all(
    filtered.map(item =>
      createBookingFromItineraryItem(itineraryId, item)
        .catch(err => ({ error: item.title, message: String(err) }))
    )
  );
}

/** Map itinerary item type to booking type */
function mapItemTypeToBookingType(itemType: string): BookingType {
  const mapping: Record<string, BookingType> = {
    hotel: "hotel",
    activity: "activity",
    transfer: "transfer",
    flight: "flight",
    meal: "activity",
    note: "other"
  };
  return mapping[itemType] || "other";
}
