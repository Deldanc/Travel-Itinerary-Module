import type { Lead } from "@/lib/leads";

type PipelineColumnProps = {
  title: string;
  leads: Lead[];
};

export function PipelineColumn({ title, leads }: PipelineColumnProps) {
  return (
    <section className="min-h-64 rounded-lg border border-border bg-muted/30 p-3">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium">{title}</h3>
        <span className="rounded-full bg-background px-2 py-0.5 text-xs text-muted-foreground">{leads.length}</span>
      </div>
      <div className="space-y-2">
        {leads.map((lead) => (
          <article key={lead.id} className="rounded-md border border-border bg-card p-3">
            <div className="font-medium">{lead.full_name}</div>
            <div className="mt-1 text-sm text-muted-foreground">{lead.destination ?? "Destination pending"}</div>
            <div className="mt-3 text-sm font-medium">
              {lead.budget_amount ? `${lead.budget_currency} ${lead.budget_amount}` : "Budget pending"}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
