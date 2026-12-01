/**
 * SITEMAP.XML — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Served at /sitemap.xml. Lists every public page, category, subcategory,
 * brand and published product (with images) straight from the database, so
 * new products reach Google without any manual step.
 */

import { createFileRoute } from "@tanstack/react-router";
import { storeConfig } from "@/config/store";
import { absoluteUrl, productImageUrls } from "@/lib/seo";
import { getStorefrontBootstrap, getStorefrontPublishedProducts } from "@/lib/storefront-data";

type Entry = {
  path: string;
  lastmod?: string;
  changefreq?: "daily" | "weekly" | "monthly" | "yearly";
  priority?: number;
  images?: { url: string; title: string }[];
};

const STATIC_PAGES: Entry[] = [
  { path: "/", changefreq: "daily", priority: 1.0 },
  { path: "/shop", changefreq: "daily", priority: 0.9 },
  { path: "/blog", changefreq: "daily", priority: 0.8 },
  { path: "/contact", changefreq: "monthly", priority: 0.5 },
  { path: "/shipping-policy", changefreq: "monthly", priority: 0.4 },
  { path: "/return-policy", changefreq: "monthly", priority: 0.4 },
  { path: "/privacy", changefreq: "yearly", priority: 0.2 },
  { path: "/terms", changefreq: "yearly", priority: 0.2 },
  { path: "/sitemap", changefreq: "weekly", priority: 0.3 },
];

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const day = (iso: string | undefined) => (iso ? iso.slice(0, 10) : undefined);

function toXml(siteUrl: string, entries: Entry[]): string {
  const abs = (u: string) => (/^https?:\/\//.test(u) ? u : absoluteUrl(siteUrl, u));
  const urls = entries.map((e) =>
    [
      "  <url>",
      `    <loc>${esc(abs(e.path))}</loc>`,
      e.lastmod && `    <lastmod>${e.lastmod}</lastmod>`,
      e.changefreq && `    <changefreq>${e.changefreq}</changefreq>`,
      e.priority !== undefined && `    <priority>${e.priority.toFixed(1)}</priority>`,
      ...(e.images ?? []).map(
        (img) =>
          `    <image:image><image:loc>${esc(abs(img.url))}</image:loc><image:title>${esc(img.title)}</image:title></image:image>`,
      ),
      "  </url>",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join("\n")}
</urlset>`;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { listBlogSitemapEntries } = await import("@/lib/blog-fn");
        const { blogCategorySlug } = await import("@/lib/blog");
        const [boot, products, posts] = await Promise.all([
          getStorefrontBootstrap().catch(() => null),
          getStorefrontPublishedProducts().catch(() => []),
          listBlogSitemapEntries().catch(() => []),
        ]);
        const blogCats = [...new Set(posts.map((p) => blogCategorySlug(p.category)))];
        const config = boot?.config ?? storeConfig;
        const today = new Date().toISOString().slice(0, 10);

        const entries: Entry[] = [
          ...STATIC_PAGES.map((p) => ({ ...p, lastmod: today })),
          ...(boot?.categories ?? []).flatMap((c) => [
            {
              path: `/shop?cat=${encodeURIComponent(c.slug)}`,
              changefreq: "daily" as const,
              priority: 0.8,
            },
            ...c.subcategories.map((s) => ({
              path: `/shop?cat=${encodeURIComponent(c.slug)}&sub=${encodeURIComponent(s.slug)}`,
              changefreq: "weekly" as const,
              priority: 0.7,
            })),
          ]),
          ...(boot?.brands ?? []).map((b) => ({
            path: b.shopUrl,
            changefreq: "weekly" as const,
            priority: 0.6,
          })),
          ...posts
            .filter((p) => !p.noindex)
            .map((p) => ({
              path: `/blog/${p.slug}`,
              lastmod: day(p.updatedAt) ?? today,
              changefreq: "weekly" as const,
              priority: 0.7,
              images: p.coverImage ? [{ url: p.coverImage, title: p.title }] : [],
            })),
          ...blogCats.map((c) => ({
            path: `/blog?category=${encodeURIComponent(c)}`,
            changefreq: "weekly" as const,
            priority: 0.5,
          })),
          ...products
            .filter((p) => p.isPublished)
            .map((p) => ({
              path: `/product/${p.id}`,
              lastmod: day(p.updatedAt) ?? today,
              changefreq: "weekly" as const,
              priority: p.isFeatured ? 0.9 : 0.8,
              images: productImageUrls(p)
                .slice(0, 5)
                .map((url) => ({ url, title: p.name })),
            })),
        ];

        return new Response(toXml(config.siteUrl, entries), {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
