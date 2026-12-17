export type Hotel = {
  id: string;
  supplier_id: string | null;
  name: string;
  destination: string;
  address: string | null;
  star_rating: string | null;
  description: string | null;
  amenities: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type HotelRoomType = {
  id: string;
  hotel_id: string;
  name: string;
  occupancy: number;
  description: string | null;
  created_at: string;
};

export type HotelSeasonalRate = {
  id: string;
  room_type_id: string;
  starts_on: string;
  ends_on: string;
  currency: string;
  base_rate: string;
  markup_percent: string;
  availability: number | null;
};

export type HotelAvailability = {
  id: string;
  room_type_id: string;
  date: string;
  available_rooms: number;
  stop_sell: boolean;
  created_at: string;
  updated_at: string;
};

export type HotelImage = {
  id: string;
  hotel_id: string;
  url: string;
  alt_text: string | null;
  position: number;
  created_at: string;
};

export type HotelRoomTypeProfile = HotelRoomType & {
  seasonal_rates: HotelSeasonalRate[];
  availability: HotelAvailability[];
};

export type HotelProfile = Hotel & {
  room_types: HotelRoomTypeProfile[];
  images: HotelImage[];
};

export type HotelListResponse = {
  items: Hotel[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type HotelPayload = {
  supplier_id?: string | null;
  name: string;
  destination: string;
  address?: string | null;
  star_rating?: string | null;
  description?: string | null;
  amenities?: string[];
  is_active?: boolean;
};

export type HotelRoomTypePayload = {
  name: string;
  occupancy: number;
  description?: string | null;
};

export type HotelRatePayload = {
  starts_on: string;
  ends_on: string;
  currency: string;
  base_rate: string;
  markup_percent: string;
  availability?: number | null;
};

export type HotelImagePayload = {
  url: string;
  alt_text?: string | null;
  position?: number;
};

export type HotelAvailabilityPayload = {
  date: string;
  available_rooms: number;
  stop_sell?: boolean;
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers
    }
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function listHotels(params: URLSearchParams) {
  return request<HotelListResponse>(`/api/v1/hotels?${params.toString()}`);
}

export function getHotel(id: string) {
  return request<HotelProfile>(`/api/v1/hotels/${id}`);
}

export function createHotel(payload: HotelPayload) {
  return request<Hotel>("/api/v1/hotels", { method: "POST", body: JSON.stringify(payload) });
}

export function updateHotel(id: string, payload: HotelPayload) {
  return request<Hotel>(`/api/v1/hotels/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function deleteHotel(id: string) {
  return request<void>(`/api/v1/hotels/${id}`, { method: "DELETE" });
}

export function createRoomType(hotelId: string, payload: HotelRoomTypePayload) {
  return request<HotelRoomType>(`/api/v1/hotels/${hotelId}/room-types`, { method: "POST", body: JSON.stringify(payload) });
}

export function deleteRoomType(hotelId: string, roomTypeId: string) {
  return request<void>(`/api/v1/hotels/${hotelId}/room-types/${roomTypeId}`, { method: "DELETE" });
}

export function createHotelRate(hotelId: string, roomTypeId: string, payload: HotelRatePayload) {
  return request<HotelSeasonalRate>(`/api/v1/hotels/${hotelId}/room-types/${roomTypeId}/rates`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function deleteHotelRate(hotelId: string, roomTypeId: string, rateId: string) {
  return request<void>(`/api/v1/hotels/${hotelId}/room-types/${roomTypeId}/rates/${rateId}`, { method: "DELETE" });
}

export function createHotelImage(hotelId: string, payload: HotelImagePayload) {
  return request<HotelImage>(`/api/v1/hotels/${hotelId}/images`, { method: "POST", body: JSON.stringify(payload) });
}

export function deleteHotelImage(hotelId: string, imageId: string) {
  return request<void>(`/api/v1/hotels/${hotelId}/images/${imageId}`, { method: "DELETE" });
}

export function createHotelAvailability(hotelId: string, roomTypeId: string, payload: HotelAvailabilityPayload) {
  return request<HotelAvailability>(`/api/v1/hotels/${hotelId}/room-types/${roomTypeId}/availability`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function deleteHotelAvailability(hotelId: string, roomTypeId: string, availabilityId: string) {
  return request<void>(`/api/v1/hotels/${hotelId}/room-types/${roomTypeId}/availability/${availabilityId}`, { method: "DELETE" });
}
