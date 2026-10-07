/**
 * SETTINGS PAGE — LightMart (/settings)
 * ─────────────────────────────────────────────────────────────────────────────
 * Account management for authenticated users.
 * Redirects guests to /auth.
 *
 * Sections:
 *   • Profile information (edit name + email)
 *   • Change password
 *   • Log out
 */

import { AddressBook } from "@/components/account/AddressBook";
import * as React from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import {
  ChevronRight,
  User,
  MapPin,
  CreditCard,
  Bell,
  Globe,
  LogOut,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ChevronLeft,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shop/PageHeader";
import { useAuth } from "@/providers/AuthProvider";
import { logoutUser, updateProfile, changePassword, getSession } from "@/lib/auth-server";
import { storeConfig } from "@/config/store";

// ─── Route + auth guard ───────────────────────────────────────────────────────

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: `Settings — ${storeConfig.name}` },
      { name: "description", content: "Manage your account, addresses, payments and alerts." },
    ],
  }),
  beforeLoad: async ({ location }) => {
    const session = await getSession();
    if (!session.user) {
      throw redirect({
        to: "/auth",
        search: { redirect: location.href, tab: "login" },
      });
    }
  },
  component: SettingsPage,
});

// ─── Schemas ──────────────────────────────────────────────────────────────────

const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "Must be at least 8 characters")
      .regex(/[A-Z]/, "Must include an uppercase letter")
      .regex(/[0-9]/, "Must include a number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;

// ─── Page ─────────────────────────────────────────────────────────────────────

type Panel =
  "profile" | "password" | "addresses" | "payments" | "notifications" | "language" | null;

function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [activePanel, setActivePanel] = React.useState<Panel>(null);

  // Logout
  const logoutMutation = useMutation({
    mutationFn: () => logoutUser(),
    onSuccess: () => {
      logout();
      navigate({ to: "/" });
    },
  });

  if (!user) return null;

  const groups = [
    {
      title: "Account",
      items: [
        { icon: User, label: "Profile information", panel: "profile" as Panel },
        { icon: MapPin, label: "Delivery addresses", panel: "addresses" as Panel },
        { icon: CreditCard, label: "Payment methods", panel: "payments" as Panel },
      ],
    },
    {
      title: "Preferences",
      items: [
        { icon: Bell, label: "Notifications", panel: "notifications" as Panel },
        { icon: Globe, label: "Language & region", panel: "language" as Panel },
      ],
    },
  ];

  return (
    <>
      <div className="md:hidden">
        <PageHeader title="Settings" />
      </div>

      <main className="mx-auto max-w-3xl px-4 pb-10 md:px-6 md:pt-8">
        {/* User card */}
        <div className="mt-4 flex items-center gap-4 rounded-2xl bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="size-14 shrink-0 rounded-full bg-primary/10 flex items-center justify-center">
            <span className="text-lg font-extrabold text-primary">
              {user.name.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold">{user.name}</p>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>

        {/* Groups */}
        {groups.map((g) => (
          <section key={g.title} className="mt-6">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
              {g.title}
            </h2>
            <ul className="overflow-hidden rounded-2xl bg-card shadow-[var(--shadow-card)]">
              {g.items.map(({ icon: Icon, label, panel }) => (
                <li key={label}>
                  <button
                    onClick={() => setActivePanel(panel)}
                    className="flex w-full items-center gap-3 border-b border-border px-4 py-4 last:border-0 hover:bg-accent transition-colors"
                  >
                    <Icon className="size-5 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate text-left font-semibold">{label}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {/* Security section */}
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
            Security
          </h2>
          <ul className="overflow-hidden rounded-2xl bg-card shadow-[var(--shadow-card)]">
            <li>
              <button
                onClick={() => setActivePanel("password")}
                className="flex w-full items-center gap-3 border-b border-border px-4 py-4 hover:bg-accent transition-colors"
              >
                <User className="size-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate text-left font-semibold">
                  Change password
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
            <li>
              <button
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                className="flex w-full items-center gap-3 px-4 py-4 hover:bg-destructive/8 transition-colors"
              >
                {logoutMutation.isPending ? (
                  <Loader2 className="size-5 shrink-0 animate-spin text-destructive" />
                ) : (
                  <LogOut className="size-5 shrink-0 text-destructive" />
                )}
                <span className="min-w-0 flex-1 truncate text-left font-semibold text-destructive">
                  {logoutMutation.isPending ? "Signing out…" : "Log out"}
                </span>
              </button>
            </li>
          </ul>
        </section>
      </main>

      {/* Slide-over panels */}
      {activePanel === "profile" && (
        <SlidePanel title="Profile Information" onClose={() => setActivePanel(null)}>
          <ProfilePanel
            user={user}
            onSaved={(u) => {
              setUser(u);
              setActivePanel(null);
            }}
          />
        </SlidePanel>
      )}
      {activePanel === "password" && (
        <SlidePanel title="Change Password" onClose={() => setActivePanel(null)}>
          <PasswordPanel onSaved={() => setActivePanel(null)} />
        </SlidePanel>
      )}
      {activePanel === "addresses" && (
        <SlidePanel title="Delivery Addresses" onClose={() => setActivePanel(null)}>
          <AddressBook defaultName={user.name} />
        </SlidePanel>
      )}
      {(activePanel === "payments" ||
        activePanel === "notifications" ||
        activePanel === "language") && (
        <SlidePanel
          title={
            activePanel === "payments"
              ? "Payment Methods"
              : activePanel === "notifications"
                ? "Notifications"
                : "Language & Region"
          }
          onClose={() => setActivePanel(null)}
        >
          <ComingSoonPanel />
        </SlidePanel>
      )}
    </>
  );
}

// ─── Profile panel ────────────────────────────────────────────────────────────

function ProfilePanel({
  user,
  onSaved,
}: {
  user: import("@/lib/auth").PublicUser;
  onSaved: (u: import("@/lib/auth").PublicUser) => void;
}) {
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, email: user.email },
  });

  const mutation = useMutation({
    mutationFn: (data: ProfileValues) => updateProfile({ data }),
    onSuccess: (result) => {
      if (result.success) onSaved(result.user);
    },
  });

  const serverError = !mutation.data?.success ? mutation.data?.error : null;

  return (
    <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))} noValidate className="space-y-5">
      {serverError && <ErrorBanner message={serverError} />}

      <PanelField label="Full name" error={form.formState.errors.name?.message}>
        <input
          type="text"
          {...form.register("name")}
          disabled={mutation.isPending}
          className={fieldClass(!!form.formState.errors.name, mutation.isPending)}
        />
      </PanelField>

      <PanelField label="Email address" error={form.formState.errors.email?.message}>
        <input
          type="email"
          {...form.register("email")}
          disabled={mutation.isPending}
          className={fieldClass(!!form.formState.errors.email, mutation.isPending)}
        />
      </PanelField>

      <SaveButton loading={mutation.isPending} />

      {mutation.data?.success && (
        <p className="flex items-center gap-1.5 text-sm text-success">
          <CheckCircle2 className="size-4" /> Profile updated successfully.
        </p>
      )}
    </form>
  );
}

// ─── Password panel ───────────────────────────────────────────────────────────

function PasswordPanel({ onSaved }: { onSaved: () => void }) {
  const [showCur, setShowCur] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);

  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const mutation = useMutation({
    mutationFn: (data: PasswordValues) => changePassword({ data }),
    onSuccess: (result) => {
      if (result.success) {
        form.reset();
        onSaved();
      }
    },
  });

  const serverError = !mutation.data?.success ? mutation.data?.error : null;

  return (
    <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))} noValidate className="space-y-5">
      {serverError && <ErrorBanner message={serverError} />}

      <PanelField label="Current password" error={form.formState.errors.currentPassword?.message}>
        <div className="relative">
          <input
            type={showCur ? "text" : "password"}
            {...form.register("currentPassword")}
            disabled={mutation.isPending}
            className={cn(
              fieldClass(!!form.formState.errors.currentPassword, mutation.isPending),
              "pr-10",
            )}
          />
          <EyeToggle show={showCur} onToggle={() => setShowCur((s) => !s)} />
        </div>
      </PanelField>

      <PanelField label="New password" error={form.formState.errors.newPassword?.message}>
        <div className="relative">
          <input
            type={showNew ? "text" : "password"}
            {...form.register("newPassword")}
            disabled={mutation.isPending}
            className={cn(
              fieldClass(!!form.formState.errors.newPassword, mutation.isPending),
              "pr-10",
            )}
          />
          <EyeToggle show={showNew} onToggle={() => setShowNew((s) => !s)} />
        </div>
        <PasswordHints password={form.watch("newPassword")} />
      </PanelField>

      <PanelField
        label="Confirm new password"
        error={form.formState.errors.confirmPassword?.message}
      >
        <input
          type="password"
          {...form.register("confirmPassword")}
          disabled={mutation.isPending}
          className={fieldClass(!!form.formState.errors.confirmPassword, mutation.isPending)}
        />
      </PanelField>

      <SaveButton loading={mutation.isPending} label="Update Password" />
    </form>
  );
}

// ─── Coming soon panel ────────────────────────────────────────────────────────

function ComingSoonPanel() {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <div className="size-12 rounded-2xl bg-primary/10 grid place-items-center">
        <CheckCircle2 className="size-6 text-primary" />
      </div>
      <p className="font-semibold text-foreground">Coming Soon</p>
      <p className="text-sm text-muted-foreground">This feature is under development.</p>
    </div>
  );
}

// ─── Shared components ────────────────────────────────────────────────────────

function SlidePanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm animate-in fade-in-0 duration-200"
        onClick={onClose}
      />
      {/* Panel */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-background shadow-2xl animate-in slide-in-from-right duration-300">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-5" />
          </button>
          <h2 className="text-base font-bold text-foreground flex-1">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg hover:bg-accent transition-colors text-muted-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto h-[calc(100%-61px)] px-5 py-6">{children}</div>
      </div>
    </>
  );
}

function PanelField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-semibold text-foreground">{label}</label>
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

function fieldClass(hasError: boolean, disabled: boolean) {
  return cn(
    "w-full rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground",
    "placeholder:text-muted-foreground outline-none transition-colors",
    "focus:ring-2 focus:ring-ring focus:border-ring",
    hasError ? "border-destructive" : "border-border",
    disabled && "opacity-60 cursor-not-allowed",
  );
}

function SaveButton({ loading, label = "Save Changes" }: { loading: boolean; label?: string }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className={cn(
        "flex w-full items-center justify-center gap-2 rounded-xl py-3",
        "text-sm font-bold text-primary-foreground bg-primary",
        "hover:bg-primary-hover active:scale-[0.98] transition-all duration-150",
        loading && "opacity-70 pointer-events-none",
      )}
    >
      {loading ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          {label.includes("Update") ? "Updating…" : "Saving…"}
        </>
      ) : (
        label
      )}
    </button>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5">
      <AlertCircle className="size-4 shrink-0 text-destructive mt-0.5" />
      <p className="text-sm text-destructive">{message}</p>
    </div>
  );
}

function EyeToggle({ show, onToggle }: { show: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={onToggle}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
    >
      {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  );
}

function PasswordHints({ password }: { password: string }) {
  const checks = [
    { label: "At least 8 characters", ok: password.length >= 8 },
    { label: "One uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "One number", ok: /[0-9]/.test(password) },
  ];
  if (!password) return null;
  return (
    <ul className="mt-1.5 space-y-1">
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
