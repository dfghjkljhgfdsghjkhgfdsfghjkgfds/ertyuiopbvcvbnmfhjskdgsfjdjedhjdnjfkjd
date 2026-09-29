import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/shop/SectionHeading";
import { ProductCard } from "@/components/shop/ProductCard";
import type { FeaturedSection } from "@/config/banners";
import type { Product } from "@/lib/products";
import {
  getPublishedProducts,
  getProductsByCategory,
  getBestSellingProducts,
  getNewestProducts,
  getOnSaleProducts,
  getFeaturedProducts,
} from "@/lib/products";

/**
 * PRODUCT SECTION — LightMart Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Reusable section component that renders a heading + responsive product grid.
 *
 * USAGE MODES
 * ─────────────────────────────────────────────────────────────────────────────
 *  1. Config-driven (recommended for homepage):
 *       <ProductSection config={featuredSections[0]} />
 *     The component resolves products using the FeaturedSection strategy.
 *
 *  2. Direct products:
 *       <ProductSection title="Picks for you" products={someList} />
 *     Bypasses strategy resolution — useful in non-homepage contexts.
 *
 * PRODUCT RESOLUTION STRATEGIES
 * ─────────────────────────────────────────────────────────────────────────────
 *  "on-sale"      → compareAtPrice > price
 *  "best-selling" → sorted by soldCount desc
 *  "newest"       → sorted by createdAt desc
 *  "top-rated"    → sorted by rating desc
 *  "category"     → filtered by config.categorySlug
 *  "manual"       → filtered by config.productIds
 *
 * LAYOUT
 * ─────────────────────────────────────────────────────────────────────────────
 *  2 cols on mobile → 3 cols on sm → 4 cols on md+.
 *  An optional "View all" link appears in the section heading.
 */

// ─── Strategy resolver ────────────────────────────────────────────────────────

function resolveProducts(config: FeaturedSection): Product[] {
  const { strategy, limit, productIds, categorySlug } = config;

  switch (strategy) {
    case "on-sale":
      return getOnSaleProducts(limit);

    case "best-selling":
      return getBestSellingProducts(limit);

    case "newest":
      return getNewestProducts(limit);

    case "top-rated": {
      const sorted = getPublishedProducts().sort((a, b) => b.rating - a.rating);
      return sorted.slice(0, limit);
    }

    case "category":
      return categorySlug
        ? getProductsByCategory(categorySlug).slice(0, limit)
        : getPublishedProducts().slice(0, limit);

    case "manual": {
      if (!productIds?.length) return getFeaturedProducts(limit);
      const all = getPublishedProducts();
      return productIds
        .map((id) => all.find((p) => p.id === id))
        .filter((p): p is Product => p !== undefined)
        .slice(0, limit);
    }

    default:
      return getPublishedProducts().slice(0, limit);
  }
}

// ─── Badge chip ───────────────────────────────────────────────────────────────

const badgeColorClass = {
  sale: "bg-sale text-sale-foreground",
  new:  "bg-new  text-new-foreground",
  hot:  "bg-hot  text-hot-foreground",
  off:  "bg-off  text-off-foreground",
} as const;

// ─── Component ───────────────────────────────────────────────────────────────

type ProductSectionProps =
  | {
      /** Config-driven mode — resolves products automatically */
      config: FeaturedSection;
      products?: never;
      title?: never;
      subtitle?: never;
      viewAllHref?: never;
      limit?: never;
      className?: string;
    }
  | {
      /** Direct mode — caller supplies the product list */
      config?: never;
      products: Product[];
      title: string;
      subtitle?: string;
      viewAllHref?: string;
      limit?: number;
      className?: string;
    };

export function ProductSection(props: ProductSectionProps) {
  let products: Product[];
  let title: string;
  let subtitle: string | undefined;
  let viewAllHref: string | undefined;
  let badge: FeaturedSection["badge"] | undefined;

  if (props.config) {
    products = resolveProducts(props.config);
    title     = props.config.heading;
    subtitle  = props.config.subtitle;
    viewAllHref = props.config.viewAllHref;
    badge     = props.config.badge;
  } else {
    const limit = props.limit;
    products = limit ? props.products.slice(0, limit) : props.products;
    title     = props.title;
    subtitle  = props.subtitle;
    viewAllHref = props.viewAllHref;
  }

  if (products.length === 0) return null;

  return (
    <section aria-label={title} className={props.className}>
      {/* Heading row */}
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold tracking-tight text-foreground md:text-xl">
              {title}
            </h2>
            {badge && (
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-bold leading-none",
                  badgeColorClass[badge.color],
                )}
              >
                {badge.label}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {viewAllHref && (
          <SectionHeading
            title=""
            viewAllHref={viewAllHref}
            viewAllLabel="View all"
            className="shrink-0"
          />
        )}
      </div>

      {/* Product grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} variant="default" />
        ))}
      </div>
    </section>
  );
}
