/**
 * MAIN SITEMAP ROUTE — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Generates main sitemap.xml for static pages
 */

import { createFileRoute } from "@tanstack/react-router";
import { generateMainSitemap } from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap/xml")({
  loader: () => {
    const xml = generateMainSitemap();

    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml",
        "Cache-Control": "public, max-age=86400", // Cache for 24 hours
      },
    });
  },
});
