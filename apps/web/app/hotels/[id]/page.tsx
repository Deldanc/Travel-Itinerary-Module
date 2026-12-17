import { HotelProfileClient } from "@/components/hotels/hotel-profile-client";

type HotelProfilePageProps = {
  params: Promise<{ id: string }>;
};

export default async function HotelProfilePage({ params }: HotelProfilePageProps) {
  const { id } = await params;
  return <HotelProfileClient hotelId={id} />;
}
