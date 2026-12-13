/**
 * STOREFRONT ADDRESS SEARCH — ADS Wholesaler
 * Tole / village / neighbourhood lookup for the address forms. Results come
 * from ADS Wholesaler's own database (or the bundled verified dataset until it is
 * imported) — never from a remote service at checkout. Safe to import from
 * components; server code is lazy-loaded in the handler.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { AddressSearchHit } from "@/lib/location-search";

export type { AddressSearchHit };

export const searchAddressPlaces = createServerFn({ method: "GET" })
  .validator(
    z.object({
      q: z.string().trim().max(60),
      districtId: z.string().max(80).nullable().optional(),
      areaId: z.string().max(160).nullable().optional(),
      wardNumber: z.number().int().min(1).max(99).nullable().optional(),
      limit: z.number().int().min(1).max(50).optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ hits: AddressSearchHit[]; truncated: boolean }> => {
    const { searchAddress } = await import("@/lib/db/repositories/locations.repo");
    try {
      return await searchAddress(
        data.q,
        { districtId: data.districtId, areaId: data.areaId, wardNumber: data.wardNumber },
        data.limit ?? 20,
      );
    } catch (err) {
      console.error("[searchAddressPlaces]", err instanceof Error ? err.message : err);
      throw new Error("Place search is unavailable right now — type your tole / area instead.");
    }
  });
