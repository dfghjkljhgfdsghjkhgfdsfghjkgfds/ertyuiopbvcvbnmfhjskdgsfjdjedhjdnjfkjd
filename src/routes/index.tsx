import { createFileRoute } from "@tanstack/react-router";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { PromoStrip } from "@/components/home/PromoStrip";
import { FestiveTrustBar } from "@/components/home/FestiveTrustBar";
import { ProductSection } from "@/components/home/ProductSection";
import { BrandsSection } from "@/components/home/BrandsSection";
import { HomepageFooter } from "@/components/home/HomepageFooter";
import { getStorefrontFeaturedSections } from "@/lib/storefront-data";
import type { FeaturedSection } from "@/config/banners";
import { storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { absoluteUrl, jsonLdScript, storeJsonLd } from "@/lib/seo";
import { useStoreConfig } from "@/providers/StoreProvider";
import { useSiteTheme } from "@/lib/theme";
import { WinterOfferHighlights } from "@/components/home/WinterArt";

/**
 * HOMEPAGE — Battery Mandu (with Festive Enhancements)
 * ─────────────────────────────────────────────────────────────────────────────
 * Section order:
 *   1.  Header + category bar ← rendered by __root.tsx
 *   2.  Hero banner carousel   (admin → Hero Banners)
 *   3.  Product sections       (admin → Homepage Sections, by sort order)
 *       The offer banner (promo strip) sits between the first and second
 *       section; Popular Brands is slotted in after the second.
 *   5.  Trust bar              (service promises)
 *   6.  Footer
 */

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const [sections, boot] = await Promise.all([
      getStorefrontFeaturedSections().catch(() => []),
      loadBootstrap(context.queryClient),
    ]);
    return { sections, boot };
  },
  staleTime: 30_000,
  head: ({ loaderData }) => {
    // Store name / SEO defaults from admin settings
    const config = loaderData?.boot?.config ?? storeConfig;
    const title = config.seo.metaTitle || `${config.name} — ${config.tagline}`;
    const description = config.seo.metaDescription || config.tagline;
    const url = absoluteUrl(config.siteUrl, "/");
    const logo =
      config.logoPath && config.logoPath !== storeConfig.logoPath ? config.logoPath : null;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: storeJsonLd(config, logo).map(jsonLdScript),
    };
  },
  component: Index,
});

// All sections use the same vertical gap so changing it once updates the whole page.
const SECTION_GAP = "mt-8";
const BRANDS_AFTER = 2;

function Index() {
  const sections = (Route.useLoaderData()?.sections ?? []) as FeaturedSection[];
  // Admin → Offers & Banners → "Show the banner": under the hero slider, or under
  // the first product section. No sections yet → always under the hero.
  const winter = useSiteTheme() === "winter";
  const offerBelowSection =
    useStoreConfig().display.offerPosition === "below_section_1" && sections.length > 0;

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pb-12 md:px-6">
        <section aria-label="Hero promotions" className="mt-4 md:mt-6">
          <HeroCarousel />
        </section>

        {!offerBelowSection && <PromoStrip className="mt-4" />}

        {/* Winter theme: highlighted offer cards + countdown right under the hero */}
        {winter && <WinterOfferHighlights className={SECTION_GAP} />}

        {sections.map((section, i) => (
          <div key={section.id}>
            <ProductSection config={section} className={SECTION_GAP} />
            {/* Offer banner between the first and second product sections */}
            {i === 0 && offerBelowSection && <PromoStrip className={SECTION_GAP} />}
            {i === Math.min(BRANDS_AFTER, sections.length) - 1 && (
              <BrandsSection className={SECTION_GAP} />
            )}
          </div>
        ))}
        {sections.length === 0 && <BrandsSection className={SECTION_GAP} />}

        <FestiveTrustBar className={SECTION_GAP} />
      </div>

      <HomepageFooter />
    </>
  );
}
