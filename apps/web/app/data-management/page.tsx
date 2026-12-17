import { DataManagementClient } from "@/components/data-management/data-management-client";
import { RoleGate } from "@/components/role-gate";

export default function DataManagementPage() {
  return <RoleGate allow={["super_admin", "agency_admin"]}><DataManagementClient /></RoleGate>;
}
