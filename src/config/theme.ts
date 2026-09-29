/**
 * THEME CONFIGURATION
 * ─────────────────────────────────────────────────────────────────────────────
 * JavaScript-side companion to styles.css.
 *
 * WHY THIS EXISTS
 * ────────────────────────────────────────────────────────────────────────────
 * CSS custom properties in styles.css drive all Tailwind colour utilities.
 * This file exposes the SAME design decisions as typed TypeScript constants so
 * that:
 *   • Components can make decisions based on theme values (e.g. border-radius)
 *   • The theme can be swapped for a different store without touching components
 *   • Runtime style injection (e.g. dynamic hue override) has a single source
 *
 * TO REBRAND FOR ANOTHER STORE
 * ────────────────────────────────────────────────────────────────────────────
 * 1. Change `brand.hue` — the entire palette shifts automatically (CSS hue var)
 * 2. Adjust `brand.chroma` for more/less colour saturation
 * 3. Update `fonts.sans` if you want a different typeface
 * 4. Adjust `radius` scale if the store prefers sharper/rounder corners
 *
 * The CSS file (styles.css) and this file must stay in sync.
 * When you add a new token here, add the corresponding CSS variable there.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type ThemeConfig = {
  /**
   * Brand identity — drives the primary colour palette.
   * `hue` is an oklch hue angle (0–360). Changing it shifts ALL brand colours.
   */
  brand: {
    /** oklch hue 0–360. 255 = indigo-violet (LightMart default) */
    hue: number;
    /** oklch chroma 0–0.37. Higher = more saturated. 0.22 = vivid but not neon */
    chroma: number;
  };

  /**
   * Border-radius scale used by components.
   * Maps to the CSS --radius-* custom properties.
   * Components reference these keys — not raw pixel values.
   */
  radius: {
    /** Hairline — tags, micro chips */
    xs:   string;
    /** Inputs, small buttons */
    sm:   string;
    /** Default interactive elements */
    md:   string;
    /** Cards, panels, modals */
    lg:   string;
    /** Large cards, hero banners */
    xl:   string;
    /** Section containers */
    "2xl": string;
    /** Full pill */
    full: string;
  };

  /**
   * Typography stack.
   * Only `sans` is used in the main UI. Mono is for code/debug displays.
   */
  fonts: {
    sans: string;
    mono: string;
  };

  /**
   * Semantic colour names used in component className strings.
   * These are Tailwind token names (e.g. "primary" maps to bg-primary / text-primary).
   * Change the mapping here if you rename tokens in styles.css.
   */
  colors: {
    /** Main CTA colour — buttons, active states, links */
    primary:     string;
    /** Subtle tinted surface */
    secondary:   string;
    /** Page background */
    background:  string;
    /** Card / panel surface */
    card:        string;
    /** Default text */
    foreground:  string;
    /** Subdued text — labels, placeholders */
    muted:       string;
    /** Current selling price */
    price:       string;
    /** Strikethrough compare-at price */
    compare:     string;
    /** Star rating fill */
    star:        string;
    /** Wishlist heart */
    heart:       string;
    /** In-stock / confirmation */
    success:     string;
    /** Low-stock / caution */
    warning:     string;
    /** Error / delete */
    destructive: string;
  };

  /**
   * Badge tone → semantic colour token mapping.
   * Used by ProductBadge to resolve bg/text classes from a tone key.
   */
  badgeTones: {
    sale: { bg: string; text: string };
    new:  { bg: string; text: string };
    hot:  { bg: string; text: string };
    off:  { bg: string; text: string };
  };

  /**
   * Shadow token names (map to CSS custom properties via Tailwind utilities).
   * Components use these string values in className props.
   */
  shadows: {
    card: string;
    nav:  string;
    sm:   string;
    md:   string;
    lg:   string;
  };
};

// ─── LightMart Theme ─────────────────────────────────────────────────────────

export const themeConfig: ThemeConfig = {
  brand: {
    hue:    255, // indigo-violet — trustworthy, electrical/tech
    chroma: 0.22,
  },

  radius: {
    xs:    "2px",
    sm:    "4px",
    md:    "6px",
    lg:    "8px",
    xl:    "12px",
    "2xl": "16px",
    full:  "9999px",
  },

  fonts: {
    sans: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    mono: 'ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, monospace',
  },

  colors: {
    primary:     "primary",
    secondary:   "secondary",
    background:  "background",
    card:        "card",
    foreground:  "foreground",
    muted:       "muted",
    price:       "price",
    compare:     "compare",
    star:        "star",
    heart:       "heart",
    success:     "success",
    warning:     "warning",
    destructive: "destructive",
  },

  badgeTones: {
    sale: { bg: "bg-sale",  text: "text-sale-foreground" },
    new:  { bg: "bg-new",   text: "text-new-foreground"  },
    hot:  { bg: "bg-hot",   text: "text-hot-foreground"  },
    off:  { bg: "bg-off",   text: "text-off-foreground"  },
  },

  shadows: {
    card: "shadow-card",
    nav:  "shadow-nav",
    sm:   "shadow-sm",
    md:   "shadow-md",
    lg:   "shadow-lg",
  },
};

/**
 * Inject brand CSS variables into the document root at runtime.
 * Call this once on app start if you need to override the default theme
 * from JS (e.g. for a white-label multi-store build that reads brand config
 * from an API response).
 *
 * @example
 *   injectBrandTokens({ hue: 160, chroma: 0.18 }); // green brand
 */
export function injectBrandTokens(
  brand: Partial<ThemeConfig["brand"]>,
  root: HTMLElement = document.documentElement,
): void {
  if (brand.hue !== undefined) {
    root.style.setProperty("--brand-hue", String(brand.hue));
  }
  if (brand.chroma !== undefined) {
    root.style.setProperty("--brand-chroma", String(brand.chroma));
  }
}
