export type Customer = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  age: number | null;
  gender: string | null;
  address: string | null;
  nationality: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  preferences: Record<string, unknown>;
  date_of_birth: string | null;
  passport_number: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
};

export type CustomerDocument = {
  id: string;
  customer_id: string;
  document_type: string;
  storage_key: string;
  file_name: string;
  expires_at: string | null;
  parsed_data: Record<string, unknown>;
  created_at: string;
};

export type CustomerNote = {
  id: string;
  customer_id: string;
  author_user_id: string | null;
  body: string;
  created_at: string;
};

export type CustomerProfile = Customer & {
  documents: CustomerDocument[];
  notes: CustomerNote[];
};

export type CustomerListResponse = {
  items: Customer[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type CustomerPayload = {
  full_name: string;
  email?: string | null;
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  address?: string | null;
  nationality?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  preferences?: Record<string, unknown>;
  date_of_birth?: string | null;
  passport_number?: string | null;
  tags?: string[];
};

export type CustomerDocumentPayload = {
  document_type: string;
  storage_key: string;
  file_name: string;
  expires_at?: string | null;
  parsed_data?: Record<string, unknown>;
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

export function listCustomers(params: URLSearchParams) {
  return request<CustomerListResponse>(`/api/v1/customers?${params.toString()}`);
}

export function getCustomer(id: string) {
  return request<CustomerProfile>(`/api/v1/customers/${id}`);
}

export function createCustomer(payload: CustomerPayload) {
  return request<Customer>("/api/v1/customers", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateCustomer(id: string, payload: CustomerPayload) {
  return request<Customer>(`/api/v1/customers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function deleteCustomer(id: string) {
  return request<void>(`/api/v1/customers/${id}`, {
    method: "DELETE"
  });
}

export function createCustomerDocument(customerId: string, payload: CustomerDocumentPayload) {
  return request<CustomerDocument>(`/api/v1/customers/${customerId}/documents`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function deleteCustomerDocument(customerId: string, documentId: string) {
  return request<void>(`/api/v1/customers/${customerId}/documents/${documentId}`, {
    method: "DELETE"
  });
}

export function createCustomerNote(customerId: string, body: string) {
  return request<CustomerNote>(`/api/v1/customers/${customerId}/notes`, {
    method: "POST",
    body: JSON.stringify({ body })
  });
}

export function deleteCustomerNote(customerId: string, noteId: string) {
  return request<void>(`/api/v1/customers/${customerId}/notes/${noteId}`, {
    method: "DELETE"
  });
}
