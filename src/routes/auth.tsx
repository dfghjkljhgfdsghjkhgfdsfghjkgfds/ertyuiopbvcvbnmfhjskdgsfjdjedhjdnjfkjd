/**
 * AUTH PAGE — grocery wholesale (/auth)
 * B2B: registering unlocks wholesale prices instantly.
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
import { useCatalog } from "@/providers/StoreProvider";
import { imgUrl } from "@/lib/image-url";
import { REGISTER_EMAIL_KEY } from "@/components/home/SubscribeBanner";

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
      { name: "description", content: `Sign in or open a free business account with ${storeConfig.name} to see wholesale prices.` },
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
    businessName: z.string().trim().min(2, "Enter your business name"),
    businessType: z.string().trim(),
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .refine((v) => /^[+0-9(][0-9\s()-]{6,19}$/.test(v), "Enter a valid phone number"),
    taxId: z.string().trim(),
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
  React.useEffect(() => {
    if (tab) setActiveTab(tab);
  }, [tab]);
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const redirectTo = redirect ?? "/";

  function handleSuccess(user: import("@/lib/auth").PublicUser) {
    setUser(user);
    // Full reload: every page is re-rendered by the server with wholesale prices unlocked.
    if (typeof window !== "undefined") window.location.assign(redirectTo);
    else navigate({ to: redirectTo as "/" });
  }

  return (
    <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 pb-28 pt-6 md:py-12 lg:grid-cols-[1fr_480px]">
      <BenefitsPanel />
      <div className="w-full max-w-md justify-self-center lg:max-w-none">
        <BenefitsStrip />
        {/* Logo + heading */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">
            {activeTab === "login" ? "Welcome back" : "Open a business account"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activeTab === "login"
              ? "Sign in to see wholesale prices and place orders"
              : "Free for Texas businesses — prices unlock as soon as you register"}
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
          placeholder="you@yourbusiness.com"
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
    defaultValues: {
      businessName: "",
      businessType: "",
      name: "",
      email: "",
      phone: "",
      taxId: "",
      password: "",
      confirmPassword: "",
    },
  });

  // Email typed into the "Get the Best Wholesale Deals" banner, handed over in sessionStorage
  React.useEffect(() => {
    try {
      const email = sessionStorage.getItem(REGISTER_EMAIL_KEY);
      if (email) {
        sessionStorage.removeItem(REGISTER_EMAIL_KEY);
        form.setValue("email", email);
      }
    } catch {
      /* storage blocked */
    }
  }, [form]);

  const mutation = useMutation({
    mutationFn: (data: RegisterValues) =>
      registerUser({
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone,
          businessName: data.businessName,
          ...(data.businessType ? { businessType: data.businessType } : {}),
          ...(data.taxId ? { taxId: data.taxId } : {}),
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
        label="Business name"
        error={form.formState.errors.businessName?.message}
        disabled={mutation.isPending}
      >
        <input
          type="text"
          autoComplete="organization"
          placeholder="e.g. Austin Corner Café LLC"
          disabled={mutation.isPending}
          {...form.register("businessName")}
          className={inputClass(!!form.formState.errors.businessName, mutation.isPending)}
        />
      </FormField>

      <FormField label="Business type" disabled={mutation.isPending}>
        <select
          disabled={mutation.isPending}
          {...form.register("businessType")}
          className={inputClass(false, mutation.isPending)}
        >
          <option value="">Select…</option>
          {BUSINESS_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </FormField>

      <FormField
        label="Your name"
        error={form.formState.errors.name?.message}
        disabled={mutation.isPending}
      >
        <input
          type="text"
          autoComplete="name"
          placeholder="Contact person"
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
        label="Business phone"
        error={form.formState.errors.phone?.message}
        disabled={mutation.isPending}
      >
        <input
          type="tel"
          autoComplete="tel"
          placeholder="(512) 555-0123"
          disabled={mutation.isPending}
          {...form.register("phone")}
          className={inputClass(!!form.formState.errors.phone, mutation.isPending)}
        />
      </FormField>

      <FormField
        label="Texas sales tax permit / resale certificate # (optional)"
        disabled={mutation.isPending}
      >
        <input
          type="text"
          placeholder="Helps us apply tax-exempt pricing"
          disabled={mutation.isPending}
          {...form.register("taxId")}
          className={inputClass(false, mutation.isPending)}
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

// ─── B2B extras ───────────────────────────────────────────────────────────────

const BUSINESS_TYPES = [
  "Restaurant",
  "Café / Bakery",
  "Convenience store",
  "Grocery / Market",
  "Caterer",
  "Food truck",
  "Hotel / Hospitality",
  "Office / Institution",
  "Other",
];

/** Fallback photos when a department has no image set in Admin → Categories. */
const PANEL_PHOTOS: { slug: string; alt: string; fallback: string }[] = [
  {
    slug: "fruits-vegetables",
    alt: "Crates of fresh apples and lemons",
    fallback: "https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=600&q=80&auto=format&fit=crop",
  },
  {
    slug: "meat-seafood",
    alt: "Fresh fish and meat",
    fallback: "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=600&q=80&auto=format&fit=crop",
  },
  {
    slug: "dairy-eggs",
    alt: "Milk and dairy",
    fallback: "https://images.unsplash.com/photo-1550583724-b2692b85b150?w=600&q=80&auto=format&fit=crop",
  },
];

/** Orange brush-stroke underline under the headline. */
function Swoosh({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 24" fill="none" aria-hidden className={className}>
      <path d="M4 18C60 6 140 2 216 10" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Sign-up / sign-in side panel — cream card, "Business Wholesale at Best
 * Prices" headline with an orange swoosh, three tilted department photos and
 * the four account benefits.
 */
function BenefitsPanel() {
  const { categories } = useCatalog();
  const photos = PANEL_PHOTOS.map((p) => {
    const img = categories.find((c) => c.slug === p.slug)?.image;
    return { ...p, src: img ? imgUrl(img, 600) : p.fallback };
  });
  const tilt = ["-rotate-[5deg] z-30", "rotate-[4deg] z-20 -mt-10 ml-8", "-rotate-[3deg] z-10 -mt-10"];

  return (
    <div className="sticky top-36 hidden overflow-hidden rounded-2xl border border-[#f3e3d3] bg-gradient-to-br from-[#fff8f1] via-[#fffdfa] to-[#fff1e4] lg:block">
      {/* Decorative orange shapes */}
      <span aria-hidden className="absolute -right-16 top-24 size-56 rounded-full bg-primary/90" />
      <span aria-hidden className="absolute -bottom-24 -left-10 h-48 w-[120%] -rotate-6 rounded-[50%] bg-gradient-to-r from-primary/90 to-[#f9a03f]/80" />

      <div className="relative grid grid-cols-[1.05fr_1fr] items-center gap-4 px-9 py-12">
        <div>
          <h2 className="text-[2.35rem] font-extrabold leading-[1.05] tracking-tight text-[#14325a]">
            Business <span className="block">Wholesale</span>
            <span className="block whitespace-nowrap text-primary">at Best Prices</span>
          </h2>
          <Swoosh className="mt-2 w-44 text-primary" />
        </div>

        {/* Tilted photo stack */}
        <div className="relative">
          <span aria-hidden className="absolute -top-2 right-2 flex gap-1.5 text-primary">
            <span className="h-4 w-1 -rotate-[25deg] rounded-full bg-current" />
            <span className="h-5 w-1 rounded-full bg-current" />
            <span className="h-4 w-1 rotate-[25deg] rounded-full bg-current" />
          </span>
          {photos.map((p, i) => (
            <div
              key={p.slug}
              className={cn(
                "relative w-[88%] overflow-hidden rounded-2xl border-[5px] border-white bg-white shadow-[0_14px_30px_-12px_rgba(20,50,90,0.45)]",
                tilt[i],
              )}
            >
              <img src={p.src} alt={p.alt} loading="lazy" className="aspect-[16/10] w-full object-cover" />
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}

/** Phones / tablets: a slim version of the panel above the form. */
function BenefitsStrip() {
  return (
    <div className="relative mb-6 overflow-hidden rounded-2xl border border-[#f3e3d3] bg-gradient-to-br from-[#fff8f1] to-[#fff1e4] px-5 py-5 lg:hidden">
      <span aria-hidden className="absolute -right-14 -top-14 size-28 rounded-full bg-primary/85" />
      <p className="relative text-2xl font-extrabold leading-tight tracking-tight text-[#14325a]">
        Business Wholesale <span className="block whitespace-nowrap text-primary">at Best Prices</span>
      </p>
      <Swoosh className="relative mt-1 w-32 text-primary" />
    </div>
  );
}
