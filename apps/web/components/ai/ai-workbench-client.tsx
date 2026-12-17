"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, CalendarDays, Copy, FileText, Languages, Loader2, ReceiptText, Sparkles, TrendingUp, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { askCopilot, extractLead, parseAndCreateLead, type LeadExtractionResult } from "@/lib/ai";
import { generateAIItinerary } from "@/lib/itineraries";
import { cn } from "@/lib/utils";

type ToolKey = "itinerary" | "quote" | "email" | "inquiry" | "invoice" | "profit";

const tools: Array<{ key: ToolKey; title: string; description: string; icon: LucideIcon }> = [
  { key: "itinerary", title: "Generate Itinerary", description: "Create a real editable Ladakh trip draft with hotels, activities, transfers, and costs.", icon: Sparkles },
  { key: "quote", title: "Generate Quote", description: "Prepare quote structure, inclusions, exclusions, markup, GST, and next action for a trip.", icon: FileText },
  { key: "email", title: "Rewrite Email", description: "Turn rough customer messages into clear professional WhatsApp/email text.", icon: Languages },
  { key: "inquiry", title: "Summarize Inquiry", description: "Extract destination, dates, budget, people, preferences, confidence, and optionally create a lead.", icon: Bot },
  { key: "invoice", title: "Invoice OCR", description: "Paste invoice text and extract supplier, GST, due date, line items, and accounting notes.", icon: ReceiptText },
  { key: "profit", title: "Profit Calculator", description: "Live INR margin, GST, discount, selling price, and profit calculation.", icon: TrendingUp }
];

const today = new Date();
const defaultStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7);
const defaultEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 12);

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function inr(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number.isFinite(value) ? value : 0);
}

export function AIWorkbenchClient() {
  const router = useRouter();
  const [activeTool, setActiveTool] = useState<ToolKey>("itinerary");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [leadResult, setLeadResult] = useState<LeadExtractionResult | null>(null);
  const [createdLeadId, setCreatedLeadId] = useState<string | null>(null);

  const [itineraryForm, setItineraryForm] = useState({
    destination: "Ladakh",
    budget_amount: "80000",
    start_date: isoDate(defaultStart),
    end_date: isoDate(defaultEnd),
    traveler_count: "2",
    travel_style: "balanced",
    accommodation_category: "3_star",
    meal_plan: "MAP",
    guide_required: "false",
    vehicle_type: "innova"
  });
  const [quotePrompt, setQuotePrompt] = useState("Create a Ladakh quotation for 2 adults, 5 nights, 3 star hotels, Innova, MAP meal plan, with GST and component-wise price breakup.");
  const [emailPrompt, setEmailPrompt] = useState("Hi, your Ladakh quote is ready. Please check and confirm soon.");
  const [inquiryText, setInquiryText] = useState("Need Ladakh trip for 4 people in July under 1 lakh, 3 star hotels, Nubra and Pangong included.");
  const [invoiceText, setInvoiceText] = useState("Supplier: Hotel Glacier View. Invoice date 12 July 2026. GST 5%. Room charges INR 42000. Due date 20 July 2026.");
  const [profitForm, setProfitForm] = useState({ cost: "64000", hotelMarkup: "10", transportMarkup: "8", activityMarkup: "10", gst: "5", discount: "0" });

  const profit = useMemo(() => {
    const cost = Number(profitForm.cost) || 0;
    const weightedMarkup = ((Number(profitForm.hotelMarkup) || 0) + (Number(profitForm.transportMarkup) || 0) + (Number(profitForm.activityMarkup) || 0)) / 3;
    const markupAmount = Math.round(cost * (weightedMarkup / 100));
    const taxable = cost + markupAmount;
    const gstAmount = Math.round(taxable * ((Number(profitForm.gst) || 0) / 100));
    const discount = Number(profitForm.discount) || 0;
    const selling = Math.max(0, taxable + gstAmount - discount);
    return { cost, markupAmount, gstAmount, discount, selling, profit: selling - gstAmount - cost };
  }, [profitForm]);

  async function runItinerary() {
    setLoading(true);
    setError(null);
    setOutput(null);
    try {
      const start = new Date(itineraryForm.start_date);
      const end = new Date(itineraryForm.end_date);
      const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
      const result = await generateAIItinerary({
        destination: itineraryForm.destination,
        budget_amount: itineraryForm.budget_amount,
        budget_currency: "INR",
        start_date: itineraryForm.start_date,
        end_date: itineraryForm.end_date,
        traveler_count: Number(itineraryForm.traveler_count) || 1,
        travel_style: itineraryForm.travel_style,
        days,
        nights: Math.max(0, days - 1),
        accommodation_category: itineraryForm.accommodation_category as "3_star" | "4_star" | "5_star",
        meal_plan: itineraryForm.meal_plan as "EP" | "CP" | "MAP" | "AP",
        guide_required: itineraryForm.guide_required === "true",
        vehicle_type: itineraryForm.vehicle_type as "innova" | "crysta" | "xylo" | "ertiga" | "eeco_van" | "tempo_traveller" | "force_urbania"
      });
      setOutput(`Created ${result.itinerary.title}. It has ${result.itinerary.days.length} editable day(s), INR costs, and saved services.`);
      router.push(`/trips/${result.itinerary.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Itinerary generation failed");
    } finally {
      setLoading(false);
    }
  }

  async function runCopilotTask(prompt: string) {
    setLoading(true);
    setError(null);
    setOutput(null);
    try {
      const response = await askCopilot(prompt);
      setOutput(response.answer);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI task failed");
    } finally {
      setLoading(false);
    }
  }

  async function runExtractLead(create = false) {
    setLoading(true);
    setError(null);
    setLeadResult(null);
    setCreatedLeadId(null);
    setOutput(null);
    try {
      if (create) {
        const response = await parseAndCreateLead(inquiryText);
        setLeadResult(response.extracted);
        setCreatedLeadId(response.lead.id);
        setOutput(`Lead created: ${response.lead.full_name}. Stage: ${response.lead.stage}.`);
      } else {
        const response = await extractLead(inquiryText);
        setLeadResult(response);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lead parsing failed");
    } finally {
      setLoading(false);
    }
  }

  async function copyOutput() {
    if (!output) return;
    await navigator.clipboard.writeText(output);
  }

  return (
    <main className="min-h-screen bg-[#eef3f8] p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="rounded-3xl bg-slate-950 p-6 text-white sm:p-8">
          <p className="text-sm text-blue-200">Voyage AI Copilot</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">AI Workbench</h1>
          <p className="mt-3 max-w-2xl text-white/70">Run useful AI actions directly: create itineraries, parse enquiries, draft messages, extract invoices, and calculate INR profitability.</p>
        </div>

        <section className="grid gap-3 md:grid-cols-3">
          {tools.map(({ key, title, description, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setActiveTool(key);
                setError(null);
                setOutput(null);
              }}
              className={cn("rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300", activeTool === key ? "border-blue-500 ring-2 ring-blue-100" : "border-white/70")}
            >
              <Icon className="h-6 w-6 text-blue-600" />
              <h2 className="mt-4 font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
            </button>
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            {activeTool === "itinerary" ? (
              <div className="space-y-4">
                <ToolHeader icon={CalendarDays} title="Generate Editable Ladakh Itinerary" description="This creates a saved trip workspace, not just text. You can edit days, hotels, transport, activities, and quote after generation." />
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Destination"><Input value={itineraryForm.destination} onChange={(event) => setItineraryForm((form) => ({ ...form, destination: event.target.value }))} /></Field>
                  <Field label="Budget"><Input type="number" min="1" value={itineraryForm.budget_amount} onChange={(event) => setItineraryForm((form) => ({ ...form, budget_amount: event.target.value }))} /></Field>
                  <Field label="Start date"><Input type="date" value={itineraryForm.start_date} onChange={(event) => setItineraryForm((form) => ({ ...form, start_date: event.target.value }))} /></Field>
                  <Field label="End date"><Input type="date" value={itineraryForm.end_date} onChange={(event) => setItineraryForm((form) => ({ ...form, end_date: event.target.value }))} /></Field>
                  <Field label="Travelers"><Input type="number" min="1" value={itineraryForm.traveler_count} onChange={(event) => setItineraryForm((form) => ({ ...form, traveler_count: event.target.value }))} /></Field>
                  <Field label="Style">
                    <select className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={itineraryForm.travel_style} onChange={(event) => setItineraryForm((form) => ({ ...form, travel_style: event.target.value }))}>
                      <option value="balanced">Balanced</option>
                      <option value="family">Family</option>
                      <option value="luxury">Luxury</option>
                      <option value="adventure">Adventure</option>
                    </select>
                  </Field>
                  <Field label="Hotel category">
                    <select className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={itineraryForm.accommodation_category} onChange={(event) => setItineraryForm((form) => ({ ...form, accommodation_category: event.target.value }))}>
                      <option value="3_star">3 star</option>
                      <option value="4_star">4 star</option>
                      <option value="5_star">5 star</option>
                    </select>
                  </Field>
                  <Field label="Meal plan">
                    <select className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={itineraryForm.meal_plan} onChange={(event) => setItineraryForm((form) => ({ ...form, meal_plan: event.target.value }))}>
                      <option value="EP">EP - room only</option>
                      <option value="CP">CP - breakfast</option>
                      <option value="MAP">MAP - breakfast + dinner</option>
                      <option value="AP">AP - all meals</option>
                    </select>
                  </Field>
                  <Field label="Guide">
                    <select className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={itineraryForm.guide_required} onChange={(event) => setItineraryForm((form) => ({ ...form, guide_required: event.target.value }))}>
                      <option value="false">Not required</option>
                      <option value="true">Required</option>
                    </select>
                  </Field>
                  <Field label="Vehicle">
                    <select className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={itineraryForm.vehicle_type} onChange={(event) => setItineraryForm((form) => ({ ...form, vehicle_type: event.target.value }))}>
                      <option value="innova">Innova</option>
                      <option value="crysta">Innova Crysta</option>
                      <option value="xylo">Xylo</option>
                      <option value="ertiga">Ertiga</option>
                      <option value="eeco_van">Eeco van</option>
                      <option value="tempo_traveller">Tempo Traveller</option>
                      <option value="force_urbania">Force Urbania</option>
                    </select>
                  </Field>
                </div>
                <Button type="button" onClick={() => void runItinerary()} disabled={loading}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Generate and open trip</Button>
              </div>
            ) : null}

            {activeTool === "quote" ? (
              <TextTask title="Generate Quote Plan" description="Use this when you need quote wording, inclusions, exclusions, pricing checklist, or next steps before saving the actual quote in a trip workspace." value={quotePrompt} onChange={setQuotePrompt} button="Prepare quote" onRun={() => runCopilotTask(`Prepare a professional INR travel quotation plan. Include package overview, hotels, transport, inclusions, exclusions, GST/markup notes, payment terms, and next action. Details: ${quotePrompt}`)} />
            ) : null}

            {activeTool === "email" ? (
              <TextTask title="Rewrite Email / WhatsApp" description="Paste a rough message. The output is customer-ready text you can copy into WhatsApp or email." value={emailPrompt} onChange={setEmailPrompt} button="Rewrite message" onRun={() => runCopilotTask(`Rewrite this travel agency customer message professionally, warmly, and clearly. Keep it concise and actionable:\n\n${emailPrompt}`)} />
            ) : null}

            {activeTool === "inquiry" ? (
              <div className="space-y-4">
                <ToolHeader icon={Bot} title="Summarize Inquiry" description="Extract the useful fields first. Use Create lead only when the extraction looks right." />
                <Textarea value={inquiryText} onChange={(event) => setInquiryText(event.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" onClick={() => void runExtractLead(false)} disabled={loading}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Extract fields</Button>
                  <Button type="button" variant="outline" onClick={() => void runExtractLead(true)} disabled={loading}>Create lead</Button>
                  {createdLeadId ? <Link className="inline-flex h-10 items-center rounded-md border border-slate-200 px-4 text-sm font-medium hover:bg-slate-50" href="/crm/leads">Open CRM leads</Link> : null}
                </div>
                {leadResult ? <LeadResult result={leadResult} /> : null}
              </div>
            ) : null}

            {activeTool === "invoice" ? (
              <TextTask title="Invoice Text Extractor" description="Paste invoice text or OCR text. The AI returns accounting fields, GST treatment, due date, and what to verify before saving." value={invoiceText} onChange={setInvoiceText} button="Extract invoice data" onRun={() => runCopilotTask(`Extract structured accounting data from this invoice text. Return supplier/customer, invoice date, due date, GST/tax, line items, total, currency INR, booking/trip reference if present, and verification warnings:\n\n${invoiceText}`)} />
            ) : null}

            {activeTool === "profit" ? (
              <div className="space-y-4">
                <ToolHeader icon={TrendingUp} title="Profit Calculator" description="Live INR estimate for net cost, component margins, GST, discount, final selling price, and profit." />
                <div className="grid gap-3 md:grid-cols-3">
                  <Field label="Net supplier cost"><Input type="number" value={profitForm.cost} onChange={(event) => setProfitForm((form) => ({ ...form, cost: event.target.value }))} /></Field>
                  <Field label="Hotel margin %"><Input type="number" value={profitForm.hotelMarkup} onChange={(event) => setProfitForm((form) => ({ ...form, hotelMarkup: event.target.value }))} /></Field>
                  <Field label="Transport margin %"><Input type="number" value={profitForm.transportMarkup} onChange={(event) => setProfitForm((form) => ({ ...form, transportMarkup: event.target.value }))} /></Field>
                  <Field label="Activities/meals margin %"><Input type="number" value={profitForm.activityMarkup} onChange={(event) => setProfitForm((form) => ({ ...form, activityMarkup: event.target.value }))} /></Field>
                  <Field label="GST %"><Input type="number" value={profitForm.gst} onChange={(event) => setProfitForm((form) => ({ ...form, gst: event.target.value }))} /></Field>
                  <Field label="Discount"><Input type="number" value={profitForm.discount} onChange={(event) => setProfitForm((form) => ({ ...form, discount: event.target.value }))} /></Field>
                </div>
                <div className="grid gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4 sm:grid-cols-5">
                  <Metric label="Net" value={inr(profit.cost)} />
                  <Metric label="Margin" value={inr(profit.markupAmount)} />
                  <Metric label="GST" value={inr(profit.gstAmount)} />
                  <Metric label="Discount" value={inr(profit.discount)} />
                  <Metric label="Final selling" value={inr(profit.selling)} strong />
                </div>
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-900">Estimated profit after GST and before operating overhead: <span className="font-semibold">{inr(profit.profit)}</span></div>
              </div>
            ) : null}
          </div>

          <aside className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Result</h2>
                <p className="text-sm text-slate-500">Outputs appear here and can be copied or opened.</p>
              </div>
              {output ? <Button type="button" variant="outline" size="sm" onClick={() => void copyOutput()}><Copy className="h-4 w-4" /> Copy</Button> : null}
            </div>
            {error ? <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}
            {output ? <div className="mt-4 whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">{output}</div> : null}
            {!output && !error ? <div className="mt-4 rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">Choose a tool, fill the fields, and run the action. It will not randomly dump you into CRM.</div> : null}
          </aside>
        </section>
      </div>
    </main>
  );
}

function ToolHeader({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="flex gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon className="h-5 w-5" /></div>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm leading-6 text-slate-500">{description}</p>
      </div>
    </div>
  );
}

function TextTask({ title, description, value, onChange, button, onRun }: { title: string; description: string; value: string; onChange: (value: string) => void; button: string; onRun: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-4">
      <ToolHeader icon={FileText} title={title} description={description} />
      <Textarea value={value} onChange={(event) => onChange(event.target.value)} />
      <Button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onRun();
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {button}
      </Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Label className="grid gap-1.5 text-sm font-medium text-slate-700">
      {label}
      {children}
    </Label>
  );
}

function LeadResult({ result }: { result: LeadExtractionResult }) {
  const rows = [
    ["Name", result.full_name ?? "Not provided"],
    ["Destination", result.destination ?? "Not found"],
    ["Dates", result.travel_start_date && result.travel_end_date ? `${result.travel_start_date} to ${result.travel_end_date}` : "Not found"],
    ["Budget", result.budget_amount ? `${result.budget_currency} ${result.budget_amount}` : "Not found"],
    ["Travelers", result.traveler_count?.toString() ?? "Not found"],
    ["Style", result.travel_style ?? "Not found"],
    ["Confidence", result.confidence]
  ];
  return (
    <div className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="rounded-xl bg-white p-3">
          <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
          <p className="mt-1 font-medium text-slate-900">{value}</p>
        </div>
      ))}
    </div>
  );
}

function Metric({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className={cn("mt-1 text-lg", strong ? "font-semibold text-blue-700" : "font-medium text-slate-900")}>{value}</p>
    </div>
  );
}
