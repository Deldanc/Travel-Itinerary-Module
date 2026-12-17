import { RoleGate } from "@/components/role-gate";
import { TripWorkspaceClient } from "@/components/trips/trip-workspace-client";

type TripWorkspacePageProps = {
  params: Promise<{ id: string }>;
};

export default async function TripWorkspacePage({ params }: TripWorkspacePageProps) {
  const { id } = await params;
  return <RoleGate allow={["super_admin", "agency_admin", "sales_executive", "operations"]}><TripWorkspaceClient tripId={id} /></RoleGate>;
}
