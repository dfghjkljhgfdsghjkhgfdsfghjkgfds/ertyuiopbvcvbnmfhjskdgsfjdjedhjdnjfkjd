/**
 * FORGOT PASSWORD — ADS Wholesaler (/forgot-password)
 * 1. Email → 6-digit code sent by email   2. Enter the code   3. New password
 * Shoppers are signed in afterwards; staff (?for=admin) go back to the admin login.
 */

import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { storeConfig } from "@/config/store";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import {
  checkPasswordResetCodeFn,
  completePasswordResetFn,
  requestPasswordResetFn,
} from "@/lib/auth-server";
import { useAuth } from "@/providers/AuthProvider";

export const Route = createFileRoute("/forgot-password")({
  validateSearch: z.object({
    email: z.string().optional(),
    for: z.enum(["admin"]).optional(),
  }),
  head: () => ({
    meta: [
      { title: `Reset your password — ${storeConfig.name}` },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ForgotPasswordPage,
});

type Step = "email" | "code" | "password";
const RESEND_SECONDS = 60;

const inputCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring disabled:opacity-60";

function ForgotPasswordPage() {
  const search = Route.useSearch();
  const forAdmin = search.for === "admin";
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [step, setStep] = React.useState<Step>("email");
  const [email, setEmail] = React.useState(search.email ?? "");
  const [code, setCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [error, setError] = React.useState("");
  const [cooldown, setCooldown] = React.useState(0);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = useMutation({
    mutationFn: () => requestPasswordResetFn({ data: { email: email.trim() } }),
    onSuccess: (r) => {
      if (!r.ok) return setError(r.error);
      setError("");
      setCode("");
      setStep("code");
      setCooldown(RESEND_SECONDS);
      toast.success("If an account exists for this email, we've sent a 6-digit code.");
    },
    onError: () => setError("Something went wrong. Please try again."),
  });

  const check = useMutation({
    mutationFn: (c: string) => checkPasswordResetCodeFn({ data: { email: email.trim(), code: c } }),
    onSuccess: (r) => {
      if (!r.ok) {
        setCode("");
        return setError(r.error);
      }
      setError("");
      setStep("password");
    },
    onError: () => setError("Something went wrong. Please try again."),
  });

  const complete = useMutation({
    mutationFn: () =>
      completePasswordResetFn({
        data: { email: email.trim(), code, password, signIn: !forAdmin },
      }),
    onSuccess: (r) => {
      if (!r.ok) return setError(r.error);
      toast.success("Your password has been changed.");
      if (forAdmin) {
        navigate({ to: "/admin/login" });
        return;
      }
      if (r.user) setUser(r.user);
      navigate({ to: "/" });
    },
    onError: (e: Error) => setError(passwordError(e.message)),
  });

  const pwRules = [
    { ok: password.length >= 8, label: "At least 8 characters" },
    { ok: /[A-Z]/.test(password), label: "One uppercase letter" },
    { ok: /[0-9]/.test(password), label: "One number" },
  ];
  const pwValid = pwRules.every((r) => r.ok);
  const busy = send.isPending || check.isPending || complete.isPending;

  return (
    <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-background px-4 pb-28 pt-6 md:py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
            {step === "email" ? (
              <Mail className="size-6" />
            ) : step === "code" ? (
              <ShieldCheck className="size-6" />
            ) : (
              <KeyRound className="size-6" />
            )}
          </span>
          <h1 className="text-2xl font-extrabold text-foreground">
            {step === "email"
              ? "Forgot your password?"
              : step === "code"
                ? "Check your email"
                : "Set a new password"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {step === "email" ? (
              "Enter your account email and we'll send you a 6-digit code."
            ) : step === "code" ? (
              <>
                We sent a code to <b className="text-foreground">{email}</b>. It expires in 10
                minutes.
              </>
            ) : (
              "Choose a strong password you haven't used here before."
            )}
          </p>
        </div>

        {/* Progress */}
        <div className="mb-4 flex gap-1.5" aria-hidden>
          {(["email", "code", "password"] as const).map((s, i) => (
            <span
              key={s}
              className={cn(
                "h-1 flex-1 rounded-full",
                ["email", "code", "password"].indexOf(step) >= i ? "bg-primary" : "bg-border",
              )}
            />
          ))}
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-card)]">
          {error && (
            <p
              className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          )}

          {step === "email" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!/^\S+@\S+\.\S+$/.test(email.trim()))
                  return setError("Enter a valid email address.");
                send.mutate();
              }}
            >
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Email address</span>
                <input
                  type="email"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  placeholder="you@example.com"
                  disabled={busy}
                  className={inputCls}
                />
              </label>
              <SubmitBtn loading={send.isPending} label="Send code" />
            </form>
          )}

          {step === "code" && (
            <div className="space-y-5">
              <div className="flex justify-center">
                <InputOTP
                  maxLength={6}
                  value={code}
                  inputMode="numeric"
                  autoFocus
                  disabled={check.isPending}
                  onChange={(v) => {
                    const digits = v.replace(/\D/g, "");
                    setCode(digits);
                    setError("");
                    if (digits.length === 6) check.mutate(digits);
                  }}
                >
                  <InputOTPGroup>
                    {Array.from({ length: 6 }, (_, i) => (
                      <InputOTPSlot key={i} index={i} className="size-11 text-lg font-bold" />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>
              <SubmitBtn
                loading={check.isPending}
                label="Verify code"
                disabled={code.length !== 6}
                onClick={() => check.mutate(code)}
              />
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setError("");
                  }}
                  className="text-muted-foreground hover:text-foreground"
                >
                  Change email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || send.isPending}
                  onClick={() => send.mutate()}
                  className="font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
                </button>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                Can't find it? Check your Spam or Promotions folder.
              </p>
            </div>
          )}

          {step === "password" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!pwValid) return setError("Your new password doesn't meet the rules below.");
                if (password !== confirm) return setError("The two passwords don't match.");
                complete.mutate();
              }}
            >
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">New password</span>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    autoComplete="new-password"
                    autoFocus
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    disabled={busy}
                    className={cn(inputCls, "pr-10")}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </label>
              <ul className="space-y-1 text-xs">
                {pwRules.map((r) => (
                  <li
                    key={r.label}
                    className={cn(
                      "flex items-center gap-1.5",
                      r.ok ? "text-success" : "text-muted-foreground",
                    )}
                  >
                    <CheckCircle2 className={cn("size-3.5", !r.ok && "opacity-40")} /> {r.label}
                  </li>
                ))}
              </ul>
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Confirm new password</span>
                <input
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    setError("");
                  }}
                  disabled={busy}
                  className={inputCls}
                />
              </label>
              <SubmitBtn
                loading={complete.isPending}
                label={forAdmin ? "Save new password" : "Save password & sign in"}
              />
            </form>
          )}
        </div>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          <Link
            to={forAdmin ? "/admin/login" : "/auth"}
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="size-3.5" /> Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

function SubmitBtn({
  loading,
  label,
  disabled,
  onClick,
}: {
  loading: boolean;
  label: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      disabled={loading || disabled}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary-hover disabled:opacity-60"
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {label}
    </button>
  );
}

/** Zod errors from the server arrive as a JSON array string. */
function passwordError(message: string): string {
  try {
    const parsed = JSON.parse(message) as { message?: string }[];
    if (Array.isArray(parsed) && parsed[0]?.message) return parsed[0].message;
  } catch {
    // plain message
  }
  return message || "Something went wrong. Please try again.";
}
