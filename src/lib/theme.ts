/**
 * SITE THEMES — storefront looks
 * ─────────────────────────────────────────────────────────────────────────────
 * The store's live theme is picked in Admin → Settings → Theme (display.theme).
 * Shoppers/staff can preview any theme with the floating Theme switcher — that
 * choice is stored in localStorage only (THEME_PREVIEW_KEY) and overrides the
 * store default on that browser.
 *
 * Each theme lives in styles.css under html[data-theme="…"] and changes more
 * than colour: font family, corner roundness, header nav bar, top bar, footer,
 * page background and the "pop" colour used for deals.
 */

import { useStoreConfig } from "@/providers/StoreProvider";

export type ThemeGroup = "business" | "supermart" | "ecommerce" | "grocery";

export const THEME_GROUPS: { id: ThemeGroup; label: string; hint: string }[] = [
  { id: "business", label: "Business", hint: "Calm, professional, B2B" },
  { id: "supermart", label: "Supermart", hint: "Loud, busy, deal-driven" },
  { id: "ecommerce", label: "E-commerce", hint: "Clean, modern marketplace" },
  { id: "grocery", label: "Grocery", hint: "Fresh, natural, friendly" },
];

export const SITE_THEMES = [
  // ── Business ──
  {
    id: "pro",
    group: "business",
    label: "Professional Orange",
    description: "Cream & white, orange nav and buttons, navy text — 60/30/10.",
    font: "Inter",
    swatch: ["#f56808", "#153153", "#faf9f6"],
  },
  // ── Supermart ──
  {
    id: "market",
    group: "supermart",
    label: "Market Orange",
    description: "Bright orange nav, charcoal bars, tomato-red deals.",
    font: "Plus Jakarta Sans",
    swatch: ["#f26b1d", "#e0322a", "#fff7ed"],
  },
  {
    id: "megamart",
    group: "supermart",
    label: "Mega Mart Blue",
    description: "Royal blue bars with hot-magenta offers and yellow accents.",
    font: "Rubik",
    swatch: ["#0b5fb0", "#e5007e", "#eef5fd"],
  },
  {
    id: "hyper",
    group: "supermart",
    label: "Hyper Red",
    description: "Bold red & sunshine yellow — square, punchy hypermarket.",
    font: "Montserrat",
    swatch: ["#d71920", "#ffcc00", "#fff5f5"],
  },
  // ── E-commerce ──
  {
    id: "midnight",
    group: "ecommerce",
    label: "Midnight Amber",
    description: "Deep navy bars with amber buttons — marketplace classic.",
    font: "Inter",
    swatch: ["#f59e0b", "#131a2a", "#f3f4f6"],
  },
  {
    id: "violet",
    group: "ecommerce",
    label: "Violet Pop",
    description: "Purple with pink deals, extra-rounded cards — app-like.",
    font: "Outfit",
    swatch: ["#6d28d9", "#ec4899", "#f6f3ff"],
  },
  {
    id: "mono",
    group: "ecommerce",
    label: "Mono Minimal",
    description: "Black & white with a lime highlight — sharp and premium.",
    font: "Space Grotesk",
    swatch: ["#111111", "#a3e635", "#fafafa"],
  },
  {
    id: "ocean",
    group: "ecommerce",
    label: "Ocean Teal",
    description: "Cool teal with a sunny yellow pop — clean and modern.",
    font: "DM Sans",
    swatch: ["#0f766e", "#eab308", "#f0fdfa"],
  },
  // ── Grocery ──
  {
    id: "fresh",
    group: "grocery",
    label: "Fresh Green",
    description: "Leafy green with a tangerine pop — the classic grocery look.",
    font: "Nunito",
    swatch: ["#15803d", "#f97316", "#f0fdf4"],
  },
  {
    id: "organic",
    group: "grocery",
    label: "Organic Olive",
    description: "Earthy olive, terracotta and cream — farmers-market feel.",
    font: "Lora",
    swatch: ["#4d7c0f", "#c2410c", "#fbf7ec"],
  },
  {
    id: "harvest",
    group: "grocery",
    label: "Harvest Orange",
    description: "Warm orange and deep green — farm-stand feel.",
    font: "Baloo 2",
    swatch: ["#ea580c", "#166534", "#fff7ed"],
  },
  {
    id: "berry",
    group: "grocery",
    label: "Berry Red",
    description: "Raspberry red with a lime pop — bold and appetising.",
    font: "Poppins",
    swatch: ["#be123c", "#65a30d", "#fff1f2"],
  },
] as const;

export type SiteTheme = (typeof SITE_THEMES)[number]["id"];

export const DEFAULT_THEME: SiteTheme = "pro";

const IDS = new Set<string>(SITE_THEMES.map((t) => t.id));

export function normalizeTheme(value: unknown): SiteTheme {
  return typeof value === "string" && IDS.has(value) ? (value as SiteTheme) : DEFAULT_THEME;
}

/** Theme the storefront actually shows for a saved admin setting. */
export function activeTheme(saved: unknown): SiteTheme {
  return normalizeTheme(saved);
}

/** Store's default theme from admin settings (older cached configs → default). */
export function useSiteTheme(): SiteTheme {
  return activeTheme(useStoreConfig().display.theme);
}

// ─── Fonts ───────────────────────────────────────────────────────────────────
//
// Google Fonts used by themes and the switcher's Font picker. Each font is
// loaded on demand (one <link> per font) so the store only downloads the font
// it is actually showing.

export const FONT_OPTIONS = [
  { family: "Plus Jakarta Sans", style: "Modern", q: "Plus+Jakarta+Sans:wght@400;500;600;700;800" },
  { family: "Poppins", style: "Geometric", q: "Poppins:wght@400;500;600;700;800" },
  { family: "Rubik", style: "Bold & round", q: "Rubik:wght@400;500;600;700;800" },
  { family: "Montserrat", style: "Wide", q: "Montserrat:wght@400;500;600;700;800" },
  { family: "Inter", style: "Clean UI", q: "Inter:wght@400;500;600;700;800" },
  { family: "Outfit", style: "Rounded geometric", q: "Outfit:wght@400;500;600;700;800" },
  { family: "Space Grotesk", style: "Techy", q: "Space+Grotesk:wght@400;500;600;700" },
  { family: "DM Sans", style: "Soft", q: "DM+Sans:opsz,wght@9..40,400..800" },
  { family: "Nunito", style: "Friendly", q: "Nunito:wght@400;600;700;800" },
  { family: "Baloo 2", style: "Playful", q: "Baloo+2:wght@400;500;600;700;800" },
  { family: "Quicksand", style: "Light & round", q: "Quicksand:wght@400;500;600;700" },
  { family: "Lora", style: "Serif · organic", q: "Lora:wght@400;500;600;700" },
  { family: "Roboto Slab", style: "Slab · market", q: "Roboto+Slab:wght@400;500;600;700;800" },
  { family: "Mukta", style: "Hindi + English", q: "Mukta:wght@400;500;600;700;800" },
] as const;

export type FontFamily = (typeof FONT_OPTIONS)[number]["family"];

const FONT_Q: Record<string, string> = Object.fromEntries(FONT_OPTIONS.map((f) => [f.family, f.q]));
const THEME_FONT: Record<string, string> = Object.fromEntries(SITE_THEMES.map((t) => [t.id, t.font]));

export function themeFont(theme: SiteTheme): FontFamily {
  return THEME_FONT[theme] as FontFamily;
}

export function fontHref(families: readonly string[]): string {
  const qs = families.filter((f) => FONT_Q[f]).map((f) => `family=${FONT_Q[f]}`);
  return `https://fonts.googleapis.com/css2?${qs.join("&")}&display=swap`;
}

/** Adds the Google Fonts stylesheet for `family` once (client only). */
export function ensureFont(family: string) {
  if (typeof document === "undefined" || !FONT_Q[family]) return;
  const id = `gf-${family.replace(/\s+/g, "-").toLowerCase()}`;
  if (document.getElementById(id)) return;
  const l = document.createElement("link");
  l.id = id;
  l.rel = "stylesheet";
  l.href = fontHref([family]);
  document.head.appendChild(l);
}

// ─── Per-browser preview (Theme switcher) ────────────────────────────────────

export const THEME_PREVIEW_KEY = "ads-theme-preview-v2";
export const FONT_PREVIEW_KEY = "ads-font-preview-v2";
const FONT_SET = new Set<string>(FONT_OPTIONS.map((f) => f.family));
const listeners = new Set<() => void>();

function read<T extends string>(key: string, valid: Set<string>): T | null {
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(key);
    return v && valid.has(v) ? (v as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* private mode — still apply for this page view */
  }
  listeners.forEach((l) => l());
}

export const getThemePreview = () => read<SiteTheme>(THEME_PREVIEW_KEY, IDS);
export const setThemePreview = (theme: SiteTheme | null) => write(THEME_PREVIEW_KEY, theme);
export const getFontPreview = () => read<FontFamily>(FONT_PREVIEW_KEY, FONT_SET);
export const setFontPreview = (font: FontFamily | null) => write(FONT_PREVIEW_KEY, font);

export function subscribeThemePreview(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => (e.key === THEME_PREVIEW_KEY || e.key === FONT_PREVIEW_KEY) && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Runs in <head> before first paint: applies the previewed theme and font and
 * starts loading the font the page will show (no flash of the wrong look).
 * Skipped on /admin, which keeps the base look.
 */
export const THEME_PREVIEW_SCRIPT = `(function(){try{if(location.pathname.indexOf("/admin")===0)return;var h=document.documentElement,ids=${JSON.stringify([...IDS])},tf=${JSON.stringify(THEME_FONT)},fq=${JSON.stringify(FONT_Q)};var t=localStorage.getItem("${THEME_PREVIEW_KEY}");if(t&&ids.indexOf(t)>-1)h.setAttribute("data-theme",t);else t=h.getAttribute("data-theme");var f=localStorage.getItem("${FONT_PREVIEW_KEY}");if(f&&fq[f])h.style.setProperty("--theme-font",'"'+f+'"');else f=tf[t];if(f&&fq[f]){var l=document.createElement("link");l.id="gf-"+f.replace(/\s+/g,"-").toLowerCase();l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family="+fq[f]+"&display=swap";document.head.appendChild(l);}}catch(e){}})();`;
