import { createFileRoute } from "@tanstack/react-router";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { PromoStrip } from "@/components/home/PromoStrip";
import { PopularCategories } from "@/components/home/PopularCategories";
import { ProductSection } from "@/components/home/ProductSection";
import { BrandsSection } from "@/components/home/BrandsSection";
import { HomepageFooter } from "@/components/home/HomepageFooter";
import { featuredSections } from "@/config/banners";
import { storeConfig } from "@/config/store";

/**
 * HOMEPAGE — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Section order (matches specification):
 *   1.  Header              ← rendered by __root.tsx (outside this route)
 *   2.  Category navigation ← rendered by __root.tsx via CategoryNavigation
 *   3.  Hero banner carousel
 *   4.  Promo strip         (trust badges)
 *   5.  Popular categories
 *   6.  Deals of the Day    (featuredSections[0] — strategy: on-sale)
 *   7.  Best Sellers        (featuredSections[1] — strategy: best-selling)
 *   8.  Popular Brands
 *   9.  New Arrivals        (featuredSections[2] — strategy: newest)
 *   10. Top Rated           (featuredSections[3] — strategy: top-rated)
 *   11. Ceiling Lights      (featuredSections[4] — strategy: category)
 *   12. Footer
 *
 * Every section is data-driven — add/remove/reorder by editing config files,
 * not by changing this file or the component implementations.
 */

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: `${storeConfig.name} — ${storeConfig.tagline}` },
      { name: "description", content: storeConfig.tagline },
      { property: "og:title", content: `${storeConfig.name} — ${storeConfig.tagline}` },
      { property: "og:description", content: storeConfig.tagline },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Index,
});

// ─── Section spacing constant ─────────────────────────────────────────────────
// All sections use the same vertical gap so changing it once updates the whole page.
const SECTION_GAP = "mt-8";

function Index() {
  // Pull named sections from the config array by id for explicit ordering.
  // Falling back to array position is safe too, but named lookup is more
  // resilient to reordering in banners.ts.
  const dealsSection = featuredSections.find((s) => s.id === "deals-of-the-day");
  const bestSellersSection = featuredSections.find((s) => s.id === "best-sellers");
  const newArrivalsSection = featuredSections.find((s) => s.id === "new-arrivals");
  const topRatedSection = featuredSections.find((s) => s.id === "top-rated");
  const ceilingSection = featuredSections.find((s) => s.id === "ceiling-lights-picks");

  return (
    <>
      {/* ── Page content wrapper ─────────────────────────────────────────── */}
      <div className="mx-auto max-w-7xl px-4 pb-12 md:px-6">
        {/* 3. Hero carousel */}
        <section aria-label="Hero promotions" className="mt-4 md:mt-6">
          <HeroCarousel />
        </section>

        {/* 4. Promo / trust strip */}
        <PromoStrip className={SECTION_GAP} />

<<<<<<< HEAD
        {/* 5. Deals of the Day */}
        {dealsSection && (
          <ProductSection
            config={dealsSection}
            className={SECTION_GAP}
          />
        )}
=======
        {/* 5. Popular categories */}
        <section className={SECTION_GAP}>
          <div className="mb-4">
            <h2 className="text-lg font-bold tracking-tight text-foreground md:text-xl">
              Shop by Category
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Browse our full range of lighting &amp; electrical products
            </p>
          </div>
          <PopularCategories />
        </section>

        {/* 6. Deals of the Day */}
        {dealsSection && <ProductSection config={dealsSection} className={SECTION_GAP} />}
>>>>>>> 2cb0b58749d45a8d2d9c2674fe73612918a124e3

        {/* 6. Best Sellers */}
        {bestSellersSection && (
          <ProductSection config={bestSellersSection} className={SECTION_GAP} />
        )}

        {/* 7. Popular Brands */}
        <BrandsSection className={SECTION_GAP} />

        {/* 8. New Arrivals */}
        {newArrivalsSection && (
          <ProductSection config={newArrivalsSection} className={SECTION_GAP} />
        )}

<<<<<<< HEAD
        {/* 9. Top Rated */}
        {topRatedSection && (
          <ProductSection
            config={topRatedSection}
            className={SECTION_GAP}
          />
        )}

        {/* 10. Category spotlight — Ceiling Lights */}
        {ceilingSection && (
          <ProductSection
            config={ceilingSection}
            className={SECTION_GAP}
          />
        )}

=======
        {/* 10. Top Rated */}
        {topRatedSection && <ProductSection config={topRatedSection} className={SECTION_GAP} />}

        {/* 11. Category spotlight — Ceiling Lights */}
        {ceilingSection && <ProductSection config={ceilingSection} className={SECTION_GAP} />}
>>>>>>> 2cb0b58749d45a8d2d9c2674fe73612918a124e3
      </div>

      {/* 12. Footer — full width, outside the max-w container */}
      <HomepageFooter />
    </>
  );
}
