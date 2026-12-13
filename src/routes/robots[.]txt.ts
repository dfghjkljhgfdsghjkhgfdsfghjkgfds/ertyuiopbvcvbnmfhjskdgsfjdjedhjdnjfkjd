/**
 * ROBOTS.TXT — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Served at /robots.txt. Uses the Website URL and "Allow indexing" switch from
 * Admin → Settings, so the sitemap link always points at the live domain.
 */

import { createFileRoute } from "@tanstack/react-router";
import { storeConfig } from "@/config/store";
import { absoluteUrl } from "@/lib/seo";
import { getStorefrontBootstrap } from "@/lib/storefront-data";

// Private / per-user pages that have no value in search results
const PRIVATE_PATHS = [
  "/admin",
  "/api/",
  "/cart",
  "/checkout",
  "/orders",
  "/order-confirmation",
  "/settings",
  "/notifications",
  "/auth",
  "/shop?q=",
  "/shop?*&q=",
];

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async () => {
        const boot = await getStorefrontBootstrap().catch(() => null);
        const config = boot?.config ?? storeConfig;

        const body = config.seo.allowIndexing
          ? [
              "User-agent: *",
              "Allow: /",
              ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`),
              "",
              `Sitemap: ${absoluteUrl(config.siteUrl, "/sitemap.xml")}`,
              "",
            ].join("\n")
          : ["User-agent: *", "Disallow: /", ""].join("\n");

        return new Response(body, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
