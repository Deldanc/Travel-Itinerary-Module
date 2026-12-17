import Link from "next/link";
import { CreditCard, Download, Hotel, LifeBuoy, MessageCircle, Plane } from "lucide-react";
import type { ComponentType } from "react";

type PortalItem = {
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
};

const portalItems: PortalItem[] = [
  { title: "Upcoming Trip", description: "Bali honeymoon • 6 days", icon: Plane },
  { title: "Download Voucher", description: "Hotel and activity vouchers", icon: Download },
  { title: "Payment Status", description: "60% paid • Balance due", icon: CreditCard },
  { title: "Hotel", description: "Ocean View Villa confirmed", icon: Hotel },
  { title: "Support Chat", description: "Chat with your agent", icon: MessageCircle },
  { title: "Emergency Contact", description: "24/7 travel support", icon: LifeBuoy }
];

export default function CustomerPortalPreviewPage() {
  return (
    <main className="min-h-screen bg-[#eef3f8] p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-3xl bg-white p-8 shadow-sm">
          <p className="text-sm text-blue-700">Customer Portal Preview</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Traveler trip dashboard</h1>
          <p className="mt-3 text-slate-500">A responsive customer-facing portal for itinerary, vouchers, payments, documents, and chat.</p>
        </div>
        <section className="grid gap-4 md:grid-cols-3">
          {portalItems.map(({ title, description, icon: Icon }) => (
            <div key={title} className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm">
              <Icon className="h-6 w-6 text-blue-600" />
              <h2 className="mt-4 font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-slate-500">{description}</p>
            </div>
          ))}
        </section>
        <Link href="/trip/demo" className="inline-flex rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white">
          Open sample trip route
        </Link>
      </div>
    </main>
  );
}
