import { TripsClient } from "@/components/trips/trips-client";
import { RoleGate } from "@/components/role-gate";

export default function TripsPage() {
  return <RoleGate allow={["super_admin", "agency_admin", "sales_executive", "operations"]}><TripsClient /></RoleGate>;
}
