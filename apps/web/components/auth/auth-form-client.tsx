"use client";

import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Plane, RefreshCw, ShieldCheck, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { googleLogin, login, register, resendEmailOtp, resendPhoneOtp, verifyEmail, verifyPhone } from "@/lib/auth";
import type { OtpDelivery, RegistrationResponse } from "@/lib/auth";
import { formatPhoneInput, isCompletePhone } from "@/lib/phone";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential?: string }) => void }) => void;
          prompt: () => void;
        };
      };
    };
  }
}

type AuthFormClientProps = {
  mode: "login" | "register";
};

const checklist = [
  { key: "upper", label: "One uppercase", test: (value: string) => /[A-Z]/.test(value) },
  { key: "lower", label: "One lowercase", test: (value: string) => /[a-z]/.test(value) },
  { key: "number", label: "One number", test: (value: string) => /\d/.test(value) },
  { key: "symbol", label: "One special character", test: (value: string) => /[^A-Za-z0-9]/.test(value) },
  { key: "length", label: "10+ characters", test: (value: string) => value.length >= 10 }
];

export function AuthFormClient({ mode }: AuthFormClientProps) {
  const router = useRouter();
  const [agencyName, setAgencyName] = useState("");
  const [agencyType, setAgencyType] = useState("travel_agency");
  const [country, setCountry] = useState("India");
  const [ownerName, setOwnerName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [captcha, setCaptcha] = useState(() => generateCaptcha());
  const [captchaInput, setCaptchaInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [registration, setRegistration] = useState<RegistrationResponse | null>(null);
  const [emailOtp, setEmailOtp] = useState("");
  const [phoneOtp, setPhoneOtp] = useState("");
  const [emailDelivery, setEmailDelivery] = useState<OtpDelivery | null>(null);
  const [phoneDelivery, setPhoneDelivery] = useState<OtpDelivery | null>(null);
  const [step, setStep] = useState(mode === "register" ? 1 : 0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const isRegister = mode === "register";
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const googleConfigured = Boolean(googleClientId);
  const checks = useMemo(() => checklist.map((item) => ({ ...item, passed: item.test(password) })), [password]);
  const strength = useMemo(() => passwordStrength(checks.filter((item) => item.passed).length, password.length), [checks, password]);
  const passwordValid = checks.every((item) => item.passed);

  function reloadCaptcha() {
    setCaptcha(generateCaptcha());
    setCaptchaInput("");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!isRegister) {
      setIsSubmitting(true);
      try {
        const response = await login({ identifier, password, remember_me: rememberMe });
        localStorage.setItem("voyageos_token", response.access_token);
        localStorage.setItem("voyageos_user", JSON.stringify(response.user));
        router.push("/");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to login");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (captchaInput.trim().toUpperCase() !== captcha) {
      setError("Captcha does not match.");
      reloadCaptcha();
      return;
    }
    if (!passwordValid) {
      setError("Password does not satisfy all security rules.");
      return;
    }
    if (!isCompletePhone(phone)) {
      setError("Contact number must have a country code and exactly 10 digits after it.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Confirm password must match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await register({
        agency_name: agencyName,
        agency_type: agencyType,
        country,
        owner_name: ownerName,
        owner_email: identifier,
        contact_number: phone,
        password,
        confirm_password: confirmPassword
      });
      setRegistration(response);
      setEmailDelivery(response.email_verification);
      setStep(3);
      setSuccess(response.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to register");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyEmail() {
    if (!registration) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await verifyEmail(registration.user.id, emailOtp);
      setPhoneDelivery(response.phone_verification ?? null);
      setStep(4);
      setSuccess(response.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to verify email");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyPhone() {
    if (!registration) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await verifyPhone(registration.user.id, phoneOtp);
      setStep(5);
      setSuccess(response.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to verify phone");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    setSuccess(null);

    if (!googleClientId) {
      setError("Google sign-in is not enabled for this workspace yet. Use email login for now.");
      return;
    }

    setIsGoogleLoading(true);
    try {
      await loadGoogleIdentity();
      window.google?.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response.credential) {
            setError("Google did not return a sign-in credential.");
            setIsGoogleLoading(false);
            return;
          }

          try {
            const auth = await googleLogin(response.credential);
            localStorage.setItem("voyageos_token", auth.access_token);
            localStorage.setItem("voyageos_user", JSON.stringify(auth.user));
            router.push("/");
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to continue with Google");
            setIsGoogleLoading(false);
          }
        }
      });
      window.google?.accounts.id.prompt();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load Google sign-in");
      setIsGoogleLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#eef3f8]">
      <div className="grid min-h-screen lg:grid-cols-[0.9fr_1.1fr]">
        <section className="flex flex-col justify-between bg-slate-950 p-6 text-white">
          <div className="flex w-fit items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-950">
              <Plane className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">VoyageOS</div>
              <div className="text-xs text-white/60">AI Travel Operating System</div>
            </div>
          </div>
          <div className="hidden max-w-md space-y-4 lg:block">
            <h1 className="text-4xl font-semibold tracking-tight">
              {isRegister ? "Create your travel agency workspace." : "Welcome back to your operating system."}
            </h1>
            <p className="text-white/65">
              Manage leads, itineraries, bookings, operations, payments, and customer journeys from one verified workspace.
            </p>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-white">
                <UsersRound className="h-4 w-4" />
                Who is VoyageOS for?
              </div>
              <p className="mt-2 text-sm leading-6 text-white/65">
                Travel agencies, tour operators, DMCs, and corporate travel teams. The agency owner creates the workspace; employees, suppliers, and customers use role-based access after they are added or invited.
              </p>
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center p-6">
          <div className="w-full max-w-xl rounded-3xl border border-white/70 bg-white p-6 shadow-[0_30px_90px_rgba(15,23,42,0.10)]">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">{isRegister ? "Create Agency Workspace" : "Login"}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {isRegister ? "Agency owners register here. Employees, suppliers, and customers sign in after they are added to a workspace." : "Login using email or contact number."}
              </p>
            </div>

            {isRegister ? <Progress step={step} /> : null}

            {step <= 2 ? (
              <form onSubmit={onSubmit} className="mt-6 space-y-4">
                {isRegister ? (
                  <>
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field label="Agency Name"><Input value={agencyName} onChange={(event) => setAgencyName(event.target.value)} required /></Field>
                      <Field label="Agency Type">
                        <select className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm" value={agencyType} onChange={(event) => setAgencyType(event.target.value)}>
                          <option value="travel_agency">Travel Agency</option>
                          <option value="tour_operator">Tour Operator</option>
                          <option value="dmc">DMC</option>
                          <option value="corporate_travel">Corporate Travel</option>
                          <option value="other">Other</option>
                        </select>
                      </Field>
                    </div>
                    <Field label="Country"><Input value={country} onChange={(event) => setCountry(event.target.value)} required /></Field>
                    <Field label="Owner Name"><Input value={ownerName} onChange={(event) => setOwnerName(event.target.value)} required /></Field>
                  </>
                ) : null}

                <Field label={isRegister ? "Owner Email" : "Email or Contact Number"}>
                  <Input type={isRegister ? "email" : "text"} value={identifier} onChange={(event) => setIdentifier(event.target.value)} required />
                </Field>

                {isRegister ? (
                  <Field label="Contact Number">
                    <Input inputMode="tel" value={phone} onChange={(event) => setPhone(formatPhoneInput(event.target.value))} placeholder="+91 9876543210" required />
                  </Field>
                ) : null}

                <Field label="Password">
                  <div className="relative">
                    <Input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={isRegister ? 10 : 1} required />
                    <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-2.5 text-slate-500">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </Field>

                {isRegister ? (
                  <>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Password Strength</span>
                        <span className="text-sm font-semibold">{strength}</span>
                      </div>
                      <div className="mt-3 h-2 rounded-full bg-slate-200">
                        <div className="h-2 rounded-full bg-blue-600 transition-all" style={{ width: `${Math.max(20, checks.filter((item) => item.passed).length * 20)}%` }} />
                      </div>
                      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                        {checks.map((item) => (
                          <div key={item.key} className={item.passed ? "text-emerald-700" : "text-slate-500"}>
                            {item.passed ? "✓" : "○"} {item.label}
                          </div>
                        ))}
                      </div>
                    </div>

                    <Field label="Confirm Password">
                      <Input type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
                    </Field>

                    <Field label="Captcha">
                      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                        <div className="flex items-center justify-between rounded-md border border-border bg-muted/50 px-3 py-2">
                          <span className="font-mono text-lg font-semibold tracking-[0.35em]">{captcha}</span>
                          <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        </div>
                        <Button type="button" variant="outline" onClick={reloadCaptcha}><RefreshCw className="h-4 w-4" /> Reload</Button>
                      </div>
                      <Input value={captchaInput} onChange={(event) => setCaptchaInput(event.target.value)} placeholder="Enter captcha" required />
                    </Field>
                  </>
                ) : (
                  <div className="flex items-center justify-between text-sm">
                    <label className="flex items-center gap-2 text-slate-500"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /> Remember me</label>
                    <Link href={"/forgot-password" as Route} className="text-blue-700">Forgot password?</Link>
                  </div>
                )}

                <Status error={error} success={success} />

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? "Please wait..." : isRegister ? "Create workspace" : "Login"}
                </Button>
              </form>
            ) : null}

            {step === 3 ? (
              <OtpPanel
                title="Verify Email"
                delivery={emailDelivery}
                value={emailOtp}
                onChange={setEmailOtp}
                onVerify={handleVerifyEmail}
                onResend={async () => {
                  if (registration) {
                    setEmailDelivery(await resendEmailOtp(registration.user.id));
                  }
                }}
                loading={isSubmitting}
              />
            ) : null}

            {step === 4 ? (
              <OtpPanel
                title="Verify Phone"
                delivery={phoneDelivery}
                value={phoneOtp}
                onChange={setPhoneOtp}
                onVerify={handleVerifyPhone}
                onResend={async () => {
                  if (registration) {
                    setPhoneDelivery(await resendPhoneOtp(registration.user.id));
                  }
                }}
                loading={isSubmitting}
              />
            ) : null}

            {step === 5 ? (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
                <CheckCircle2 className="h-6 w-6" />
                <h3 className="mt-3 font-semibold">Workspace verified</h3>
                <p className="mt-1 text-sm">You can now login with your email or contact number.</p>
                <Link href="/login" className="mt-4 inline-flex rounded-xl bg-emerald-700 px-4 py-2 text-sm font-medium text-white">Go to login</Link>
              </div>
            ) : null}

            {googleConfigured ? (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => void handleGoogleLogin()}
                  disabled={isGoogleLoading}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isGoogleLoading ? "Opening Google..." : "Continue with Google"}
                </button>
              </div>
            ) : null}

            <p className="mt-4 text-center text-sm text-slate-500">
              {isRegister ? "Already have an account?" : "Need an account?"}{" "}
              <Link href={isRegister ? "/login" : "/register"} className="font-medium text-blue-700">
                {isRegister ? "Login" : "Create Agency Workspace"}
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="space-y-2"><Label>{label}</Label>{children}</div>;
}

function Progress({ step }: { step: number }) {
  const labels = ["Agency", "Owner", "Email", "Phone", "Done"];
  return (
    <div className="mt-5 grid grid-cols-5 gap-2">
      {labels.map((label, index) => (
        <div key={label} className="text-center">
          <div className={`h-2 rounded-full ${step >= index + 1 ? "bg-blue-600" : "bg-slate-200"}`} />
          <div className="mt-1 text-[11px] text-slate-500">{label}</div>
        </div>
      ))}
    </div>
  );
}

function OtpPanel({ title, delivery, value, onChange, onVerify, onResend, loading }: { title: string; delivery: OtpDelivery | null; value: string; onChange: (value: string) => void; onVerify: () => void; onResend: () => Promise<void>; loading: boolean }) {
  return (
    <div className="mt-6 space-y-4">
      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1">OTP sent to {delivery?.destination}. It expires in 5 minutes.</p>
      </div>
      <Input value={value} onChange={(event) => onChange(event.target.value)} maxLength={6} placeholder="Enter 6-digit OTP" />
      <div className="flex gap-2">
        <Button type="button" onClick={onVerify} disabled={loading}>Verify</Button>
        <Button type="button" variant="outline" onClick={() => void onResend()} disabled={loading}>Resend OTP</Button>
      </div>
    </div>
  );
}

function Status({ error, success }: { error: string | null; success: string | null }) {
  if (error) {
    return <div className="flex gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>;
  }
  if (success) {
    return <div className="flex gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{success}</div>;
  }
  return null;
}

function loadGoogleIdentity() {
  return new Promise<void>((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>("script[data-google-identity]");
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Google sign-in script failed to load.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.dataset.googleIdentity = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google sign-in script failed to load."));
    document.head.appendChild(script);
  });
}

function generateCaptcha() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
}

function passwordStrength(passed: number, length: number) {
  if (passed <= 2) return "Weak";
  if (passed === 3) return "Fair";
  if (passed === 4 || length < 14) return "Strong";
  return "Excellent";
}
