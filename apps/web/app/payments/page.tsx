import { PaymentsClient } from "@/components/payments/payments-client";
import { RoleGate } from "@/components/role-gate";

export default function PaymentsPage() {
  return <RoleGate allow={["super_admin", "agency_admin", "finance"]}><PaymentsClient /></RoleGate>;
}
