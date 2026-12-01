/**
 * THEME — Battery Mandu Admin (/admin/settings/theme)
 * Pick the storefront theme: Normal, Dashain / Tihar or Holi.
 */

import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Loader2, Palette } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState, AdminTableSkeleton } from "@/components/admin/shared/AdminStates";
import { SettingsTabs } from "@/components/admin/settings/SettingsTabs";
import { getAdminStoreConfig, saveAdminSettings } from "@/lib/admin/settings-fn";
import { SITE_THEMES, normalizeTheme, type SiteTheme } from "@/lib/theme";

export const Route = createFileRoute("/admin/settings/theme")({
  head: () => ({ meta: [{ title: "Theme — Battery Mandu Admin" }] }),
  component: ThemeSettingsPage,
});

/** Mini storefront mock-up in the theme's colours. */
const PREVIEW: Record<
  SiteTheme,
  { bar: string; primary: string; footer: string; band: string; art: React.ReactNode }
> = {
  normal: {
    bar: "linear-gradient(90deg,#1e3a8a,#2563eb,#1e3a8a)",
    primary: "#2563eb",
    footer: "#f1f5f9",
    band: "linear-gradient(90deg,#0f172a,#1e293b,#0f172a)",
    art: null,
  },
  tihar: {
    bar: "linear-gradient(90deg,#b30f1f,#e31b23,#b30f1f)",
    primary: "#2563eb",
    footer: "#fff8ec",
    band: "linear-gradient(90deg,#7a0f12,#b3141b,#7a0f12)",
    art: (
      <span className="absolute right-2 top-7 flex gap-0.5 text-sm" aria-hidden>
        🪔🌼🪁
      </span>
    ),
  },
  holi: {
    bar: "linear-gradient(90deg,#db2777,#9333ea,#f59e0b)",
    primary: "#db2777",
    footer: "#fdf4ff",
    band: "linear-gradient(90deg,#5b21b6,#be185d,#5b21b6)",
    art: (
      <span aria-hidden>
        <span className="absolute right-3 top-8 size-5 rounded-full bg-pink-500/60 blur-[2px]" />
        <span className="absolute right-7 top-11 size-4 rounded-full bg-yellow-400/70 blur-[2px]" />
        <span className="absolute left-3 top-12 size-4 rounded-full bg-purple-500/60 blur-[2px]" />
        <span className="absolute left-7 top-8 size-3 rounded-full bg-green-500/60 blur-[2px]" />
      </span>
    ),
  },
  winter: {
    bar: "#0c2147",
    primary: "#2563eb",
    footer: "#f0f7ff",
    band: "#143a73",
    art: (
      <span
        className="absolute right-2 top-7 rounded-full bg-[#e11d48] px-1 text-[8px] font-black uppercase text-white"
        aria-hidden
      >
        Winter sale
      </span>
    ),
  },
};

function ThemeSettingsPage() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "store-config"],
    queryFn: () => getAdminStoreConfig(),
  });
  const saved = normalizeTheme(data?.display.theme);
  const [picked, setPicked] = React.useState<SiteTheme | null>(null);
  const current = picked ?? saved;

  const slideOn = data?.display.festiveHeroSlide ?? true;
  const beamOn = data?.display.navBeam ?? true;
  const beamMutation = useMutation({
    mutationFn: async (on: boolean) => {
      const r = await saveAdminSettings({ data: { values: { "display.navBeam": on } } });
      if (!r.success) throw new Error(Object.values(r.errors)[0] ?? "Could not save.");
      return on;
    },
    onSuccess: (on) => {
      toast.success(on ? "Spaceship light turned on." : "Spaceship light turned off.");
      qc.invalidateQueries({ queryKey: ["admin", "store-config"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const slideMutation = useMutation({
    mutationFn: async (on: boolean) => {
      const r = await saveAdminSettings({ data: { values: { "display.festiveHeroSlide": on } } });
      if (!r.success) throw new Error(Object.values(r.errors)[0] ?? "Could not save.");
      return on;
    },
    onSuccess: (on) => {
      toast.success(on ? "Festival slide is back in the hero slider." : "Festival slide hidden.");
      qc.invalidateQueries({ queryKey: ["admin", "store-config"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const save = useMutation({
    mutationFn: async (theme: SiteTheme) => {
      const r = await saveAdminSettings({ data: { values: { "display.theme": theme } } });
      if (!r.success) throw new Error(Object.values(r.errors)[0] ?? "Could not save.");
      return theme;
    },
    onSuccess: (theme) => {
      toast.success(
        `${SITE_THEMES.find((t) => t.id === theme)?.label} theme is live. Refresh the store to see it.`,
      );
      setPicked(null);
      qc.invalidateQueries({ queryKey: ["admin", "store-config"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <AdminPageHeader
        title="Theme"
        description="Choose how the storefront looks: everyday, Dashain / Tihar or Holi."
      />
      <SettingsTabs />

      {isError ? (
        <AdminErrorState onRetry={() => refetch()} />
      ) : isLoading ? (
        <AdminTableSkeleton rows={3} cols={3} />
      ) : (
        <div className="space-y-5">
          <div
            role="radiogroup"
            aria-label="Storefront theme"
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
          >
            {SITE_THEMES.map((t) => {
              const p = PREVIEW[t.id];
              const selected = current === t.id;
              const live = saved === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPicked(t.id)}
                  className={cn(
                    "group overflow-hidden rounded-2xl border-2 bg-card text-left transition-all",
                    selected
                      ? "border-primary shadow-lg ring-4 ring-primary/15"
                      : "border-border hover:border-primary/40 hover:shadow-md",
                  )}
                >
                  {/* Mock-up */}
                  <div className="relative h-36 overflow-hidden border-b border-border bg-white">
                    <div className="h-3.5" style={{ background: p.bar }} />
                    <div className="flex items-center gap-1.5 px-3 py-2">
                      <span className="size-3 rounded" style={{ background: p.primary }} />
                      <span className="h-1.5 w-12 rounded bg-slate-300" />
                      <span className="ml-auto h-3 w-16 rounded-full bg-slate-100" />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 px-3">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="rounded-md border border-slate-100 p-1">
                          <div className="h-6 rounded bg-slate-100" />
                          <div className="mt-1 h-1 w-3/4 rounded bg-slate-200" />
                          <div
                            className="mt-1 h-2 w-full rounded-sm"
                            style={{ background: p.primary }}
                          />
                        </div>
                      ))}
                    </div>
                    <div
                      className="absolute inset-x-0 bottom-0 h-7"
                      style={{ background: p.footer }}
                    >
                      <div
                        className="absolute inset-x-0 bottom-0 h-3"
                        style={{ background: p.band }}
                      />
                    </div>
                    {p.art}
                  </div>

                  <div className="space-y-1 p-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{t.label}</span>
                      {live && (
                        <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-bold uppercase text-success">
                          Live
                        </span>
                      )}
                      {selected && <CheckCircle2 className="ml-auto size-5 text-primary" />}
                    </div>
                    <p className="text-xs text-muted-foreground">{t.description}</p>
                    <div className="flex gap-1 pt-1">
                      {t.swatch.map((c) => (
                        <span
                          key={c}
                          className="size-4 rounded-full border border-black/10"
                          style={{ background: c }}
                        />
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-4">
            <input
              type="checkbox"
              checked={slideOn}
              disabled={slideMutation.isPending}
              onChange={(e) => slideMutation.mutate(e.target.checked)}
              className="mt-0.5 size-4 accent-primary"
            />
            <span className="flex-1">
              <span className="block text-sm font-semibold text-foreground">
                Built-in festival slide
              </span>
              <span className="block text-xs text-muted-foreground">
                The red Dashain / Tihar slide (“Shop Festival Deals”) shown first in the homepage
                hero slider. Works with every theme.
              </span>
            </span>
            {slideMutation.isPending && (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            )}
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-4">
            <input
              type="checkbox"
              checked={beamOn}
              disabled={beamMutation.isPending}
              onChange={(e) => beamMutation.mutate(e.target.checked)}
              className="mt-0.5 size-4 accent-primary"
            />
            <span className="flex-1">
              <span className="block text-sm font-semibold text-foreground">
                Spaceship light on the mobile bottom nav
              </span>
              <span className="block text-xs text-muted-foreground">
                A glowing bar with a soft light beam above the active tab (Home, Category, Wishlist,
                Profile). Off = a plain coloured icon and label.
              </span>
            </span>
            {/* Mini preview */}
            <span
              className="relative hidden h-12 w-16 shrink-0 overflow-hidden rounded-md border border-border bg-white sm:block"
              aria-hidden
            >
              {beamOn && (
                <>
                  <span className="absolute left-1/2 top-0 h-[3px] w-7 -translate-x-1/2 rounded-b-full bg-primary" />
                  <span
                    className="absolute left-1/2 top-[3px] h-8 w-11 -translate-x-1/2 bg-gradient-to-b from-primary/30 to-transparent"
                    style={{ clipPath: "polygon(22% 0, 78% 0, 100% 100%, 0 100%)" }}
                  />
                </>
              )}
              <span className="absolute bottom-2 left-1/2 size-4 -translate-x-1/2 rounded bg-primary/80" />
            </span>
            {beamMutation.isPending && (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            )}
          </label>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
            <Palette className="size-5 text-primary" />
            <p className="flex-1 text-sm text-muted-foreground">
              {current === saved ? (
                <>
                  <b className="text-foreground">
                    {SITE_THEMES.find((t) => t.id === saved)?.label}
                  </b>{" "}
                  is live on the store.
                </>
              ) : (
                <>
                  Switch the store to{" "}
                  <b className="text-foreground">
                    {SITE_THEMES.find((t) => t.id === current)?.label}
                  </b>
                  ?
                </>
              )}
            </p>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent"
            >
              <ExternalLink className="size-3.5" /> View store
            </a>
            <button
              type="button"
              disabled={current === saved || save.isPending}
              onClick={() => save.mutate(current)}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
            >
              {save.isPending && <Loader2 className="size-4 animate-spin" />}
              Apply theme
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
