import { createFileRoute } from "@tanstack/react-router";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { PromoStrip } from "@/components/home/PromoStrip";
import { ProductSection } from "@/components/home/ProductSection";
import { BrandsSection } from "@/components/home/BrandsSection";
import { HomepageFooter } from "@/components/home/HomepageFooter";
import { FestiveDealsSection } from "@/components/home/FestiveDealsSection";
import { getStorefrontFeaturedSections, type StorefrontBootstrap } from "@/lib/storefront-data";
import type { FeaturedSection } from "@/config/banners";
import { storeConfig } from "@/config/store";

/**
 * HOMEPAGE — LightMart (with Festive Enhancements)
 * ─────────────────────────────────────────────────────────────────────────────
 * Section order:
 *   1.  Header + category bar ← rendered by __root.tsx
 *   2.  Hero banner carousel   (admin → Hero Banners)
 *   3.  Promo strip            (trust badges)
 *   4.  Product sections       (admin → Homepage Sections, by sort order)
 *       Popular Brands is slotted in after the second product section.
 *   5.  Festive Deals          (NEW - products with discounts)
 *   6.  Footer
 */

export const Route = createFileRoute("/")({
  loader: () => getStorefrontFeaturedSections().catch(() => []),
  staleTime: 30_000,
  head: ({ matches }) => {
    // Store name / SEO defaults from admin settings (root loader).
    const config =
      (matches[0]?.loaderData as StorefrontBootstrap | null | undefined)?.config ?? storeConfig;
    const title = config.seo.metaTitle || `${config.name} — ${config.tagline}`;
    const description = config.seo.metaDescription || config.tagline;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
      ],
    };
  },
  component: Index,
});

// All sections use the same vertical gap so changing it once updates the whole page.
const SECTION_GAP = "mt-8";
const BRANDS_AFTER = 2;

function Index() {
  const sections = (Route.useLoaderData() ?? []) as FeaturedSection[];

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pb-12 md:px-6">
        <section aria-label="Hero promotions" className="mt-4 md:mt-6">
          <HeroCarousel />
        </section>

        <PromoStrip className={SECTION_GAP} />

        {sections.map((section, i) => (
          <div key={section.id}>
            <ProductSection config={section} className={SECTION_GAP} />
            {i === Math.min(BRANDS_AFTER, sections.length) - 1 && (
              <BrandsSection className={SECTION_GAP} />
            )}
          </div>
        ))}
        {sections.length === 0 && <BrandsSection className={SECTION_GAP} />}

        {/* Festive Deals Section (NEW) */}
        <FestiveDealsSection className={SECTION_GAP} limit={8} />
      </div>

      <HomepageFooter />
    </>
  );
}
