/**
 * FESTIVAL DEALS — Public Server Functions
 * Safe for client import. These are READ-ONLY and publicly accessible.
 * Admin CRUD operations are in src/lib/festival-deals.server.ts
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { FestivalDeal } from "@/lib/db/schema/homepage";

/**
 * Get all active festival deals for a specific festival type (PUBLIC)
 * Safe to call from client components
 */
export const getFestivalDeals = createServerFn({ method: "GET" })
  .validator(
    z.object({
      festivalType: z.enum(["dashain", "chhath", "general"]).default("dashain"),
    }),
  )
  .handler(async ({ data }): Promise<FestivalDeal[]> => {
    try {
      const { getFestivalDeals: getFestivalDealsImpl } = await import(
        "@/lib/festival-deals.server"
      );
      const { cached, TTL } = await import("@/lib/server-cache");
      return cached(`deals:${data.festivalType}`, TTL.config, () =>
        getFestivalDealsImpl(data.festivalType),
      );
    } catch (error) {
      console.error("[getFestivalDeals] Error:", error);
      return [];
    }
  });

/**
 * Get a single festival deal by ID (PUBLIC)
 */
export const getFestivalDealById = createServerFn({ method: "GET" })
  .validator(z.object({ dealId: z.string() }))
  .handler(async ({ data }): Promise<FestivalDeal | null> => {
    try {
      const { getFestivalDealById: getFestivalDealByIdImpl } = await import(
        "@/lib/festival-deals.server"
      );
      return getFestivalDealByIdImpl(data.dealId);
    } catch (error) {
      console.error("[getFestivalDealById] Error:", error);
      return null;
    }
  });

/**
 * Parse product IDs from JSON string (CLIENT-SIDE SAFE EXPORT)
 * This is a pure function that doesn't need server execution
 */
export function parseFestivalProducts(productIdsJson: string | null): string[] {
  if (!productIdsJson) return [];
  try {
    const parsed = JSON.parse(productIdsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Stringify product IDs to JSON (CLIENT-SIDE SAFE EXPORT)
 */
export function stringifyFestivalProducts(productIds: string[]): string {
  return JSON.stringify(productIds);
}
