/**
 * SEARCH SUGGESTIONS — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides auto-complete suggestions for the search bar.
 * Returns product names, brand names, and popular search terms.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── Schema ───────────────────────────────────────────────────────────────────

const searchSuggestionsSchema = z.object({
  query: z.string().min(1).max(100),
});

// ─── Server function ──────────────────────────────────────────────────────────

export const getSearchSuggestions = createServerFn({ method: "GET" })
  .validator(searchSuggestionsSchema)
  .handler(async ({ data }): Promise<string[]> => {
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
        return await getStaticSuggestions(normalizedQuery);
      } else {
        // Database mode: query real products and brands
        return await getDbSuggestions(normalizedQuery);
      }
    } catch (error) {
      console.error("Error getting search suggestions:", error);
      // Fallback to basic suggestions on error
      return getBasicSuggestions(normalizedQuery);
    }
  });

// ─── Basic suggestions (always available) ────────────────────────────────────

function getBasicSuggestions(query: string): string[] {
  const commonTerms = [
    "LED lights", "ceiling lights", "pendant lights", "wall lights", 
    "table lamps", "floor lamps", "chandeliers", "smart lights",
    "bulbs", "switches", "sockets", "cables", "fans",
    "Philips", "Havells", "Bajaj", "Orient", "Syska"
  ];

  return commonTerms
    .filter(term => term.toLowerCase().includes(query))
    .slice(0, 6);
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
      .filter((product) => 
        product.name.toLowerCase().includes(query) ||
        product.tags.some((tag) => tag.toLowerCase().includes(query)) ||
        (product.sku && product.sku.toLowerCase().includes(query))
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

async function getDbSuggestions(query: string): Promise<string[]> {
  try {
    const { db } = await import("../lib/db/client");
    const { products, brands } = await import("../lib/db/schema");
    const { like, or } = await import("drizzle-orm");

    const suggestions: string[] = [];

    // Get product suggestions
    const productResults = await db
      .select({ name: products.name })
      .from(products)
      .where(
        or(
          like(products.name, `%${query}%`),
          like(products.sku, `%${query}%`)
        )
      )
      .limit(4);

    // Get brand suggestions
    const brandResults = await db
      .select({ name: brands.name })
      .from(brands)
      .where(like(brands.name, `%${query}%`))
      .limit(2);

    // Add suggestions
    suggestions.push(...productResults.map(p => p.name));
    suggestions.push(...brandResults.map(b => b.name));

    // Add basic suggestions if needed
    if (suggestions.length < 3) {
      const basicSuggestions = getBasicSuggestions(query);
      suggestions.push(...basicSuggestions);
    }

    // Remove duplicates and limit
    return [...new Set(suggestions)].slice(0, 6);

  } catch (error) {
    console.error("Error in DB suggestions:", error);
    // Fallback to static or basic suggestions
    try {
      return await getStaticSuggestions(query);
    } catch {
      return getBasicSuggestions(query);
    }
  }
}