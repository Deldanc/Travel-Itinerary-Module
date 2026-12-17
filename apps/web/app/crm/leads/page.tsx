import { LeadsClient } from "@/components/leads/leads-client";
import { RoleGate } from "@/components/role-gate";

export default function LeadsPage() {
  return <RoleGate allow={["super_admin", "agency_admin", "sales_executive"]}><LeadsClient /></RoleGate>;
}
