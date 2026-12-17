"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#eef4ff,transparent_35%),linear-gradient(135deg,#f8fafc,#eef2f7)] p-4">
      <div className="mx-auto flex min-h-screen max-w-md items-center">
        <section className="w-full rounded-3xl border border-border bg-card p-6 shadow-soft">
          <Link className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" href="/login">
            <ArrowLeft className="h-4 w-4" />
            Back to login
          </Link>
          <div className="mb-6">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white">
              <Mail className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">Recover your account</h1>
            <p className="mt-2 text-sm text-muted-foreground">Enter your email or contact number. VoyageOS will use your configured agency email delivery to send reset instructions.</p>
          </div>

          {submitted ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
              If an account exists for <span className="font-medium">{identifier}</span>, reset instructions will be sent shortly.
            </div>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="identifier">Email or Contact Number</Label>
                <Input id="identifier" required value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
              </div>
              <Button className="w-full" type="submit">Send reset instructions</Button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
