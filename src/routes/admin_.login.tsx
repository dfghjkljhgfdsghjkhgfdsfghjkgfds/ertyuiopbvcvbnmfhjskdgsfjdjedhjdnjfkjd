/**
 * ADMIN LOGIN PAGE — grocery wholesale (/admin/login)
 * ─────────────────────────────────────────────────────────────────────────────
 * Standalone page — NOT inside the admin layout route.
 * Already-authenticated admins are redirected to /admin/dashboard.
 */

import { toPublicAdminPath } from "@/lib/admin-path";
import * as React from "react";
import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { adminLogin } from "@/lib/admin/login-fn";
import { getAdminSessionFn } from "@/lib/admin/session";
import { storeConfig } from "@/config/store";

// ─── Search schema ────────────────────────────────────────────────────────────

const searchSchema = z.object({
  redirect: z.string().optional(),
});

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin_/login")({
  validateSearch: searchSchema,

  beforeLoad: async () => {
    // If already authenticated as admin, skip login
    try {
      const result = await getAdminSessionFn();
      if (result.admin) {
        throw redirect({ to: "/admin/dashboard" });
      }
    } catch (error) {
      // If session check fails, allow login page to load
      if (error instanceof Error && "status" in error) {
        throw error; // Re-throw redirect errors
      }
      // Otherwise, let the login page render
    }
  },

  head: () => ({
    meta: [
      { title: `Admin Login — ${storeConfig.name}` },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),

  component: AdminLoginPage,
});

// ─── Form schema ──────────────────────────────────────────────────────────────

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginValues = z.infer<typeof loginSchema>;

// ─── Page ─────────────────────────────────────────────────────────────────────

function AdminLoginPage() {
  const { redirect: redirectTo } = Route.useSearch();
  const navigate = useNavigate();
  const [showPw, setShowPw] = React.useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const [thrownError, setThrownError] = React.useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (data: LoginValues) => adminLogin({ data }),
    onSuccess: (result) => {
      if (result.success) {
        // Hard navigation ensures the SSR beforeLoad picks up the new session cookie.
        const dest = toPublicAdminPath(redirectTo ?? "/admin/dashboard");
        window.location.href = dest;
      } else {
        setThrownError(null); // clear thrown errors on API-level failure
        form.resetField("password");
      }
    },
    onError: (err: unknown) => {
      console.error("[AdminLogin] mutation error:", err);
      setThrownError("Could not sign in. Check your connection and try again.");
    },
  });

  const serverError =
    thrownError ?? (mutation.data && !mutation.data.success ? mutation.data.error : null);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute inset-0 bg-[#0e2643]" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Header */}
        <div className="mb-5 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Admin Login</h1>
          <p className="mt-1 text-sm text-white/75">{storeConfig.name} management console</p>
        </div>

        {/* Card */}
        <div className="relative rounded-2xl border border-white/10 bg-white px-6 pb-6 pt-7 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.45)] sm:px-8">

          {/* Server error */}
          {serverError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <p className="text-sm text-destructive">{serverError}</p>
            </div>
          )}

          <form
            method="POST"
            onSubmit={form.handleSubmit((d) => mutation.mutate(d))}
            noValidate
            className="space-y-4"
          >
            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-email"
                className="flex items-center gap-2 text-sm font-semibold text-slate-800"
              >
                <Mail className="size-4" /> Email
              </label>
              <input
                id="admin-email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="you@company.com"
                disabled={mutation.isPending}
                aria-invalid={!!form.formState.errors.email}
                {...form.register("email")}
                className={inputCls(!!form.formState.errors.email, mutation.isPending)}
              />
              {form.formState.errors.email && (
                <p className="flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="size-3 shrink-0" />
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-password"
                className="flex items-center gap-2 text-sm font-semibold text-slate-800"
              >
                <Lock className="size-4" /> Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  disabled={mutation.isPending}
                  aria-invalid={!!form.formState.errors.password}
                  {...form.register("password")}
                  className={cn(inputCls(!!form.formState.errors.password, mutation.isPending), "pr-10")}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {form.formState.errors.password && (
                <p className="flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="size-3 shrink-0" />
                  {form.formState.errors.password.message}
                </p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={mutation.isPending}
              className={cn(
                "relative mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3.5",
                "bg-[#e8641f] text-sm font-semibold text-white hover:bg-[#d4561a]",
                "shadow-[0_8px_20px_-6px_rgba(37,99,235,0.7)] transition-all duration-150 hover:brightness-110 active:scale-[0.98]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                mutation.isPending && "pointer-events-none opacity-70",
              )}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  <ShieldCheck className="size-4" />
                  Sign In to Admin
                  <ArrowRight className="absolute right-4 size-4" />
                </>
              )}
            </button>
          </form>
          <p className="mt-3 text-center text-sm">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 font-medium text-[#14325a] hover:underline"
            >
              <ArrowLeft className="size-4" /> Return to store
            </a>
          </p>
          <p className="mt-2 text-center text-[11px] text-slate-500">
            This area is restricted to authorised staff only.
          </p>
        </div>
      </div>
    </div>
  );
}

function inputCls(hasError: boolean, disabled: boolean) {
  return cn(
    "w-full rounded-lg border bg-slate-50/80 px-3 py-2.5 text-sm text-foreground",
    "placeholder:text-muted-foreground outline-none transition-colors duration-150",
    "focus:ring-2 focus:ring-ring focus:border-ring",
    hasError
      ? "border-destructive focus:ring-destructive/40"
      : "border-border hover:border-border/80",
    disabled && "opacity-60 cursor-not-allowed",
  );
}
