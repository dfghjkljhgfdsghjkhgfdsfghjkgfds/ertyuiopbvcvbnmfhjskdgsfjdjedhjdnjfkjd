/**
 * ADMIN LOGIN PAGE — Battery Mandu (/admin/login)
 * ─────────────────────────────────────────────────────────────────────────────
 * Standalone page — NOT inside the admin layout route.
 * Already-authenticated admins are redirected to /admin/dashboard.
 * Festive Dashain–Tihar backdrop: sunset Himalayas, pagodas, garlands, diyas.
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
  Lightbulb,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { adminLogin } from "@/lib/admin/login-fn";
import { getAdminSessionFn } from "@/lib/admin/session";
import { storeConfig } from "@/config/store";
import { Diya, Kite, MarigoldStrand, StringLights } from "@/components/home/FestiveArt";
import { NepaliPagoda } from "@/components/home/NepaliTemples";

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
        const dest = toPublicAdminPath(redirectTo ?? "/admin/dashboard");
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <FestiveLoginBackdrop />

      <div className="relative z-10 w-full max-w-md">
        {/* Header */}
        <div className="mb-5 text-center">
          <div className="mb-3 inline-flex items-center gap-2.5">
            <span className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-[#2b6bff] to-[#1546d6] text-white shadow-lg">
              <Lightbulb className="size-6" />
            </span>
            <span className="text-left leading-tight">
              <span className="block text-3xl font-extrabold tracking-tight text-slate-900">
                Light <span className="text-[#1d5cff]">Mart</span>
              </span>
              <span className="block text-xs text-slate-600">Brighten Every Home</span>
            </span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Admin Login</h1>
          <p className="mt-1 text-sm text-slate-700">{storeConfig.name} management console</p>
          <Ornament className="mt-2" />
        </div>

        {/* Card */}
        <div className="relative rounded-2xl border border-white/70 bg-white/90 px-6 pb-6 pt-11 shadow-[0_20px_50px_-12px_rgba(122,15,18,0.45)] backdrop-blur-md sm:px-8">
          <CardSwag />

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
                <Mail className="size-4" /> Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@lightmart.com"
                  disabled={mutation.isPending}
                  {...form.register("email")}
                  className={cn(
                    inputCls(!!form.formState.errors.email, mutation.isPending),
                    "pl-9",
                  )}
                />
              </div>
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
              <a
                href={`/forgot-password?for=admin${
                  form.watch("email") ? `&email=${encodeURIComponent(form.watch("email"))}` : ""
                }`}
                className="self-end text-xs font-semibold text-blue-600 hover:underline"
              >
                Forgot password?
              </a>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={mutation.isPending}
              className={cn(
                "relative mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3.5",
                "bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#3b82f6] text-sm font-bold text-white",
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

          <Ornament className="mt-5" />
          <p className="mt-3 text-center text-sm">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 font-medium text-[#1d5cff] hover:underline"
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

// ─── Festive decoration ──────────────────────────────────────────────────────

/** Red divider with a small four-petal flower in the middle. */
function Ornament({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-2", className)} aria-hidden>
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-[#c81e1e]" />
      <svg viewBox="0 0 20 20" className="size-4">
        {[0, 90, 180, 270].map((r) => (
          <circle key={r} cx="10" cy="5" r="3.4" fill="#d81e1e" transform={`rotate(${r} 10 10)`} />
        ))}
        <circle cx="10" cy="10" r="2.6" fill="#f5b52e" />
      </svg>
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-[#c81e1e]" />
    </div>
  );
}

/** Red curtain swag with gold trim, marigold tassels and diyas across the card top. */
function CardSwag() {
  return (
    <div className="pointer-events-none absolute inset-x-0 -top-px" aria-hidden>
      <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="h-8 w-full overflow-visible">
        <path d="M0 0 H400 V6 Q 300 34 200 14 Q 100 34 0 6 Z" fill="#c81e1e" />
        <path
          d="M0 6 Q 100 34 200 14 Q 300 34 400 6"
          stroke="#f5b52e"
          strokeWidth="2.5"
          fill="none"
        />
      </svg>
      <MarigoldStrand className="absolute -left-2 -top-2 h-16 w-4" count={4} />
      <MarigoldStrand className="absolute -right-2 -top-2 h-16 w-4" count={4} />
      <Diya className="absolute -left-4 top-12 h-6 w-7" />
      <Diya className="absolute -right-4 top-12 h-6 w-7" delay={0.5} />
    </div>
  );
}

/** Full-screen sunset scene: Himalayas, temples, garlands, kites, string lights, diyas. */
function FestiveLoginBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {/* sky */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#c9d7f2] via-[#f8d3b0] to-[#f39a5b]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_55%,rgba(255,236,190,0.9),transparent_55%)]" />

      {/* Himalayas */}
      <svg
        viewBox="0 0 1400 400"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-[10%] h-[50%] w-full"
      >
        <path
          d="M0 400 V300 L140 230 L240 280 L380 200 L520 290 L640 250 L760 300 L900 160 L1000 220 L1100 120 L1220 210 L1320 170 L1400 220 V400 Z"
          fill="#b9c3d9"
          opacity="0.85"
        />
        <path
          d="M900 160 L870 190 L900 180 L928 196 Z M1100 120 L1064 158 L1100 146 L1134 166 Z M1320 170 L1296 194 L1320 186 L1342 200 Z M380 200 L356 222 L380 214 L402 226 Z"
          fill="#ffffff"
        />
        <path d="M0 400 V340 Q 350 300 700 340 T 1400 320 V400 Z" fill="#8b5a44" opacity="0.35" />
      </svg>

      {/* ground */}
      <div className="absolute inset-x-0 bottom-0 h-[11%] bg-gradient-to-t from-[#5b3524] to-[#9a6a4c]" />

      {/* temples */}
      <NepaliPagoda
        className="absolute bottom-[9%] left-[-4%] h-[58%] drop-shadow-2xl sm:left-[2%]"
        tiers={3}
        plinth={6}
      />
      <NepaliPagoda
        className="absolute bottom-[10%] right-[5%] hidden h-[32%] md:block"
        tiers={3}
        plinth={4}
      />
      <NepaliPagoda
        className="absolute bottom-[10%] right-[20%] hidden h-[20%] opacity-90 lg:block"
        tiers={2}
        plinth={3}
      />

      {/* diyas along the ground */}
      <div className="absolute inset-x-0 bottom-[2%] flex justify-around px-4">
        {Array.from({ length: 9 }, (_, i) => (
          <Diya
            key={i}
            className={cn("h-9 w-11 md:h-12 md:w-14", i % 2 === 1 && "hidden sm:block")}
            delay={i * 0.25}
          />
        ))}
      </div>

      {/* garlands in the top corners */}
      <div className="absolute left-0 top-0 flex gap-1">
        <MarigoldStrand className="h-56 w-6" count={16} />
        <MarigoldStrand className="h-40 w-5" count={11} />
        <MarigoldStrand className="hidden h-28 w-5 sm:block" count={8} />
      </div>
      <div className="absolute right-0 top-0 flex gap-1">
        <MarigoldStrand className="hidden h-28 w-5 sm:block" count={8} />
        <MarigoldStrand className="h-44 w-5" count={12} />
        <MarigoldStrand className="h-60 w-6" count={17} />
      </div>
      <StringLights className="absolute inset-x-0 top-0 h-10 w-full" bulbs={30} />

      {/* kites */}
      <Kite className="absolute right-[16%] top-[12%] h-16 w-9" colors={["#ef4444", "#facc15"]} />
      <Kite
        className="absolute right-[9%] top-[22%] h-12 w-7"
        colors={["#3b82f6", "#ec4899"]}
        delay={1}
      />
      <Kite
        className="absolute left-[24%] top-[8%] hidden h-10 w-6 md:block"
        colors={["#22c55e", "#f97316"]}
        delay={0.5}
      />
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
