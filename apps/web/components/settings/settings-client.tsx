"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AlertCircle, Bell, Brush, CreditCard, KeyRound, Mail, MessageCircle, RefreshCw, Settings, ShieldCheck, UserRound, UsersRound, Workflow } from "lucide-react";

import { Button } from "@/components/ui/button";
import { createWorkspaceUser, listWorkspaceUsers, type AuthUser } from "@/lib/auth";
import { formatPhoneInput, isCompletePhone } from "@/lib/phone";

const settingPanels = [
  {
    title: "Workspace",
    description: "Agency profile, operating hours, regions, and workspace defaults.",
    icon: UsersRound,
    details: ["Agency name, country, timezone, and operating regions belong here.", "Use this panel for default currency, business hours, and quotation validity rules.", "Every record stays scoped to this workspace/agency."]
  },
  {
    title: "Employees",
    description: "Add and review employees currently visible in this workspace.",
    icon: UserRound,
    details: ["Create users below with role-specific access.", "Agency Admins can manage agency users; Super Admins manage platform users.", "Use strong temporary passwords and ask users to change them after first login."]
  },
  {
    title: "Roles",
    description: "Admin, sales, operations, finance, supplier, and customer access.",
    icon: ShieldCheck,
    details: ["Sales sees CRM, customers, quotes, and itineraries.", "Operations sees bookings, hotels, suppliers, drivers, guides, and vouchers.", "Finance sees invoices, payments, reports, ledgers, and billing-related views."]
  },
  {
    title: "Branding",
    description: "Logo, colors, quotation theme, customer portal identity.",
    icon: Brush,
    details: ["Use this for agency logo, portal name, quotation footer, invoice branding, and theme colors.", "Customer-facing PDF and portal pages should always use approved branding.", "Keep legal name and display brand separate when needed."]
  },
  {
    title: "Integrations",
    description: "Connect trusted tools for email, payments, AI, and operations.",
    icon: Workflow,
    details: ["Connect Stripe for payments, OpenAI for AI workflows, and SMTP for email delivery.", "WhatsApp can be added through an approved provider.", "Keep API keys in environment variables, never visible to normal users."]
  },
  {
    title: "Email",
    description: "Sender identity, templates, follow-ups, and quotation emails.",
    icon: Mail,
    details: ["Configure SMTP sender, reply-to, quotation templates, OTP delivery, and follow-up messages.", "OTP and password reset email should use a verified sender.", "Track failed delivery in audit/logs instead of showing dev OTP to customers."]
  },
  {
    title: "WhatsApp",
    description: "Customer messages, payment reminders, voucher delivery.",
    icon: MessageCircle,
    details: ["Use this for customer reminders, quotation links, vouchers, and support messages.", "Templates should be approved before production sending.", "Never send sensitive passport or payment data without secure links."]
  },
  {
    title: "OpenAI",
    description: "AI copilot behavior, itinerary generation, lead parsing, summaries.",
    icon: KeyRound,
    details: ["OpenAI powers lead parsing, itinerary generation, copilot answers, and summaries.", "Keep the API key server-side in apps/api/.env.", "Use structured outputs for lead parsing and validate AI-generated itinerary costs before sending."]
  },
  {
    title: "Billing",
    description: "Plan, invoices, payment method, usage limits, renewals.",
    icon: CreditCard,
    details: ["This is for SaaS subscription billing, Stripe plan, invoices, usage limits, and renewals.", "Agency finance modules are separate from platform billing.", "Super Admins should review failed payments and usage spikes."]
  },
  {
    title: "Security",
    description: "Verification, password rules, device access, and trusted sign-in.",
    icon: ShieldCheck,
    details: ["Require strong passwords, OTP verification, account lockout, and session expiry.", "Admins should deactivate unused accounts immediately.", "Use role-based access so suppliers and customers only see their own data."]
  },
  {
    title: "Notifications",
    description: "Payment received, hotel cancelled, lead assigned, passport missing.",
    icon: Bell,
    details: ["Notifications should route users to the exact module where action is needed.", "Payment alerts go to Finance; booking alerts go to Operations; lead alerts go to Sales.", "Keep notification text factual and tied to real records."]
  },
  {
    title: "Audit Logs",
    description: "Track workspace actions with creator, updater, timestamp, and IP.",
    icon: Settings,
    details: ["Record created_by, updated_by, deleted_by, timestamps, IP, and action type.", "Audit logs are admin-facing, not customer-facing.", "Use them to investigate changes to payments, bookings, user roles, and customer documents."]
  }
];

export function SettingsClient() {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newUser, setNewUser] = useState({
    full_name: "",
    email: "",
    phone: "",
    role: "sales_executive" as AuthUser["role"],
    password: ""
  });
  const [activePanel, setActivePanel] = useState(settingPanels[0]);

  const loadUsers = useCallback(async (nextToken = token) => {
    if (!nextToken) {
      setError("Login first to view workspace employees.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await listWorkspaceUsers(nextToken);
      setUsers(response.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load workspace users");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const storedToken = localStorage.getItem("voyageos_token");
    setToken(storedToken);
    if (storedToken) {
      void loadUsers(storedToken);
    }
  }, [loadUsers]);

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setError("Login first to add workspace employees.");
      return;
    }
    if (!isCompletePhone(newUser.phone)) {
      setError("Contact number must have a country code and exactly 10 digits after it.");
      return;
    }

    setCreating(true);
    setError(null);
    try {
      await createWorkspaceUser(token, {
        full_name: newUser.full_name,
        email: newUser.email,
        phone: newUser.phone || null,
        role: newUser.role,
        password: newUser.password
      });
      setNewUser({ full_name: "", email: "", phone: "", role: "sales_executive", password: "" });
      await loadUsers(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add user");
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#eef3f8] p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="rounded-3xl bg-slate-950 p-8 text-white">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm text-blue-200">Workspace Administration</p>
              <h1 className="mt-2 flex items-center gap-2 text-4xl font-semibold tracking-tight">
                <Settings className="h-8 w-8" />
                Settings
              </h1>
              <p className="mt-3 max-w-2xl text-white/70">Manage workspace access, roles, branding, integrations, billing, security, notifications, and audit controls.</p>
            </div>
            <Button type="button" variant="secondary" onClick={() => void loadUsers()} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh employees
            </Button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {settingPanels.map((panel) => {
            const Icon = panel.icon;
            const description = panel.title === "Employees" ? `${users.length} employee${users.length === 1 ? "" : "s"} currently visible in this workspace.` : panel.description;
            return (
            <button
              key={panel.title}
              type="button"
              onClick={() => setActivePanel(panel)}
              className={`rounded-2xl border p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${activePanel.title === panel.title ? "border-blue-200 bg-blue-50/60" : "border-white/70 bg-white"}`}
            >
              <Icon className="h-6 w-6 text-blue-600" />
              <h2 className="mt-4 font-semibold">{panel.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
            </button>
          );})}
        </section>

        <section className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm text-blue-700">Selected setting</p>
              <h2 className="mt-1 text-2xl font-semibold">{activePanel.title}</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">{activePanel.description}</p>
            </div>
            <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">Workspace scoped</span>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {activePanel.details.map((detail) => (
              <div key={detail} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                {detail}
              </div>
            ))}
          </div>
        </section>

        {error ? (
          <div className="flex gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              {error}{" "}
              <Link href="/login" className="font-medium underline">
                Login
              </Link>
            </div>
          </div>
        ) : null}

        <section className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Add User Under Agency</h2>
          <p className="mt-1 text-sm text-slate-500">Agency admins can add employees, suppliers, or customer users to the same workspace. The new user can log in with the password you set.</p>
          <form className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5" onSubmit={handleCreateUser}>
            <input
              required
              className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500"
              placeholder="Full name"
              value={newUser.full_name}
              onChange={(event) => setNewUser((current) => ({ ...current, full_name: event.target.value }))}
            />
            <input
              required
              type="email"
              className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500"
              placeholder="Email"
              value={newUser.email}
              onChange={(event) => setNewUser((current) => ({ ...current, email: event.target.value }))}
            />
            <input
              className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500"
              placeholder="Contact number"
              value={newUser.phone}
              onChange={(event) => setNewUser((current) => ({ ...current, phone: formatPhoneInput(event.target.value) }))}
            />
            <select
              className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500"
              value={newUser.role}
              onChange={(event) => setNewUser((current) => ({ ...current, role: event.target.value as AuthUser["role"] }))}
            >
              <option value="agency_admin">Agency Admin</option>
              <option value="sales_executive">Sales Executive</option>
              <option value="operations">Operations</option>
              <option value="finance">Finance</option>
              <option value="supplier">Supplier</option>
              <option value="customer">Customer</option>
            </select>
            <input
              required
              minLength={10}
              type="password"
              className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500"
              placeholder="Initial password"
              value={newUser.password}
              onChange={(event) => setNewUser((current) => ({ ...current, password: event.target.value }))}
            />
            <Button className="md:col-span-2 xl:col-span-5" type="submit" disabled={creating}>
              {creating ? "Adding user..." : "Add user to agency"}
            </Button>
          </form>
        </section>

        <section className="overflow-hidden rounded-3xl border border-white/70 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <h2 className="font-semibold">Workspace Employees</h2>
            <p className="mt-1 text-sm text-slate-500">Manage employee access, role assignment, verification status, and account activation.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Email</th>
                  <th className="px-5 py-3 font-medium">Contact</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {users.length ? (
                  users.map((user) => (
                    <tr key={user.id} className="border-t border-slate-100">
                      <td className="px-5 py-3 font-medium">{user.full_name}</td>
                      <td className="px-5 py-3 text-slate-600">{user.email}</td>
                      <td className="px-5 py-3 text-slate-600">{user.phone ?? "-"}</td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                          {user.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{new Date(user.created_at).toLocaleString()}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-5 py-8 text-center text-slate-500" colSpan={5}>
                      {loading ? "Loading employees..." : "No employees loaded yet."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
