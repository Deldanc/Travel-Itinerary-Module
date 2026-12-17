import { HotelsClient } from "@/components/hotels/hotels-client";
import { RoleGate } from "@/components/role-gate";

export default function HotelsPage() {
  return <RoleGate allow={["super_admin", "agency_admin", "operations"]}><HotelsClient /></RoleGate>;
}
