/**
 * ADMIN LOGIN PAGE — LightMart (/admin/login)
 * ─────────────────────────────────────────────────────────────────────────────
 * Standalone page — NOT inside the admin layout route.
 * Already-authenticated admins are redirected to /admin/dashboard.
 */

import * as React from "react";
import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { Eye, EyeOff, Loader2, AlertCircle, ShieldCheck } from "lucide-react";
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
      if (error instanceof Error && 'status' in error) {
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
  email: z.string().email("Enter a valid email address"),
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
      console.log("[AdminLogin] onSuccess result:", result);
      if (result.success) {
        // Hard navigation ensures the SSR beforeLoad picks up the new session cookie.
        const dest = redirectTo ?? "/admin/dashboard";
        console.log("[AdminLogin] Navigating to:", dest);
        window.location.href = dest;
      } else {
        setThrownError(null); // clear thrown errors on API-level failure
      }
    },
    onError: (err: unknown) => {
      console.error("[AdminLogin] mutation error:", err);
      const msg = err instanceof Error ? err.message : String(err);
      setThrownError(msg);
    },
  });

  const serverError =
    thrownError ?? (mutation.data && !mutation.data.success ? mutation.data.error : null);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center size-14 rounded-2xl bg-primary/10 mb-4">
            <ShieldCheck className="size-7 text-primary" />
          </div>
          <h1 className="text-2xl font-extrabold text-foreground tracking-tight">Admin Login</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {storeConfig.name} management console
          </p>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-card)] p-6">
          {/* Server error */}
          {serverError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5">
              <AlertCircle className="size-4 shrink-0 text-destructive mt-0.5" />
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
              <label className="text-sm font-semibold text-foreground">Email address</label>
              <input
                type="email"
                autoComplete="email"
                placeholder="admin@lightmart.com"
                disabled={mutation.isPending}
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
              <label className="text-sm font-semibold text-foreground">Password</label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  disabled={mutation.isPending}
                  {...form.register("password")}
                  className={cn(
                    inputCls(!!form.formState.errors.password, mutation.isPending),
                    "pr-10",
                  )}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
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
                "mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3",
                "text-sm font-bold text-primary-foreground bg-primary",
                "hover:bg-primary-hover active:scale-[0.98] transition-all duration-150",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                mutation.isPending && "opacity-70 pointer-events-none",
              )}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                "Sign In to Admin"
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <p className="mt-6 text-center text-xs text-muted-foreground">
          This area is restricted to authorised staff only.
          <br />
          <a href="/" className="text-primary hover:underline">
            ← Return to store
          </a>
        </p>
      </div>
    </div>
  );
}

function inputCls(hasError: boolean, disabled: boolean) {
  return cn(
    "w-full rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground",
    "placeholder:text-muted-foreground outline-none transition-colors duration-150",
    "focus:ring-2 focus:ring-ring focus:border-ring",
    hasError
      ? "border-destructive focus:ring-destructive/40"
      : "border-border hover:border-border/80",
    disabled && "opacity-60 cursor-not-allowed",
  );
}
