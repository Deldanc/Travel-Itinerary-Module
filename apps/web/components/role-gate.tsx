"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import type { AuthUser } from "@/lib/auth";

type RoleGateProps = {
  allow: AuthUser["role"][];
  children: ReactNode;
};

export function RoleGate({ allow, children }: RoleGateProps) {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  useEffect(() => {
    const raw = localStorage.getItem("voyageos_user");
    if (!raw) {
      setUser(null);
      return;
    }
    try {
      setUser(JSON.parse(raw) as AuthUser);
    } catch {
      localStorage.removeItem("voyageos_user");
      localStorage.removeItem("voyageos_token");
      setUser(null);
    }
  }, []);

  if (user === undefined) {
    return <div className="min-h-screen bg-[#eef3f8] p-6 text-slate-500">Checking workspace access...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#eef3f8] p-6">
        <div className="mx-auto max-w-xl rounded-3xl border border-white/70 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Login required</p>
          <h1 className="mt-3 text-2xl font-semibold">Sign in to access this workspace module.</h1>
          <p className="mt-2 text-sm text-slate-500">Agency data is role-based and scoped to the logged-in workspace.</p>
          <Link href="/login" className="mt-5 inline-flex h-10 items-center rounded-xl bg-slate-950 px-4 text-sm font-medium text-white">Login</Link>
        </div>
      </div>
    );
  }

  if (!allow.includes(user.role)) {
    return (
      <div className="min-h-screen bg-[#eef3f8] p-6">
        <div className="mx-auto max-w-xl rounded-3xl border border-red-100 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-wide text-red-600">Unauthorized</p>
          <h1 className="mt-3 text-2xl font-semibold">This role cannot access this module.</h1>
          <p className="mt-2 text-sm text-slate-500">Your role is <strong>{user.role.replaceAll("_", " ")}</strong>. Ask an Agency Admin to update permissions if this is incorrect.</p>
          <Link href="/" className="mt-5 inline-flex h-10 items-center rounded-xl border border-slate-200 px-4 text-sm font-medium">Back to dashboard</Link>
        </div>
      </div>
    );
  }

  return children;
}
