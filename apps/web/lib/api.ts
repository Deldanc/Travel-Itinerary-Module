export type ApiHealth = {
  status: string;
  service: string;
};

export async function getApiHealth(): Promise<ApiHealth | null> {
  const baseUrl = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

  try {
    const response = await fetch(`${baseUrl}/api/v1/health`, {
      cache: "no-store"
    });

    if (!response.ok) {
      return null;
    }

    return response.json() as Promise<ApiHealth>;
  } catch {
    return null;
  }
}
