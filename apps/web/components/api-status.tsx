import { CircleCheck, CircleOff } from "lucide-react";

import { getApiHealth } from "@/lib/api";

export async function ApiStatus() {
  const health = await getApiHealth();

  if (!health) {
    return (
      <div className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
        <CircleOff className="h-4 w-4 text-amber-500" />
        API offline
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
      <CircleCheck className="h-4 w-4 text-emerald-500" />
      {health.service} {health.status}
    </div>
  );
}
