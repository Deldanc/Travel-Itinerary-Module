export type CopilotChatResponse = {
  answer: string;
  model: string;
};

export type LeadExtractionResult = {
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

export type LeadParseCreateResponse = {
  extracted: LeadExtractionResult;
  lead: {
    id: string;
    full_name: string;
    destination: string | null;
    stage: string;
  };
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("voyageos_token") : null;
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers
    },
  });

  if (!response.ok) {
    let messageText = "AI request failed";
    try {
      const body = (await response.json()) as { detail?: string };
      messageText = body.detail ?? messageText;
    } catch {
      messageText = await response.text();
    }
    throw new Error(messageText);
  }

  return response.json() as Promise<T>;
}

export async function askCopilot(message: string): Promise<CopilotChatResponse> {
  return request<CopilotChatResponse>("/api/v1/ai/chat", {
    method: "POST",
    body: JSON.stringify({ message })
  });
}

export async function extractLead(message: string, source = "ai_workbench"): Promise<LeadExtractionResult> {
  return request<LeadExtractionResult>("/api/v1/ai/leads/extract", {
    method: "POST",
    body: JSON.stringify({ message, source })
  });
}

export async function parseAndCreateLead(message: string, source = "ai_workbench"): Promise<LeadParseCreateResponse> {
  return request<LeadParseCreateResponse>("/api/v1/ai/leads/parse-and-create", {
    method: "POST",
    body: JSON.stringify({ message, source })
  });
}
