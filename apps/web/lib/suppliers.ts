export const supplierTypes = ["hotel", "activity", "transport", "guide", "restaurant", "other"] as const;
export const ledgerEntryTypes = ["debit", "credit"] as const;

export type SupplierType = (typeof supplierTypes)[number];
export type LedgerEntryType = (typeof ledgerEntryTypes)[number];

export type Supplier = {
  id: string;
  type: SupplierType;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  destination: string | null;
  payment_terms: string | null;
  tax_id: string | null;
  is_active: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type SupplierContact = {
  id: string;
  supplier_id: string;
  full_name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  is_primary: boolean;
  created_at: string;
};

export type SupplierLedgerEntry = {
  id: string;
  supplier_id: string;
  entry_type: LedgerEntryType;
  amount: string;
  currency: string;
  memo: string | null;
  reference: string | null;
  posted_at: string;
  created_at: string;
};

export type SupplierProfile = Supplier & {
  contacts: SupplierContact[];
  ledger_entries: SupplierLedgerEntry[];
  ledger_balance: string;
};

export type SupplierListResponse = {
  items: Supplier[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type SupplierPayload = {
  type: SupplierType;
  name: string;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  destination?: string | null;
  payment_terms?: string | null;
  tax_id?: string | null;
  is_active?: boolean;
  metadata?: Record<string, unknown>;
};

export type SupplierContactPayload = {
  full_name: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  is_primary?: boolean;
};

export type SupplierLedgerPayload = {
  entry_type: LedgerEntryType;
  amount: string;
  currency?: string;
  memo?: string | null;
  reference?: string | null;
  posted_at?: string | null;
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

export function listSuppliers(params: URLSearchParams) {
  return request<SupplierListResponse>(`/api/v1/suppliers?${params.toString()}`);
}

export function getSupplier(id: string) {
  return request<SupplierProfile>(`/api/v1/suppliers/${id}`);
}

export function createSupplier(payload: SupplierPayload) {
  return request<Supplier>("/api/v1/suppliers", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateSupplier(id: string, payload: SupplierPayload) {
  return request<Supplier>(`/api/v1/suppliers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function deleteSupplier(id: string) {
  return request<void>(`/api/v1/suppliers/${id}`, {
    method: "DELETE"
  });
}

export function createSupplierContact(supplierId: string, payload: SupplierContactPayload) {
  return request<SupplierContact>(`/api/v1/suppliers/${supplierId}/contacts`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function deleteSupplierContact(supplierId: string, contactId: string) {
  return request<void>(`/api/v1/suppliers/${supplierId}/contacts/${contactId}`, {
    method: "DELETE"
  });
}

export function createSupplierLedgerEntry(supplierId: string, payload: SupplierLedgerPayload) {
  return request<SupplierLedgerEntry>(`/api/v1/suppliers/${supplierId}/ledger`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function deleteSupplierLedgerEntry(supplierId: string, entryId: string) {
  return request<void>(`/api/v1/suppliers/${supplierId}/ledger/${entryId}`, {
    method: "DELETE"
  });
}
