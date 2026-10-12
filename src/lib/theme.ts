/**
 * SITE THEMES — Battery Mandu storefront
 * ─────────────────────────────────────────────────────────────────────────────
 * One active theme, picked in Admin → Settings → Theme (display.theme):
 *   normal — clean everyday look, no festival decorations
 *   tihar  — Dashain / Tihar: diyas, marigolds, kites, red & gold
 *   holi   — colour splashes, pink & purple accents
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
] as const;

export type SiteTheme = (typeof SITE_THEMES)[number]["id"];

export const DEFAULT_THEME: SiteTheme = "tihar";

export function normalizeTheme(value: unknown): SiteTheme {
  return value === "normal" || value === "tihar" || value === "holi" ? value : DEFAULT_THEME;
}

/** Active storefront theme (older cached configs without the setting → default). */
export function useSiteTheme(): SiteTheme {
  return normalizeTheme(useStoreConfig().display.theme);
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
