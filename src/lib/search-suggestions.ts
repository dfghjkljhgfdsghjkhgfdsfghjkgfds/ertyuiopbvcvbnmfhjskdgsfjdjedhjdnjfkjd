/**
 * SEARCH SUGGESTIONS — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides auto-complete suggestions for the search bar.
 * Returns products (photo + price, open the product page), brands, categories
 * and popular search terms.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── Schema ───────────────────────────────────────────────────────────────────

const searchSuggestionsSchema = z.object({
  query: z.string().min(1).max(100),
});

// ─── Types ────────────────────────────────────────────────────────────────────

export type SearchSuggestion =
  | {
      type: "product";
      label: string;
      href: string;
      image: string | null;
      price: number;
      compareAtPrice: number | null;
      /** Guest viewer: price withheld (B2B — sign in to see prices) */
      priceHidden?: boolean;
    }
  | { type: "brand" | "category"; label: string; href: string; image: string | null }
  /** Plain search term — submits a search */
  | { type: "term"; label: string };

// ─── Server function ──────────────────────────────────────────────────────────

export const getSearchSuggestions = createServerFn({ method: "GET" })
  .validator(searchSuggestionsSchema)
  .handler(async ({ data }): Promise<SearchSuggestion[]> => {
    const { query } = data;
    const normalizedQuery = query.toLowerCase().trim();

    if (normalizedQuery.length < 2) {
      return [];
    }

    try {
      // Check if we should use database or fallback data
      const USE_DB = process.env["USE_DB"] !== "false";

      if (!USE_DB) {
        // Fallback mode: use static product data
        return (await getStaticSuggestions(normalizedQuery)).map((label) => ({
          type: "term" as const,
          label,
        }));
      } else {
        // Database mode: query real products and brands
        const list = await getDbSuggestions(normalizedQuery);
        const { viewerCanSeePrices } = await import("@/lib/price-gate.server");
        if (await viewerCanSeePrices()) return list;
        return list.map((x) =>
          x.type === "product" ? { ...x, price: 0, compareAtPrice: null, priceHidden: true } : x,
        );
      }
    } catch (error) {
      console.error("Error getting search suggestions:", error);
      // Fallback to basic suggestions on error
      return getBasicSuggestions(normalizedQuery).map((label) => ({
        type: "term" as const,
        label,
      }));
    }
  });

// ─── Basic suggestions (always available) ────────────────────────────────────

function getBasicSuggestions(query: string): string[] {
  const commonTerms = [
    "LED lights",
    "ceiling lights",
    "pendant lights",
    "wall lights",
    "table lamps",
    "floor lamps",
    "chandeliers",
    "smart lights",
    "bulbs",
    "switches",
    "sockets",
    "cables",
    "fans",
    "Philips",
    "Havells",
    "Bajaj",
    "Orient",
    "Syska",
  ];

  return commonTerms.filter((term) => term.toLowerCase().includes(query)).slice(0, 6);
}

// ─── Static suggestions (fallback mode) ──────────────────────────────────────

async function getStaticSuggestions(query: string): Promise<string[]> {
  try {
    // Dynamic import to avoid issues
    const { getPublishedProducts } = await import("../lib/products");
    const { brands } = await import("../lib/brands");

    const suggestions: string[] = [];

    const products = getPublishedProducts();

    // Get product name suggestions
    const productSuggestions = products
      .filter(
        (product) =>
          product.name.toLowerCase().includes(query) ||
          product.tags.some((tag) => tag.toLowerCase().includes(query)) ||
          (product.sku && product.sku.toLowerCase().includes(query)),
      )
      .map((product) => product.name)
      .slice(0, 4);

    // Get brand suggestions
    const brandSuggestions = brands
      .filter((brand) => brand.name.toLowerCase().includes(query))
      .map((brand) => brand.name)
      .slice(0, 3);

    // Add suggestions
    suggestions.push(...productSuggestions);
    suggestions.push(...brandSuggestions);

    // Add basic suggestions if we don't have enough
    if (suggestions.length < 3) {
      const basicSuggestions = getBasicSuggestions(query);
      suggestions.push(...basicSuggestions);
    }

    // Remove duplicates and limit to 6 suggestions
    return [...new Set(suggestions)].slice(0, 6);
  } catch (error) {
    console.error("Error in static suggestions:", error);
    return getBasicSuggestions(query);
  }
}

// ─── Database suggestions ────────────────────────────────────────────────────

/** Products (with photo + price), then matching brands and categories. */
async function getDbSuggestions(query: string): Promise<SearchSuggestion[]> {
  try {
    const { db } = await import("../lib/db/client");
    const { products, productImages, brands, categories } = await import("../lib/db/schema");
    const { and, eq, ilike, inArray, isNull, or, desc } = await import("drizzle-orm");
    const like = `%${query}%`;

    const [productRows, brandRows, categoryRows] = await Promise.all([
      db
        .select({
          id: products.id,
          name: products.name,
          price: products.price,
          compareAtPrice: products.compareAtPrice,
        })
        .from(products)
        .where(
          and(
            eq(products.isPublished, true),
            isNull(products.deletedAt),
            or(ilike(products.name, like), ilike(products.sku, like), ilike(products.tags, like)),
          ),
        )
        .orderBy(desc(products.soldCount))
        .limit(5),
      db
        .select({ id: brands.id, name: brands.name, logoUrl: brands.logoUrl })
        .from(brands)
        .where(and(eq(brands.isActive, true), isNull(brands.deletedAt), ilike(brands.name, like)))
        .limit(2),
      db
        .select({ slug: categories.slug, label: categories.label, imageUrl: categories.imageUrl })
        .from(categories)
        .where(and(isNull(categories.deletedAt), ilike(categories.label, like)))
        .limit(2),
    ]);

    const ids = productRows.map((p) => p.id);
    const images = ids.length
      ? await db
          .select({
            productId: productImages.productId,
            url: productImages.url,
            isPrimary: productImages.isPrimary,
          })
          .from(productImages)
          .where(inArray(productImages.productId, ids))
      : [];
    const imageFor = (id: string) =>
      images.find((i) => i.productId === id && i.isPrimary)?.url ??
      images.find((i) => i.productId === id)?.url ??
      null;

    const out: SearchSuggestion[] = [
      ...productRows.map((p) => ({
        type: "product" as const,
        label: p.name,
        href: `/product/${encodeURIComponent(p.id)}`,
        image: imageFor(p.id),
        price: p.price,
        compareAtPrice: p.compareAtPrice ?? null,
      })),
      ...brandRows.map((b) => ({
        type: "brand" as const,
        label: b.name,
        href: `/shop?brand=${encodeURIComponent(b.id)}`,
        image: b.logoUrl ?? null,
      })),
      ...categoryRows.map((c) => ({
        type: "category" as const,
        label: c.label,
        href: `/shop?cat=${encodeURIComponent(c.slug)}`,
        image: c.imageUrl ?? null,
      })),
    ];
    if (out.length < 3) {
      for (const t of getBasicSuggestions(query)) {
        if (!out.some((o) => o.label.toLowerCase() === t.toLowerCase()))
          out.push({ type: "term", label: t });
      }
    }
    return out.slice(0, 8);
  } catch (error) {
    console.error("Error in DB suggestions:", error);
    return getBasicSuggestions(query).map((label) => ({ type: "term" as const, label }));
  }
}
