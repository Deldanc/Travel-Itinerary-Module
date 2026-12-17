"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Home, LayoutDashboard } from "lucide-react";

export function GlobalBackButton() {
  const pathname = usePathname();
  const router = useRouter();
  const hiddenRoutes = ["/", "/login", "/register"];

  if (hiddenRoutes.includes(pathname) || pathname.startsWith("/quotations/share/")) {
    return null;
  }

  return (
    <nav className="border-b border-slate-200 bg-[#eef3f8] px-4 py-3 md:px-6" aria-label="Page navigation">
      <div className="flex max-w-full flex-wrap items-center gap-2">
        <Link
          href="/"
          aria-label="Home"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-950 hover:text-white"
        >
          <Home className="h-4 w-4" />
        </Link>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-950 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-950 hover:text-white"
        >
          <LayoutDashboard className="h-4 w-4" />
          Dashboard
        </Link>
      </div>
    </nav>
  );
}
