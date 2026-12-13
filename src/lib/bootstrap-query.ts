/**
 * STOREFRONT BOOTSTRAP QUERY — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Store settings + categories + brands, shared through the router's
 * QueryClient. The root loader and page loaders both call
 * `ensureQueryData(bootstrapQuery)`, so it is fetched once per request (and
 * cached on the client) while every page `head()` can read it from its own
 * loaderData — parent loader data isn't available to child heads during SSR.
 */

import type { QueryClient } from "@tanstack/react-query";
import { getStorefrontBootstrap, type StorefrontBootstrap } from "@/lib/storefront-data";

export const bootstrapQuery = {
  queryKey: ["storefront-bootstrap"] as const,
  queryFn: () => getStorefrontBootstrap(),
  staleTime: 60_000,
};

/** Bootstrap data, or null when the DB is unavailable (callers fall back to static config). */
export function loadBootstrap(queryClient: QueryClient): Promise<StorefrontBootstrap | null> {
  return queryClient.ensureQueryData(bootstrapQuery).catch(() => null);
}
