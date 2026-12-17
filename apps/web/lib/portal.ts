export type PortalItineraryItem = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  starts_at: string | null;
  ends_at: string | null;
  voucher_url: string;
};

export type PortalItineraryDay = {
  id: string;
  day_number: number;
  title: string | null;
  date: string | null;
  items: PortalItineraryItem[];
};

export type PortalItinerary = {
  id: string;
  title: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  traveler_count: number;
  status: string;
  vouchers_download_url: string;
  days: PortalItineraryDay[];
};

export type PortalCustomer = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
};

export type PortalInvoice = {
  id: string;
  invoice_number: string;
  status: string;
  currency: string;
  total_amount: string;
  amount_paid: string;
  balance_due: string;
  due_at: string | null;
  stripe_checkout_url: string | null;
};

export type PortalPaymentStatus = {
  currency: string;
  total_amount: string;
  amount_paid: string;
  balance_due: string;
  status: string;
  invoices: PortalInvoice[];
};

export type PortalDocument = {
  id: string;
  document_type: string;
  file_name: string;
  expires_at: string | null;
  download_url: string;
};

export type PortalMessage = {
  id: string;
  sender_type: "customer" | "agent" | "system";
  sender_name: string;
  body: string;
  is_read: boolean;
  created_at: string;
};

export type CustomerPortal = {
  booking_id: string;
  customer: PortalCustomer | null;
  itinerary: PortalItinerary;
  payment_status: PortalPaymentStatus;
  documents: PortalDocument[];
  messages: PortalMessage[];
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

  return response.json() as Promise<T>;
}

export function portalAssetUrl(path: string) {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return `${baseUrl}${path}`;
}

export function getCustomerPortal(bookingId: string) {
  return request<CustomerPortal>(`/api/v1/portal/trips/${bookingId}`);
}

export function sendPortalMessage(bookingId: string, body: string, senderName?: string | null) {
  return request<PortalMessage>(`/api/v1/portal/trips/${bookingId}/messages`, {
    method: "POST",
    body: JSON.stringify({ body, sender_name: senderName || null })
  });
}
