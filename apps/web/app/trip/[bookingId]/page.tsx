import { CustomerPortalClient } from "@/components/portal/customer-portal-client";

type TripPortalPageProps = {
  params: Promise<{ bookingId: string }>;
};

export default async function TripPortalPage({ params }: TripPortalPageProps) {
  const { bookingId } = await params;
  return <CustomerPortalClient bookingId={bookingId} />;
}
