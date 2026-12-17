import { apiRequest, downloadApiBlob } from "@/lib/api-client";

export type QuotationPricingInput = {
  currency: string;
  hotel_markup_percent: string;
  transport_markup_percent: string;
  activity_markup_percent: string;
  default_markup_percent: string;
  gst_percent: string;
  discount_amount: string;
  inclusions?: string | null;
  exclusions?: string | null;
  terms?: string | null;
};

export type QuotationLineItem = {
  id?: string | null;
  itinerary_item_id: string | null;
  category: string;
  description: string;
  quantity: string;
  unit_price: string;
  markup_percent: string;
  markup_amount: string;
  tax_rate: string;
  tax_amount: string;
  line_total: string;
  position: number;
};

export type QuotationPreview = {
  itinerary_id: string;
  quote_number: string;
  currency: string;
  subtotal: string;
  markup_total: string;
  tax_total: string;
  discount_amount: string;
  grand_total: string;
  line_items: QuotationLineItem[];
};

export type Quotation = QuotationPreview & {
  id: string;
  lead_id: string | null;
  customer_id: string | null;
  hotel_markup_percent: string;
  transport_markup_percent: string;
  activity_markup_percent: string;
  default_markup_percent: string;
  gst_percent: string;
  inclusions: string | null;
  exclusions: string | null;
  terms: string | null;
  status: string;
  share_token: string | null;
  created_at: string;
  updated_at: string;
};

export type ShareLink = {
  share_token: string;
  share_url: string;
};

export function previewQuotationFromItinerary(itineraryId: string, payload: QuotationPricingInput) {
  return apiRequest<QuotationPreview>(`/api/v1/quotations/itineraries/${itineraryId}/preview`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function saveQuotationFromItinerary(itineraryId: string, payload: QuotationPricingInput) {
  return apiRequest<Quotation>(`/api/v1/quotations/itineraries/${itineraryId}`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listQuotations() {
  return apiRequest<Quotation[]>("/api/v1/quotations");
}

export function createQuotationShareLink(quotationId: string) {
  return apiRequest<ShareLink>(`/api/v1/quotations/${quotationId}/share`, {
    method: "POST"
  });
}

export function getSharedQuotation(token: string) {
  return apiRequest<Quotation>(`/api/v1/quotations/share/${token}`, { auth: false });
}

export function downloadQuotationPdf(quotationId: string, quoteNumber?: string, auth = true) {
  return downloadApiBlob(
    `/api/v1/quotations/${quotationId}/pdf`,
    `${quoteNumber ?? `quotation-${quotationId}`}.pdf`,
    { auth }
  );
}
