import { apiRequest } from "@/lib/api-client";

export const leadStages = [
  "new",
  "contacted",
  "follow_up",
  "quotation_sent",
  "negotiation",
  "confirmed",
  "completed",
  "won",
  "lost"
] as const;

export type LeadStage = (typeof leadStages)[number];

export type Lead = {
  id: string;
  source_id: string | null;
  assigned_to_user_id: string | null;
  customer_id: string | null;
  stage: LeadStage;
  full_name: string;
  email: string | null;
  phone: string | null;
  destination: string | null;
  travel_start_date: string | null;
  travel_end_date: string | null;
  budget_amount: string | null;
  budget_currency: string;
  traveler_count: number;
  days: number | null;
  adults: number;
  children: number;
  travel_style: string | null;
  comments: string | null;
  raw_message: string | null;
  ai_confidence: string | null;
  created_at: string;
  updated_at: string;
};

export type LeadListResponse = {
  items: Lead[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type LeadPayload = {
  full_name: string;
  email?: string | null;
  phone?: string | null;
  destination?: string | null;
  travel_start_date?: string | null;
  travel_end_date?: string | null;
  budget_amount?: string | null;
  budget_currency?: string;
  traveler_count?: number;
  days?: number | null;
  adults?: number;
  children?: number;
  travel_style?: string | null;
  comments?: string | null;
  raw_message?: string | null;
  source_id?: string | null;
};

export type LeadSource = {
  id: string;
  name: string;
  channel: string;
  created_at: string;
};

export type LeadSourceSummary = {
  source_id: string | null;
  name: string;
  channel: string;
  query_count: number;
  won_count: number;
  latest_query_at: string | null;
};

export type PackageSuggestion = {
  id: string;
  title: string;
  destination: string;
  days: number;
  nights: number;
  traveler_count: number;
  status: string;
  match_reason: string;
};

export type AILeadExtraction = {
  full_name: string | null;
  destination: string | null;
  travel_start_date: string | null;
  travel_end_date: string | null;
  budget_amount: string | null;
  budget_currency: string;
  traveler_count: number | null;
  travel_style: string | null;
  confidence: string;
};

export type AILeadParseResult = {
  extracted: AILeadExtraction;
  lead: Lead;
};

export function listLeads(params: URLSearchParams) {
  return apiRequest<LeadListResponse>(`/api/v1/crm/leads?${params.toString()}`);
}

export function listLeadSources() {
  return apiRequest<LeadSource[]>("/api/v1/crm/lead-sources");
}

export function getLeadSourceSummary() {
  return apiRequest<LeadSourceSummary[]>("/api/v1/crm/lead-sources/summary");
}

export function getPackageSuggestions(params: URLSearchParams) {
  return apiRequest<PackageSuggestion[]>(`/api/v1/crm/package-suggestions?${params.toString()}`);
}

export function createLead(payload: LeadPayload) {
  return apiRequest<Lead>("/api/v1/crm/leads", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function parseAndCreateLead(message: string) {
  return apiRequest<AILeadParseResult>("/api/v1/ai/leads/parse-and-create", {
    method: "POST",
    body: JSON.stringify({ message, source: "manual" })
  });
}

export function updateLead(id: string, payload: LeadPayload) {
  return apiRequest<Lead>(`/api/v1/crm/leads/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function updateLeadStatus(id: string, stage: LeadStage) {
  return apiRequest<Lead>(`/api/v1/crm/leads/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ stage })
  });
}

export function deleteLead(id: string) {
  return apiRequest<void>(`/api/v1/crm/leads/${id}`, {
    method: "DELETE"
  });
}
