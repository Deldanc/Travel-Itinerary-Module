import { SupplierProfileClient } from "@/components/suppliers/supplier-profile-client";

type SupplierProfilePageProps = {
  params: Promise<{ id: string }>;
};

export default async function SupplierProfilePage({ params }: SupplierProfilePageProps) {
  const { id } = await params;
  return <SupplierProfileClient supplierId={id} />;
}
