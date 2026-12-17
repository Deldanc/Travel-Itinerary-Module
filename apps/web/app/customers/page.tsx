import { CustomersClient } from "@/components/customers/customers-client";
import { RoleGate } from "@/components/role-gate";

export default function CustomersPage() {
  return <RoleGate allow={["super_admin", "agency_admin", "sales_executive"]}><CustomersClient /></RoleGate>;
}
