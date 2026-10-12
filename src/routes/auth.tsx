/**
 * AUTH PAGE — Battery Mandu (/auth)
 * ─────────────────────────────────────────────────────────────────────────────
 * Unified Sign In / Register page with tab switcher.
 * Redirects to `redirect` search param (or `/`) after success.
 */

import * as React from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { loginUser, registerUser } from "@/lib/auth-server";
import type { PublicUser } from "@/lib/auth-types";
import { useAuth } from "@/providers/AuthProvider";
import { storeConfig } from "@/config/store";

// ─── Route ────────────────────────────────────────────────────────────────────

const searchSchema = z.object({
  redirect: z.string().optional(),
  tab: z.enum(["login", "register"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: `Sign In — ${storeConfig.name}` },
      { name: "description", content: "Sign in or create your Battery Mandu account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

// ─── Schemas ──────────────────────────────────────────────────────────────────

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .refine((v) => v === "" || /^[+0-9][0-9\s-]{6,19}$/.test(v), "Enter a valid phone number"),
    password: z
      .string()
      .min(8, "Must be at least 8 characters")
      .regex(/[A-Z]/, "Must include an uppercase letter")
      .regex(/[0-9]/, "Must include a number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

// ─── Page ─────────────────────────────────────────────────────────────────────

function AuthPage() {
  const { redirect, tab } = Route.useSearch();
  const [activeTab, setActiveTab] = React.useState<"login" | "register">(tab ?? "login");
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const redirectTo = redirect ?? "/";

  function handleSuccess(user: import("@/lib/auth").PublicUser) {
    setUser(user);
    navigate({ to: redirectTo as "/" });
  }

  return (
    <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-background px-4 pb-28 pt-6 md:py-12">
      <div className="w-full max-w-md">
        {/* Logo + heading */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">
            {activeTab === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activeTab === "login"
              ? "Sign in to your account to continue shopping"
              : "Join Battery Mandu and start shopping today"}
          </p>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-card)] overflow-hidden">
          {/* Tab switcher */}
          <div className="grid grid-cols-2 border-b border-border">
            {(["login", "register"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTab(t)}
                className={cn(
                  "py-3.5 text-sm font-semibold transition-colors",
                  activeTab === t
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {t === "login" ? "Sign In" : "Register"}
              </button>
            ))}
          </div>

          <div className="p-6">
            {activeTab === "login" ? (
              <LoginForm onSuccess={handleSuccess} />
            ) : (
              <RegisterForm onSuccess={handleSuccess} />
            )}
          </div>
        </div>

        {/* Footer switch */}
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {activeTab === "login" ? (
            <>
              Don't have an account?{" "}
              <button
                type="button"
                onClick={() => setActiveTab("register")}
                className="font-semibold text-primary hover:underline"
              >
                Create one
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => setActiveTab("login")}
                className="font-semibold text-primary hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

// ─── Login Form ───────────────────────────────────────────────────────────────

function LoginForm({ onSuccess }: { onSuccess: (u: PublicUser) => void }) {
  const [showPw, setShowPw] = React.useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const mutation = useMutation({
    mutationFn: (data: LoginValues) => loginUser({ data }),
    onSuccess: (result) => {
      if (result.success) {
        onSuccess(result.user);
      }
    },
  });

  const serverError = mutation.isError
    ? "Unable to sign in right now. Please check the server connection and try again."
    : !mutation.data?.success
      ? mutation.data?.error
      : null;

  return (
    <form
      method="POST"
      onSubmit={form.handleSubmit((d) => mutation.mutate(d))}
      noValidate
      className="space-y-4"
    >
      {/* Server error */}
      {serverError && (
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5">
          <AlertCircle className="size-4 shrink-0 text-destructive mt-0.5" />
          <p className="text-sm text-destructive">{serverError}</p>
        </div>
      )}

      <FormField
        label="Email address"
        error={form.formState.errors.email?.message}
        disabled={mutation.isPending}
      >
        <input
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          disabled={mutation.isPending}
          {...form.register("email")}
          className={inputClass(!!form.formState.errors.email, mutation.isPending)}
        />
      </FormField>

      <FormField
        label="Password"
        error={form.formState.errors.password?.message}
        disabled={mutation.isPending}
      >
        <div className="relative">
          <input
            type={showPw ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            disabled={mutation.isPending}
            {...form.register("password")}
            className={cn(
              inputClass(!!form.formState.errors.password, mutation.isPending),
              "pr-10",
            )}
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPw((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </FormField>
      <div className="-mt-2 text-right">
        <Link
          to="/forgot-password"
          search={{ email: form.watch("email") || undefined }}
          className="text-sm font-semibold text-primary hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <SubmitButton loading={mutation.isPending} label="Sign In" loadingLabel="Signing in…" />
    </form>
  );
}

// ─── Register Form ────────────────────────────────────────────────────────────

function RegisterForm({ onSuccess }: { onSuccess: (u: PublicUser) => void }) {
  const [showPw, setShowPw] = React.useState(false);
  const [showCpw, setShowCpw] = React.useState(false);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", phone: "", password: "", confirmPassword: "" },
  });

  const mutation = useMutation({
    mutationFn: (data: RegisterValues) =>
      registerUser({
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone || undefined,
          password: data.password,
        },
      }),
    onSuccess: (result) => {
      if (result.success) {
        onSuccess(result.user);
      }
    },
  });

  const serverError = mutation.isError
    ? "Account could not be created. Please check the server connection and try again."
    : !mutation.data?.success
      ? mutation.data?.error
      : null;

  return (
    <form
      method="POST"
      onSubmit={form.handleSubmit((d) => mutation.mutate(d))}
      noValidate
      className="space-y-4"
    >
      {serverError && (
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5">
          <AlertCircle className="size-4 shrink-0 text-destructive mt-0.5" />
          <p className="text-sm text-destructive">{serverError}</p>
        </div>
      )}

      <FormField
        label="Full name"
        error={form.formState.errors.name?.message}
        disabled={mutation.isPending}
      >
        <input
          type="text"
          autoComplete="name"
          placeholder="Your name"
          disabled={mutation.isPending}
          {...form.register("name")}
          className={inputClass(!!form.formState.errors.name, mutation.isPending)}
        />
      </FormField>

      <FormField
        label="Email address"
        error={form.formState.errors.email?.message}
        disabled={mutation.isPending}
      >
        <input
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          disabled={mutation.isPending}
          {...form.register("email")}
          className={inputClass(!!form.formState.errors.email, mutation.isPending)}
        />
      </FormField>

      <FormField
        label="Mobile number (optional)"
        error={form.formState.errors.phone?.message}
        disabled={mutation.isPending}
      >
        <input
          type="tel"
          autoComplete="tel"
          placeholder="98XXXXXXXX"
          disabled={mutation.isPending}
          {...form.register("phone")}
          className={inputClass(!!form.formState.errors.phone, mutation.isPending)}
        />
      </FormField>

      <FormField
        label="Password"
        error={form.formState.errors.password?.message}
        disabled={mutation.isPending}
      >
        <div className="relative">
          <input
            type={showPw ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Min 8 chars, 1 uppercase, 1 number"
            disabled={mutation.isPending}
            {...form.register("password")}
            className={cn(
              inputClass(!!form.formState.errors.password, mutation.isPending),
              "pr-10",
            )}
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPw((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </FormField>

      <FormField
        label="Confirm password"
        error={form.formState.errors.confirmPassword?.message}
        disabled={mutation.isPending}
      >
        <div className="relative">
          <input
            type={showCpw ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Repeat your password"
            disabled={mutation.isPending}
            {...form.register("confirmPassword")}
            className={cn(
              inputClass(!!form.formState.errors.confirmPassword, mutation.isPending),
              "pr-10",
            )}
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowCpw((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showCpw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </FormField>

      {/* Password strength hint */}
      <PasswordStrength password={form.watch("password")} />

      <SubmitButton
        loading={mutation.isPending}
        label="Create Account"
        loadingLabel="Creating account…"
      />
    </form>
  );
}

// ─── Shared sub-components ────────────────────────────────────────────────────

function FormField({
  label,
  error,
  disabled,
  children,
}: {
  label: string;
  error?: string | undefined;
  disabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className={cn("text-sm font-semibold text-foreground", disabled && "opacity-60")}>
        {label}
      </label>
      {children}
      {error && (
        <p className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="size-3 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

function inputClass(hasError: boolean, disabled: boolean) {
  return cn(
    "w-full rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground",
    "placeholder:text-muted-foreground outline-none",
    "transition-colors duration-150",
    "focus:ring-2 focus:ring-ring focus:border-ring",
    hasError
      ? "border-destructive focus:ring-destructive/40"
      : "border-border hover:border-border/80",
    disabled && "opacity-60 cursor-not-allowed",
  );
}

function SubmitButton({
  loading,
  label,
  loadingLabel,
}: {
  loading: boolean;
  label: string;
  loadingLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={loading}
      className={cn(
        "mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3",
        "text-sm font-bold text-primary-foreground bg-primary",
        "hover:bg-primary-hover active:scale-[0.98] transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        loading && "opacity-70 pointer-events-none",
      )}
    >
      {loading ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          {loadingLabel}
        </>
      ) : (
        label
      )}
    </button>
  );
}

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "At least 8 characters", ok: password.length >= 8 },
    { label: "One uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "One number", ok: /[0-9]/.test(password) },
  ];

  if (!password) return null;

  return (
    <ul className="space-y-1">
      {checks.map((c) => (
        <li
          key={c.label}
          className={cn(
            "flex items-center gap-1.5 text-xs",
            c.ok ? "text-success" : "text-muted-foreground",
          )}
        >
          <CheckCircle2
            className={cn("size-3 shrink-0", c.ok ? "text-success" : "text-muted-foreground/40")}
          />
          {c.label}
        </li>
      ))}
    </ul>
  );
}
