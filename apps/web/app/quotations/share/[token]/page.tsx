import { SharedQuotationClient } from "@/components/quotations/shared-quotation-client";

type SharedQuotationPageProps = {
  params: Promise<{ token: string }>;
};

export default async function SharedQuotationPage({ params }: SharedQuotationPageProps) {
  const { token } = await params;
  return <SharedQuotationClient token={token} />;
}
