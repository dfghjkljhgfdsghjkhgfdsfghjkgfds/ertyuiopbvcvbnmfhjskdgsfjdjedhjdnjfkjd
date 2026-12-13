/**
 * BANNER COLOURS — ADS Wholesaler (client-safe)
 * Hero banners store either a Tailwind class (legacy, e.g. "bg-primary") or a
 * CSS colour picked in the admin (e.g. "#1e3a8a"). These helpers turn either
 * form into className + inline style.
 */

import type * as React from "react";

export function isCssColor(v: string | null | undefined): v is string {
  return !!v && /^(#|rgb|hsl)/i.test(v.trim());
}

export function bgColorProps(v: string | null | undefined): {
  className?: string;
  style?: React.CSSProperties;
} {
  if (isCssColor(v)) return { style: { background: v } };
  return v ? { className: v } : {};
}

export function textColorProps(v: string | null | undefined): {
  className?: string;
  style?: React.CSSProperties;
} {
  if (isCssColor(v)) return { style: { color: v } };
  return v ? { className: v } : {};
}

/** Eyebrow chip: a soft tint of the text colour. */
export function accentStyle(text: string): React.CSSProperties {
  return { background: `color-mix(in srgb, ${text} 16%, transparent)` };
}

/** Readable text colour (#111827 / #ffffff) for a picked background. */
export function contrastText(hex: string): string {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#ffffff";
  let h = m[1]!;
  if (h.length === 3) h = h.replace(/./g, "$&$&");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return lum > 0.6 ? "#111827" : "#ffffff";
}
