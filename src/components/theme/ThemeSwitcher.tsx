import * as React from "react";
import { Check, Palette, RotateCcw, Type, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  FONT_OPTIONS,
  SITE_THEMES,
  THEME_GROUPS,
  ensureFont,
  fontHref,
  getFontPreview,
  getThemePreview,
  setFontPreview,
  setThemePreview,
  subscribeThemePreview,
  themeFont,
  useSiteTheme,
  type FontFamily,
  type SiteTheme,
} from "@/lib/theme";

/** Previewed theme for this browser (null = store default). */
export function useThemePreview(): SiteTheme | null {
  return React.useSyncExternalStore(subscribeThemePreview, getThemePreview, () => null);
}

/** Previewed font for this browser (null = the theme's own font). */
export function useFontPreview(): FontFamily | null {
  return React.useSyncExternalStore(subscribeThemePreview, getFontPreview, () => null);
}

/** Loads every font once so the picker can show each name in its own font. */
function usePickerFonts(open: boolean) {
  React.useEffect(() => {
    if (!open || document.getElementById("gf-picker-all")) return;
    const l = document.createElement("link");
    l.id = "gf-picker-all";
    l.rel = "stylesheet";
    l.href = fontHref(FONT_OPTIONS.map((f) => f.family));
    document.head.appendChild(l);
  }, [open]);
}

/**
 * THEME SWITCHER — floating palette button (bottom-left) that opens a panel of
 * every storefront theme, grouped Supermart / E-commerce / Grocery, plus a Font
 * picker. Clicking restyles the whole store instantly; choices are remembered
 * on this browser only. The store's real theme is set in Admin → Settings → Theme.
 */
export function ThemeSwitcher() {
  const [open, setOpen] = React.useState(false);
  const preview = useThemePreview();
  const fontPreview = useFontPreview();
  const storeDefault = useSiteTheme();
  const current = preview ?? storeDefault;
  const currentFont = fontPreview ?? themeFont(current);
  const panelRef = React.useRef<HTMLDivElement>(null);
  usePickerFonts(open);

  // Apply the font site-wide (html covers portals: drawers, menus, toasts).
  React.useEffect(() => {
    ensureFont(currentFont);
    const html = document.documentElement;
    if (fontPreview) html.style.setProperty("--theme-font", `"${fontPreview}"`);
    else html.style.removeProperty("--theme-font");
  }, [currentFont, fontPreview]);

  // Admin pages keep the base font.
  React.useEffect(() => () => void document.documentElement.style.removeProperty("--theme-font"), []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const currentTheme = SITE_THEMES.find((t) => t.id === current);

  return (
    <div ref={panelRef} className="fixed bottom-24 left-3 z-50 md:bottom-5 md:left-5">
      {open && (
        <div
          role="dialog"
          aria-label="Choose a theme"
          className="absolute bottom-14 left-0 flex max-h-[min(78vh,640px)] w-[min(92vw,380px)] flex-col overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-[var(--shadow-lg)] animate-in fade-in-0 slide-in-from-bottom-2 duration-150"
        >
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
            <div>
              <p className="text-sm font-bold">Store themes</p>
              <p className="text-xs text-muted-foreground">
                Now showing: <span className="font-semibold text-foreground">{currentTheme?.label}</span> ·{" "}
                <span className="font-semibold text-foreground">{currentFont}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close theme switcher"
              className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
            <section>
              <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <Type className="size-3" /> Font <span className="font-medium normal-case tracking-normal">· works with any theme</span>
              </p>
              <ul className="mt-2 grid grid-cols-2 gap-1.5">
                <li className="col-span-2">
                  <button
                    type="button"
                    onClick={() => setFontPreview(null)}
                    aria-pressed={!fontPreview}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted",
                      !fontPreview ? "border-foreground bg-muted font-semibold" : "border-border",
                    )}
                  >
                    <span>Theme font ({themeFont(current)})</span>
                    {!fontPreview && <Check className="size-3.5" />}
                  </button>
                </li>
                {FONT_OPTIONS.map((f) => {
                  const active = fontPreview === f.family;
                  return (
                    <li key={f.family}>
                      <button
                        type="button"
                        onClick={() => setFontPreview(f.family)}
                        aria-pressed={active}
                        className={cn(
                          "w-full rounded-lg border px-2.5 py-1.5 text-left transition-colors hover:bg-muted",
                          active ? "border-foreground bg-muted" : "border-border",
                        )}
                      >
                        <span className="block truncate text-sm font-semibold" style={{ fontFamily: `"${f.family}"` }}>
                          {f.family}
                        </span>
                        <span className="block truncate text-[10px] text-muted-foreground">{f.style}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {THEME_GROUPS.map((g) => (
              <section key={g.id}>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {g.label} <span className="font-medium normal-case tracking-normal">· {g.hint}</span>
                </p>
                <ul className="mt-2 grid grid-cols-2 gap-2">
                  {SITE_THEMES.filter((t) => t.group === g.id).map((t) => {
                    const active = t.id === current;
                    const [primary, pop, soft] = t.swatch;
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => setThemePreview(t.id === storeDefault ? null : t.id)}
                          aria-pressed={active}
                          title={t.description}
                          className={cn(
                            "w-full overflow-hidden rounded-xl border text-left transition-all hover:shadow-md",
                            active ? "border-foreground ring-2 ring-foreground/20" : "border-border",
                          )}
                        >
                          {/* mini storefront */}
                          <span className="block p-1.5" style={{ background: soft }}>
                            <span className="block h-2 rounded-sm" style={{ background: primary }} />
                            <span className="mt-1 flex gap-1">
                              <span className="h-5 flex-1 rounded-sm bg-white/90" />
                              <span className="h-5 w-6 rounded-sm" style={{ background: pop }} />
                            </span>
                          </span>
                          <span className="flex items-center justify-between gap-1 px-2 py-1.5">
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-bold" style={{ fontFamily: `"${t.font}"` }}>
                                {t.label}
                              </span>
                              <span className="block truncate text-[10px] text-muted-foreground">{t.font}</span>
                            </span>
                            {active && (
                              <span className="grid size-4 shrink-0 place-items-center rounded-full bg-foreground text-background">
                                <Check className="size-3" />
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/40 px-4 py-2.5">
            <p className="text-[11px] leading-tight text-muted-foreground">Preview only — saved on this browser.</p>
            <button
              type="button"
              onClick={() => {
                setThemePreview(null);
                setFontPreview(null);
              }}
              disabled={!preview && !fontPreview}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold hover:bg-muted disabled:opacity-40"
            >
              <RotateCcw className="size-3" /> Store default
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Change store theme"
        className="flex h-11 items-center gap-2 rounded-full bg-foreground pl-3 pr-4 text-sm font-semibold text-background shadow-[var(--shadow-lg)] transition-transform hover:scale-[1.03] active:scale-95"
      >
        <span className="relative grid size-6 place-items-center rounded-full" style={{ background: currentTheme?.swatch[0] }}>
          <Palette className="size-3.5 text-white" />
        </span>
        <span className="hidden sm:inline">Themes</span>
      </button>
    </div>
  );
}
