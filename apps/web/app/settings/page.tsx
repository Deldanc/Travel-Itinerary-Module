import { RoleGate } from "@/components/role-gate";
import { SettingsClient } from "@/components/settings/settings-client";

export default function SettingsPage() {
  return <RoleGate allow={["super_admin", "agency_admin"]}><SettingsClient /></RoleGate>;
}
