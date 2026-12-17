import { SuppliersClient } from "@/components/suppliers/suppliers-client";
import { RoleGate } from "@/components/role-gate";

export default function SuppliersPage() {
  return <RoleGate allow={["super_admin", "agency_admin", "operations"]}><SuppliersClient /></RoleGate>;
}
