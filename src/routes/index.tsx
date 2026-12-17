import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { HomeHero, HowItWorks } from "@/components/home/HomeHero";
import { BulkDealsBanner } from "@/components/home/BulkDealsBanner";
import { DrinksBanners } from "@/components/home/DrinksBanners";
import { PromoPopup } from "@/components/home/PromoPopup";
import { ProductSection } from "@/components/home/ProductSection";
import { BrandsSection } from "@/components/home/BrandsSection";
import { FlashSale } from "@/components/home/FlashSale";
import { OfferBanners } from "@/components/home/OfferBanners";
import {
  getStorefrontFeaturedSections,
  getStorefrontOnSaleProducts,
  getStorefrontSectionProducts,
} from "@/lib/storefront-data";
import { homeSeoDefaults } from "@/components/home/HomeSeoContent";
import type { FeaturedSection } from "@/config/banners";
import type { Product } from "@/lib/products";
import { storeConfig } from "@/config/store";
import { loadBootstrap } from "@/lib/bootstrap-query";
import { absoluteUrl, jsonLdScript, storeJsonLd } from "@/lib/seo";
import { useStoreConfig } from "@/providers/StoreProvider";

/**
 * HOMEPAGE — grocery wholesale
 * Hero · categories · specials · product rows (Admin → Homepage Sections) ·
 * shop-by-aisle cards · how ordering works · brands.
 */

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const qc = context.queryClient;
    const [sections, boot] = await Promise.all([
      getStorefrontFeaturedSections().catch(() => []),
      loadBootstrap(qc),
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
    const flash = await qc
      .ensureQueryData({
        queryKey: ["flash-sale"],
        queryFn: () => getStorefrontOnSaleProducts({ data: 12 }),
        staleTime: 60_000,
      })
      .catch(() => null);
    return {
      sections,
      boot,
      sectionProducts,
      flash: (flash ?? null) as Product[] | null,
    };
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
      config.logoPath && config.logoPath !== storeConfig.logoPath && config.logoPath !== "/logo.svg" && config.logoPath !== "/images/logo.png" ? config.logoPath : null;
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
      scripts: storeJsonLd(config, logo, description).map(jsonLdScript),
    };
  },
  component: Index,
});

// All sections use the same vertical gap so changing it once updates the whole page.
const GAP = "mt-9 md:mt-12";

function Index() {
  const loaderData = Route.useLoaderData();
  const sections = (loaderData?.sections ?? []) as FeaturedSection[];
  const sectionProducts = loaderData?.sectionProducts ?? {};
  const config = useStoreConfig();
  const bestIdx = sections.findIndex((s) => s.strategy === "best-selling");
  const section = (i: number) =>
    sections[i] ? (
      <ProductSection
        key={sections[i]!.id}
        config={sections[i]!}
        className={GAP}
        initialProducts={sectionProducts[sections[i]!.id] ?? null}
      />
    ) : null;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 md:px-6">
      {/* The page's one H1 — descriptive for search engines and screen readers */}
      <h1 className="sr-only">{homeSeoDefaults(config.name).h1}</h1>

      <PromoPopup />
      <HomeHero className="mt-4 md:mt-6" />
      <FlashSale className={GAP} initialProducts={loaderData?.flash ?? null} />
      {/* No Best Sellers section: "Shop by category" keeps its spot under Hot Deals */}
      {bestIdx === -1 && <OfferBanners className={GAP} />}
      {sections.map((s, i) => (
        <React.Fragment key={s.id}>
          {section(i)}
          {/* "Shop by category", then "Brands we carry", sit right after Best Sellers */}
          {i === bestIdx && <OfferBanners className={GAP} />}
          {i === bestIdx && <BrandsSection className={GAP} />}
          {i === 1 && <HowItWorks className={GAP} />}
          {i === 1 && <BulkDealsBanner className={GAP} />}
        </React.Fragment>
      ))}
      {sections.length < 2 && <HowItWorks className={GAP} />}
      {sections.length < 2 && <BulkDealsBanner className={GAP} />}
      {bestIdx === -1 && <BrandsSection className={GAP} />}
      {/* Beer + cold drinks — last on the page, just above "Get the Best Wholesale Deals" */}
      <DrinksBanners className={GAP} />
    </div>
  );
}
