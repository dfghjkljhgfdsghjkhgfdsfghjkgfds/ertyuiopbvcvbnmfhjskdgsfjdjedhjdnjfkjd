/**
 * SITEMAP GENERATOR — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Generates XML sitemaps for SEO optimization
 * - Main sitemap with static pages
 * - Products sitemap
 * - Categories sitemap
 */

import { products } from "@/lib/products";
import { categories } from "@/config/categories";

const SITE_URL = "https://lightmart.com"; // Change to your production URL

type SitemapUrl = {
  loc: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
};

// Generate XML from URL data
function generateXML(urls: SitemapUrl[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((url) => `  <url>
    <loc>${url.loc}</loc>
    ${url.lastmod ? `<lastmod>${url.lastmod}</lastmod>` : ""}
    ${url.changefreq ? `<changefreq>${url.changefreq}</changefreq>` : ""}
    ${url.priority !== undefined ? `<priority>${url.priority}</priority>` : ""}
  </url>`).join("\n")}
</urlset>`;
}

// Main sitemap with static pages
export function generateMainSitemap(): string {
  const currentDate = new Date().toISOString().split("T")[0];

  const urls: SitemapUrl[] = [
    {
      loc: SITE_URL,
      ...(currentDate ? { lastmod: currentDate } : {}),
      changefreq: "daily",
      priority: 1.0,
    },
    {
      loc: `${SITE_URL}/shop`,
      ...(currentDate ? { lastmod: currentDate } : {}),
      changefreq: "daily",
      priority: 0.9,
    },
    {
      loc: `${SITE_URL}/auth`,
      ...(currentDate ? { lastmod: currentDate } : {}),
      changefreq: "monthly",
      priority: 0.5,
    },
    {
      loc: `${SITE_URL}/pages`,
      ...(currentDate ? { lastmod: currentDate } : {}),
      changefreq: "weekly",
      priority: 0.6,
    },
  ];

  return generateXML(urls);
}

// Products sitemap
export function generateProductsSitemap(): string {
  const currentDate = new Date().toISOString().split("T")[0];

  const urls: SitemapUrl[] = products
    .filter((p) => p.isPublished)
    .map((product) => {
      const lastmod = product.updatedAt?.split("T")[0];
      return {
        loc: `${SITE_URL}/product/${product.id}`,
        ...(lastmod ? { lastmod } : {}),
        changefreq: "weekly" as const,
        priority: product.isFeatured ? 0.9 : 0.8,
      };
    });

  return generateXML(urls);
}

// Categories sitemap
export function generateCategoriesSitemap(): string {
  const currentDate = new Date().toISOString().split("T")[0];

  const urls: SitemapUrl[] = categories.map((category) => ({
    loc: `${SITE_URL}/shop?cat=${category.slug}`,
    ...(currentDate ? { lastmod: currentDate } : {}),
    changefreq: "weekly" as const,
    priority: 0.8,
  }));

  return generateXML(urls);
}

// Sitemap index (links to all sitemaps)
export function generateSitemapIndex(): string {
  const currentDate = new Date().toISOString().split("T")[0];

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${SITE_URL}/sitemap.xml</loc>
    <lastmod>${currentDate}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_URL}/sitemap-products.xml</loc>
    <lastmod>${currentDate}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_URL}/sitemap-categories.xml</loc>
    <lastmod>${currentDate}</lastmod>
  </sitemap>
</sitemapindex>`;
}
