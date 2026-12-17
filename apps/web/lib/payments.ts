export const invoiceStatuses = ["draft", "issued", "partially_paid", "paid", "void", "overdue"] as const;
export const paymentMethods = ["cash", "bank_transfer", "card", "stripe", "other"] as const;

export type InvoiceStatus = (typeof invoiceStatuses)[number];
export type PaymentMethod = (typeof paymentMethods)[number];

export type InvoiceLineItem = {
  id: string;
  invoice_id: string;
  description: string;
  quantity: string;
  unit_price: string;
  tax_amount: string;
  line_total: string;
  position: number;
};

export type PaymentRecord = {
  id: string;
  invoice_id: string;
  customer_id: string | null;
  amount: string;
  currency: string;
  method: PaymentMethod;
  status: string;
  reference: string | null;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  received_at: string;
  created_at: string;
};

export type Invoice = {
  id: string;
  customer_id: string | null;
  quotation_id: string | null;
  invoice_number: string;
  status: InvoiceStatus;
  currency: string;
  subtotal: string;
  tax_total: string;
  discount_total: string;
  total_amount: string;
  amount_paid: string;
  balance_due: string;
  issued_at: string | null;
  due_at: string | null;
  notes: string | null;
  stripe_checkout_session_id: string | null;
  stripe_checkout_url: string | null;
  line_items: InvoiceLineItem[];
  payments: PaymentRecord[];
  created_at: string;
  updated_at: string;
};

export type InvoiceListResponse = {
  items: Invoice[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type PaymentsSummary = {
  invoice_count: number;
  outstanding_balance: string;
  total_invoiced: string;
  total_collected: string;
};

export type PaymentPayload = {
  amount: string;
  currency?: string;
  method: PaymentMethod;
  status?: string;
  reference?: string | null;
  received_at?: string | null;
};

export type InvoiceFromQuotationPayload = {
  due_at?: string | null;
  notes?: string | null;
  status?: InvoiceStatus;
};

export type StripeCheckout = {
  checkout_session_id: string;
  checkout_url: string;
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

export function listInvoices(params: URLSearchParams) {
  return request<InvoiceListResponse>(`/api/v1/payments?${params.toString()}`);
}

export function getPaymentsSummary() {
  return request<PaymentsSummary>("/api/v1/payments/summary");
}

export function getInvoice(invoiceId: string) {
  return request<Invoice>(`/api/v1/payments/${invoiceId}`);
}

export function createInvoiceFromQuotation(quotationId: string, payload: InvoiceFromQuotationPayload = {}) {
  return request<Invoice>(`/api/v1/payments/from-quotation/${quotationId}`, {
    method: "POST",
    body: JSON.stringify({ status: "issued", ...payload })
  });
}

export function recordInvoicePayment(invoiceId: string, payload: PaymentPayload) {
  return request<PaymentRecord>(`/api/v1/payments/${invoiceId}/payments`, {
    method: "POST",
    body: JSON.stringify({ status: "succeeded", ...payload })
  });
}

export function createStripeCheckout(invoiceId: string) {
  return request<StripeCheckout>(`/api/v1/payments/${invoiceId}/stripe-checkout`, {
    method: "POST",
    body: JSON.stringify({})
  });
}
