/**
 * LISTING SEARCH SCHEMA — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Single source of truth for all URL search parameters used across every
 * product listing surface: /shop, category pages, search results, brand pages.
 *
 * Defined here (not inside shop.tsx) so it can be imported by:
 *   • src/routes/shop.tsx          (validateSearch)
 *   • src/lib/listing.ts           (filter/sort engine)
 *   • src/components/shop/...      (filter sidebar, mobile bar)
 *
 * PARAMETER REFERENCE
 * ─────────────────────────────────────────────────────────────────────────────
 *   q          Text search — matches name, brand, tags, description
 *   cat        Category slug  (/shop?cat=bulbs)
 *   sub        Subcategory slug (/shop?cat=bulbs&sub=e27-bulbs)
 *   brand      Brand id (/shop?brand=lumina) — comma-separated for multi
 *   minPrice   Minimum price (inclusive, in store currency)
 *   maxPrice   Maximum price (inclusive, in store currency)
 *   discount   Minimum discount % — e.g. "10" = at least 10% off
 *   rating     Minimum average rating — e.g. "4" = 4★ and above
 *   inStock    "true" = only show products with stockQty > 0
 *   sort       Sort order key (see SortKey)
 *   page       Current page (1-indexed, used with PRODUCTS_PER_PAGE)
 */

import { z } from "zod";

// ─── Sort keys ────────────────────────────────────────────────────────────────

export const SORT_KEYS = [
  "relevance",
  "newest",
  "price-asc",
  "price-desc",
  "rating",
  "best-selling",
  "discount",
] as const;

export type SortKey = (typeof SORT_KEYS)[number];

export const SORT_LABELS: Record<SortKey, string> = {
  relevance: "Best match",
  newest: "Newest",
  "price-asc": "Price: Low to High",
  "price-desc": "Price: High to Low",
  rating: "Highest Rated",
  "best-selling": "Best Selling",
  discount: "Biggest saving",
};

/** Sort choices offered in the UI (rating / best-selling stay valid in URLs). */
export const SORT_MENU: SortKey[] = ["relevance", "newest", "price-asc", "price-desc", "discount"];

/** Sorts that need prices — hidden from guests, who don't see prices. */
export const PRICE_SORTS: SortKey[] = ["price-asc", "price-desc", "discount"];

// ─── Pagination ───────────────────────────────────────────────────────────────

export const PRODUCTS_PER_PAGE = 20;

// ─── Zod schema ───────────────────────────────────────────────────────────────

export const listingSearchSchema = z.object({
  // ── Context params ──────────────────────────────────────────────────────────
  q: z.string().optional(),
  cat: z.string().optional(),
  sub: z.string().optional(),
  brand: z.string().optional(), // comma-separated brand ids

  // ── Price range ─────────────────────────────────────────────────────────────
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),

  // ── Filter params ───────────────────────────────────────────────────────────
  discount: z.coerce.number().optional(), // minimum discount %
  rating: z.coerce.number().optional(), // minimum star rating

  // ── Boolean flags ───────────────────────────────────────────────────────────
  inStock: z.enum(["true", "false"]).optional(),

  // ── Product attribute filters (lighting-specific) ───────────────────────────
  // All accept comma-separated values for multi-select
  wattage: z.string().optional(), // e.g. "9w,12w"
  colorTemp: z.string().optional(), // e.g. "3000k,6500k"
  color: z.string().optional(), // e.g. "white,black"
  lightType: z.string().optional(), // e.g. "led,halogen"
  material: z.string().optional(), // e.g. "glass,metal"
  shape: z.string().optional(), // e.g. "round,square"
  location: z.string().optional(), // "indoor" | "outdoor" | "both"
  smart: z.enum(["true", "false"]).optional(), // smart / non-smart

  // ── Sorting + pagination ─────────────────────────────────────────────────────
  sort: z.enum(SORT_KEYS).optional(),
  view: z.enum(["grid", "list"]).optional(),
  page: z.coerce.number().optional(),
});

export type ListingSearch = z.infer<typeof listingSearchSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Split a comma-separated param value into a clean string array. */
export function splitParam(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/** Join an array of values back into a comma-separated param string. */
export function joinParam(values: string[]): string {
  return values.join(",");
}

/** Count how many active (non-empty) filter params are set in a search object. */
export function countActiveFilters(search: ListingSearch): number {
  // Context params (q, cat, sub, brand) are not counted as "filters"
  const filterKeys: (keyof ListingSearch)[] = [
    "minPrice",
    "maxPrice",
    "discount",
    "rating",
    "inStock",
    "wattage",
    "colorTemp",
    "color",
    "lightType",
    "material",
    "shape",
    "location",
    "smart",
  ];
  return filterKeys.filter((k) => search[k] !== undefined && search[k] !== "").length;
}
