import { CustomerProfileClient } from "@/components/customers/customer-profile-client";

type CustomerProfilePageProps = {
  params: Promise<{ id: string }>;
};

export default async function CustomerProfilePage({ params }: CustomerProfilePageProps) {
  const { id } = await params;
  return <CustomerProfileClient customerId={id} />;
}
