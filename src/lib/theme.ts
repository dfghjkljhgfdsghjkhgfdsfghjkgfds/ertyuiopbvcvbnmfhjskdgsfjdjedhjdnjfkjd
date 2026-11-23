/**
 * SITE THEMES — Battery Mandu storefront
 * ─────────────────────────────────────────────────────────────────────────────
 * One active theme, picked in Admin → Settings → Theme (display.theme):
 *   normal — clean everyday look, no festival decorations
 *   tihar  — Dashain / Tihar: diyas, marigolds, kites, red & gold
 *   holi   — colour splashes, pink & purple accents
 *   winter — navy & cream winter sale, Winter deals row, sale tags
 *
 * Colours live in styles.css under html[data-theme="…"]; components that draw
 * festival art read useSiteTheme().
 */

import * as React from "react";
import { useStoreConfig } from "@/providers/StoreProvider";

export const SITE_THEMES = [
  {
    id: "normal",
    label: "Normal",
    description: "Clean everyday look. No festival decorations.",
    swatch: ["#2563eb", "#0f172a", "#f1f5f9"],
  },
  {
    id: "tihar",
    label: "Dashain / Tihar",
    description: "Diyas, marigolds, kites and the red & gold festive footer.",
    swatch: ["#b3141b", "#ffc94d", "#fff8ec"],
  },
  {
    id: "holi",
    label: "Holi",
    description: "Bright colour splashes with pink & purple accents.",
    swatch: ["#db2777", "#7c3aed", "#facc15"],
  },
  {
    id: "winter",
    label: "Winter Sale",
    description: "Navy & cream winter sale: hero slide, Winter deals row and sale tags.",
    swatch: ["#13233f", "#d7263d", "#f4f1ea"],
  },
] as const;

export type SiteTheme = (typeof SITE_THEMES)[number]["id"];

export const DEFAULT_THEME: SiteTheme = "winter";

export function normalizeTheme(value: unknown): SiteTheme {
  return value === "normal" || value === "tihar" || value === "holi" || value === "winter"
    ? value
    : DEFAULT_THEME;
}

/**
 * Nepali winter (Mangsir–Falgun): 16 Nov – 14 Mar, Nepal time.
 * While it's winter, a saved "tihar" theme (a festival look that's out of
 * season by then) shows as "winter" instead. Normal / Holi / Winter picked
 * in the admin are always respected.
 */
export function isWinterSeason(date = new Date()): boolean {
  const npt = new Date(date.getTime() + (5 * 60 + 45) * 60_000); // UTC → Nepal time
  const m = npt.getUTCMonth(); // 0 = Jan
  const d = npt.getUTCDate();
  return (m === 10 && d >= 16) || m === 11 || m === 0 || m === 1 || (m === 2 && d <= 14);
}

/** Theme the storefront actually shows for a saved admin setting. */
export function activeTheme(saved: unknown): SiteTheme {
  const theme = normalizeTheme(saved);
  return theme === "tihar" && isWinterSeason() ? "winter" : theme;
}

/** Active storefront theme (older cached configs without the setting → default). */
export function useSiteTheme(): SiteTheme {
  return activeTheme(useStoreConfig().display.theme);
}

/** Forces Tihar artwork (diyas, marigolds…) on inside, whatever the theme. */
const TiharArtForced = React.createContext(false);

export function TiharArtScope({ children }: { children: React.ReactNode }) {
  return React.createElement(TiharArtForced.Provider, { value: true }, children);
}

/** True when Tihar artwork should draw here. */
export function useTiharArt(): boolean {
  const forced = React.useContext(TiharArtForced);
  const theme = useSiteTheme();
  return forced || theme === "tihar";
}
