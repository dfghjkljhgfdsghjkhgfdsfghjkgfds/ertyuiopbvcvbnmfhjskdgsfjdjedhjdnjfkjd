/**
 * PRODUCT LISTING ENGINE — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Pure functions for filtering, sorting, and paginating products.
 * No React, no side effects — fully testable in isolation.
 *
 * Usage:
 *   const filtered = filterProducts(allProducts, search);
 *   const sorted   = sortProducts(filtered, search.sort ?? "relevance");
 *   const page     = paginateProducts(sorted, search.page ?? 1);
 *   const options  = deriveFilterOptions(allProducts, search);
 */

import type { Product } from "@/lib/products";
import { getDiscountPercent } from "@/lib/products";
import { isProductOutOfStock } from "@/lib/variants";
import {
  type ListingSearch,
  type SortKey,
  PRODUCTS_PER_PAGE,
  splitParam,
} from "@/lib/listingSchema";

// ─── Filter ───────────────────────────────────────────────────────────────────

/**
 * Apply all active filters from `search` to `products`.
 * Returns a new array (does not mutate).
 */
export function filterProducts(products: Product[], search: ListingSearch): Product[] {
  return products.filter((p) => {
    // ── Category ──────────────────────────────────────────────────────────────
    if (search.cat && !(p.categorySlugs ?? [p.categorySlug]).includes(search.cat)) return false;
    if (search.sub && p.subCategorySlug !== search.sub) return false;

    // ── Brand (multi-select, comma-separated) ─────────────────────────────────
    if (search.brand) {
      const brands = splitParam(search.brand);
      if (brands.length > 0 && !brands.includes((p.brand ?? "").toLowerCase())) {
        return false;
      }
    }

    // ── Text search ───────────────────────────────────────────────────────────
    if (search.q) {
      const q = search.q.toLowerCase().trim();
      if (q.length > 0) {
        const haystack = [p.name, p.brand ?? "", p.shortDescription, p.sku ?? "", ...p.tags]
          .join(" ")
          .toLowerCase();

        // Split query into tokens and require at least one token to match
        // This enables partial/fuzzy matching: "sjhel fan" matches products
        // containing "fan" even though "sjhel" is a typo.
        const tokens = q.split(/\s+/).filter((t) => t.length > 0);
        const hasMatch = tokens.some((token) => haystack.includes(token));
        if (!hasMatch) return false;
      }
    }

    // ── Price range ───────────────────────────────────────────────────────────
    if (search.minPrice !== undefined && p.price < search.minPrice) return false;
    if (search.maxPrice !== undefined && p.price > search.maxPrice) return false;

    // ── Minimum discount % ────────────────────────────────────────────────────
    if (search.discount !== undefined) {
      if (getDiscountPercent(p) < search.discount) return false;
    }

    // ── Minimum rating ────────────────────────────────────────────────────────
    if (search.rating !== undefined && p.rating < search.rating) return false;

    // ── In stock ──────────────────────────────────────────────────────────────
    if (search.inStock === "true") {
      // Treat null stockQty as "unlimited" (always in stock)
      if (isProductOutOfStock(p)) return false;
      if (p.trackInventory && p.stockQty !== null && p.stockQty <= 0) return false;
    }

    // ── Attribute filters (lighting-specific) ─────────────────────────────────
    // Each attribute filter is a comma-separated list of option values.
    // A product passes if it has ANY matching option in the given attribute.

    if (search.wattage) {
      const wanted = splitParam(search.wattage);
      if (!matchesAttribute(p, "wattage", wanted)) return false;
    }

    if (search.colorTemp) {
      const wanted = splitParam(search.colorTemp);
      if (!matchesAttribute(p, "colour-temperature", wanted)) return false;
    }

    if (search.color) {
      const wanted = splitParam(search.color);
      if (!matchesAttribute(p, "colour", wanted)) return false;
    }

    if (search.material) {
      const wanted = splitParam(search.material);
      if (!matchesAttribute(p, "material", wanted)) return false;
    }

    if (search.shape) {
      const wanted = splitParam(search.shape);
      if (!matchesAttribute(p, "shape", wanted)) return false;
    }

    // Smart filter — matches tags containing "smart"
    if (search.smart === "true") {
      if (!p.tags.includes("smart")) return false;
    }
    if (search.smart === "false") {
      if (p.tags.includes("smart")) return false;
    }

    // Location filter — matches tags
    if (search.location) {
      const loc = search.location.toLowerCase();
      if (loc === "indoor" && !p.tags.includes("indoor")) return false;
      if (loc === "outdoor" && !p.tags.includes("outdoor")) return false;
    }

    return true;
  });
}

/** Check if a product has any of `wanted` values in a given attribute slug. */
function matchesAttribute(product: Product, attributeSlug: string, wanted: string[]): boolean {
  if (wanted.length === 0) return true;
  const attr = product.attributes.find((a) => a.slug === attributeSlug);
  if (!attr) return false;
  return attr.options.some((opt) => wanted.includes(opt.value.toLowerCase()));
}

// ─── Sort ─────────────────────────────────────────────────────────────────────

/**
 * Score a product against query tokens for relevance sorting.
 * Higher = better match.
 *   4 — all tokens match (full query match)
 *   3 — name contains the full raw query string (exact phrase)
 *   2 — name contains every token
 *   1 — some tokens match
 */
function relevanceScore(product: Product, tokens: string[], rawQ: string): number {
  const name = product.name.toLowerCase();
  const haystackFull = [
    product.name,
    product.brand ?? "",
    product.shortDescription,
    product.sku ?? "",
    ...product.tags,
  ]
    .join(" ")
    .toLowerCase();

  // Exact phrase in name
  if (name.includes(rawQ)) return 4;
  // All tokens in name
  if (tokens.every((t) => name.includes(t))) return 3;
  // All tokens anywhere
  if (tokens.every((t) => haystackFull.includes(t))) return 2;
  // Some tokens match
  return 1;
}

/**
 * Sort `products` according to `sortKey`.
 * Pass `query` when sortKey is "relevance" to rank by search match quality.
 * Returns a new array (does not mutate).
 */
export function sortProducts(products: Product[], sortKey: SortKey, query?: string): Product[] {
  const arr = [...products];
  switch (sortKey) {
    case "newest":
      return arr.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    case "price-asc":
      return arr.sort((a, b) => a.price - b.price);
    case "price-desc":
      return arr.sort((a, b) => b.price - a.price);
    case "rating":
      return arr.sort((a, b) => b.rating - a.rating || b.ratingsCount - a.ratingsCount);
    case "best-selling":
      return arr.sort((a, b) => b.soldCount - a.soldCount);
    case "discount":
      return arr.sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a));
    case "relevance":
    default:
      if (query && query.trim().length > 0) {
        // Query-aware relevance: score by match quality first, then soldCount
        const rawQ = query.toLowerCase().trim();
        const tokens = rawQ.split(/\s+/).filter((t) => t.length > 0);
        return arr.sort((a, b) => {
          const scoreB = relevanceScore(b, tokens, rawQ);
          const scoreA = relevanceScore(a, tokens, rawQ);
          if (scoreB !== scoreA) return scoreB - scoreA;
          return b.soldCount - a.soldCount;
        });
      }
      // No query — newest first so freshly added products appear at the top
      return arr.sort((a, b) => {
        if (a.isFeatured && !b.isFeatured) return -1;
        if (!a.isFeatured && b.isFeatured) return 1;
        // Within the same featured tier, newest product wins
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }
}

// ─── Paginate ─────────────────────────────────────────────────────────────────

export type PaginatedResult = {
  items: Product[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

/**
 * Slice `products` to the given page (1-indexed).
 * Uses PRODUCTS_PER_PAGE from listingSchema.ts.
 */
export function paginateProducts(
  products: Product[],
  page: number,
  perPage: number = PRODUCTS_PER_PAGE,
): PaginatedResult {
  const clampedPage = Math.max(1, page);
  const totalCount = products.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
  const safePage = Math.min(clampedPage, totalPages);
  const start = (safePage - 1) * perPage;
  const items = products.slice(start, start + perPage);

  return {
    items,
    totalCount,
    totalPages,
    currentPage: safePage,
    hasNextPage: safePage < totalPages,
    hasPrevPage: safePage > 1,
  };
}

// ─── Derived filter options ───────────────────────────────────────────────────

/**
 * Derive available filter option values from a product list.
 * Used to populate the filter sidebar with only values that exist in the
 * current result set (avoids showing impossible combinations).
 */
export type FilterOptions = {
  brands: { id: string; count: number }[];
  priceMin: number;
  priceMax: number;
  wattages: { value: string; label: string; count: number }[];
  colorTemps: { value: string; label: string; count: number }[];
  colors: { value: string; label: string; swatch?: string | undefined; count: number }[];
  ratings: { value: number; count: number }[];
  discounts: { minPct: number; count: number }[];
};

export function deriveFilterOptions(products: Product[]): FilterOptions {
  if (products.length === 0) {
    return {
      brands: [],
      priceMin: 0,
      priceMax: 0,
      wattages: [],
      colorTemps: [],
      colors: [],
      ratings: [],
      discounts: [],
    };
  }

  const brandMap = new Map<string, number>();
  const wattageMap = new Map<string, { label: string; count: number }>();
  const ctMap = new Map<string, { label: string; count: number }>();
  const colorMap = new Map<string, { label: string; swatch?: string | undefined; count: number }>();
  const ratingMap = new Map<number, number>();
  let priceMin = Infinity;
  let priceMax = -Infinity;

  for (const p of products) {
    // Brand
    if (p.brand) brandMap.set(p.brand, (brandMap.get(p.brand) ?? 0) + 1);

    // Price range
    if (p.price < priceMin) priceMin = p.price;
    if (p.price > priceMax) priceMax = p.price;

    // Attributes
    for (const attr of p.attributes) {
      if (attr.slug === "wattage") {
        for (const opt of attr.options) {
          const key = opt.value.toLowerCase();
          const cur = wattageMap.get(key);
          wattageMap.set(key, { label: opt.label, count: (cur?.count ?? 0) + 1 });
        }
      }
      if (attr.slug === "colour-temperature") {
        for (const opt of attr.options) {
          const key = opt.value.toLowerCase();
          const cur = ctMap.get(key);
          ctMap.set(key, { label: opt.label, count: (cur?.count ?? 0) + 1 });
        }
      }
      if (attr.slug === "colour") {
        for (const opt of attr.options) {
          const key = opt.value.toLowerCase();
          const cur = colorMap.get(key);
          colorMap.set(key, {
            label: opt.label,
            swatch: opt.swatch,
            count: (cur?.count ?? 0) + 1,
          });
        }
      }
    }

    // Rating buckets (4★, 3★, 2★+)
    const ratingFloor = Math.floor(p.rating);
    ratingMap.set(ratingFloor, (ratingMap.get(ratingFloor) ?? 0) + 1);
  }

  // Discount buckets
  const discountBuckets = [10, 20, 30, 50];
  const discounts = discountBuckets
    .map((minPct) => ({
      minPct,
      count: products.filter((p) => getDiscountPercent(p) >= minPct).length,
    }))
    .filter((d) => d.count > 0);

  return {
    brands: Array.from(brandMap.entries())
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count),
    priceMin: priceMin === Infinity ? 0 : priceMin,
    priceMax: priceMax === -Infinity ? 0 : priceMax,
    wattages: Array.from(wattageMap.entries())
      .map(([value, { label, count }]) => ({ value, label, count }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    colorTemps: Array.from(ctMap.entries())
      .map(([value, { label, count }]) => ({ value, label, count }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    colors: Array.from(colorMap.entries())
      .map(([value, { label, swatch, count }]) => ({ value, label, swatch, count }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    ratings: [4, 3, 2]
      .map((v) => ({
        value: v,
        count: products.filter((p) => p.rating >= v).length,
      }))
      .filter((r) => r.count > 0),
    discounts,
  };
}
