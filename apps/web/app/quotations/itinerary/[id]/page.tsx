import { QuotationBuilderClient } from "@/components/quotations/quotation-builder-client";

type QuotationBuilderPageProps = {
  params: Promise<{ id: string }>;
};

export default async function QuotationBuilderPage({ params }: QuotationBuilderPageProps) {
  const { id } = await params;
  return <QuotationBuilderClient itineraryId={id} />;
}
