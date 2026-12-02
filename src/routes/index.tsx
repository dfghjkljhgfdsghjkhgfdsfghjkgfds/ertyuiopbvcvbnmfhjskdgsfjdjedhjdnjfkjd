import { createFileRoute } from "@tanstack/react-router";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { PromoStrip } from "@/components/home/PromoStrip";
import { FestiveTrustBar } from "@/components/home/FestiveTrustBar";
import { ProductSection } from "@/components/home/ProductSection";
import { BrandsSection } from "@/components/home/BrandsSection";
import { HomepageFooter } from "@/components/home/HomepageFooter";
import {
  getStorefrontFeaturedSections,
  getStorefrontHeroBanners,
  getStorefrontSectionProducts,
} from "@/lib/storefront-data";
import { HomeSeoContent, HOME_FAQ, homeSeoDefaults } from "@/components/home/HomeSeoContent";
import type { FeaturedSection, HeroBanner } from "@/config/banners";
import type { Product } from "@/lib/products";
import { storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { absoluteUrl, faqJsonLd, jsonLdScript, storeJsonLd } from "@/lib/seo";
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
    const qc = context.queryClient;
    const [sections, boot, hero] = await Promise.all([
      getStorefrontFeaturedSections().catch(() => []),
      loadBootstrap(qc),
      // Server-render the hero so crawlers see it (not a loading skeleton)
      qc
        .ensureQueryData({
          queryKey: ["banners", "hero"],
          queryFn: () => getStorefrontHeroBanners(),
          staleTime: 120_000,
        })
        .catch(() => null),
    ]);
    // Server-render the first product sections so the page HTML has real product links.
    // The data is returned to the page too: the browser starts from the same
    // data as the server (no loading skeleton → no hydration mismatch).
    const sectionProducts: Record<string, Product[]> = {};
    await Promise.all(
      (sections as FeaturedSection[]).slice(0, 3).map((c) => {
        const limit = c.limit ?? 8;
        const productIds = c.productIds;
        return qc
          .ensureQueryData({
            queryKey: ["storefront-section", c.id, c.strategy, c.categorySlug, limit, productIds],
            queryFn: () =>
              getStorefrontSectionProducts({
                data: {
                  strategy: c.strategy,
                  productIds: productIds ?? null,
                  categorySlug: c.categorySlug ?? null,
                  limit,
                },
              }),
            staleTime: 30_000,
          })
          .then((list) => {
            sectionProducts[c.id] = list as Product[];
          })
          .catch(() => null);
      }),
    );
    return { sections, boot, hero: (hero ?? null) as HeroBanner[] | null, sectionProducts };
  },
  staleTime: 30_000,
  head: ({ loaderData }) => {
    // Store name / SEO defaults from admin settings
    const config = loaderData?.boot?.config ?? storeConfig;
    const defaults = homeSeoDefaults(config.name);
    const title = config.seo.metaTitle || defaults.title;
    const description = config.seo.metaDescription || defaults.description;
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
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [...storeJsonLd(config, logo), faqJsonLd(HOME_FAQ(config.name))].map(jsonLdScript),
    };
  },
  component: Index,
});

// All sections use the same vertical gap so changing it once updates the whole page.
const SECTION_GAP = "mt-8";
const BRANDS_AFTER = 2;

function Index() {
  const loaderData = Route.useLoaderData();
  const sections = (loaderData?.sections ?? []) as FeaturedSection[];
  const sectionProducts = loaderData?.sectionProducts ?? {};
  // Admin → Offers & Banners → "Show the banner": under the hero slider, or under
  // the first product section. No sections yet → always under the hero.
  const winter = useSiteTheme() === "winter";
  const config = useStoreConfig();
  const offerBelowSection =
    config.display.offerPosition === "below_section_1" && sections.length > 0;

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pb-12 md:px-6">
        {/* The page's one H1 — descriptive for search engines and screen readers */}
        <h1 className="sr-only">{homeSeoDefaults(config.name).h1}</h1>
        <section aria-label="Hero promotions" className="mt-4 md:mt-6">
          <HeroCarousel initialSlides={loaderData?.hero ?? null} />
        </section>

        {!offerBelowSection && <PromoStrip className="mt-4" />}

        {/* Winter theme: highlighted offer cards + countdown right under the hero */}
        {winter && <WinterOfferHighlights className={SECTION_GAP} />}

        {sections.map((section, i) => (
          <div key={section.id}>
            <ProductSection
              config={section}
              className={SECTION_GAP}
              initialProducts={sectionProducts[section.id] ?? null}
            />
            {/* Offer banner between the first and second product sections */}
            {i === 0 && offerBelowSection && <PromoStrip className={SECTION_GAP} />}
            {i === Math.min(BRANDS_AFTER, sections.length) - 1 && (
              <BrandsSection className={SECTION_GAP} />
            )}
          </div>
        ))}
        {sections.length === 0 && <BrandsSection className={SECTION_GAP} />}

        <FestiveTrustBar className={SECTION_GAP} />

        <HomeSeoContent className={SECTION_GAP} />
      </div>

      <HomepageFooter />
    </>
  );
}
