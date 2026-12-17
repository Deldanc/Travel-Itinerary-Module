import { QuotationsClient } from "@/components/quotations/quotations-client";
import { RoleGate } from "@/components/role-gate";

export default function QuotationsPage() {
  return <RoleGate allow={["super_admin", "agency_admin", "sales_executive", "finance"]}><QuotationsClient /></RoleGate>;
}
