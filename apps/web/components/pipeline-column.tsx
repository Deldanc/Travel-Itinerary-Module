type Lead = {
  name: string;
  destination: string;
  value: string;
};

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
          <article key={lead.name} className="rounded-md border border-border bg-card p-3">
            <div className="font-medium">{lead.name}</div>
            <div className="mt-1 text-sm text-muted-foreground">{lead.destination}</div>
            <div className="mt-3 text-sm font-medium">{lead.value}</div>
          </article>
        ))}
      </div>
    </section>
  );
}
