import { ItineraryBuilderClient } from "@/components/itineraries/itinerary-builder-client";

type ItineraryBuilderPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ItineraryBuilderPage({ params }: ItineraryBuilderPageProps) {
  const { id } = await params;
  return <ItineraryBuilderClient itineraryId={id} />;
}
