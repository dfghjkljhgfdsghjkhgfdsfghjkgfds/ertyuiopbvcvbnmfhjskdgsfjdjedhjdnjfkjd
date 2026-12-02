import { cn } from "@/lib/utils";
import { cardKey, splitVariantCards } from "@/lib/variants";
import { SectionHeading } from "@/components/shop/SectionHeading";
import { ProductCard } from "@/components/shop/ProductCard";
import type { FeaturedSection } from "@/config/banners";
import type { Product } from "@/lib/products";
import { useQuery } from "@tanstack/react-query";
import { getStorefrontSectionProducts } from "@/lib/storefront-data";

/**
 * PRODUCT SECTION — Battery Mandu Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Reusable section component that renders a heading + responsive product grid.
 *
 * USAGE MODES
 * ─────────────────────────────────────────────────────────────────────────────
 *  1. Config-driven (recommended for homepage):
 *       <ProductSection config={featuredSections[0]} />
 *     The component resolves products using the FeaturedSection strategy via
 *     server functions that read from the database when USE_DB=true.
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
 *  "manual"       → only the pinned products
 *
 * Products an admin pins to a section (config.productIds) always come first.
 */

// ─── Badge chip ───────────────────────────────────────────────────────────────

const badgeColorClass = {
  sale: "bg-sale text-sale-foreground",
  new: "bg-new  text-new-foreground",
  hot: "bg-hot  text-hot-foreground",
  off: "bg-off  text-off-foreground",
} as const;

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function ProductSectionSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl bg-muted/40 animate-pulse">
          <div className="aspect-square rounded-t-xl bg-muted/60" />
          <div className="p-3 space-y-2">
            <div className="h-3 bg-muted/60 rounded w-3/4" />
            <div className="h-3 bg-muted/60 rounded w-1/2" />
            <div className="h-4 bg-muted/60 rounded w-1/3 mt-1" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Config-driven section (fetches from server) ──────────────────────────────

function ConfigDrivenSection({
  config,
  className,
  initialProducts,
}: {
  config: FeaturedSection;
  className?: string;
  initialProducts?: Product[];
}) {
  const { strategy, limit = 8, categorySlug, productIds } = config;

  // Pinned products first, then the strategy fills the rest (see dbGetSectionProducts).
  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ["storefront-section", config.id, strategy, categorySlug, limit, productIds],
    queryFn: () =>
      getStorefrontSectionProducts({
        data: {
          strategy,
          productIds: productIds ?? null,
          categorySlug: categorySlug ?? null,
          limit,
        },
      }) as Promise<Product[]>,
    staleTime: 30_000,
    ...(initialProducts ? { initialData: initialProducts } : {}),
  });

  if (!isLoading && products.length === 0) return null;

  return (
    <section aria-label={config.heading} className={className}>
      {/* Heading row */}
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold tracking-tight text-foreground md:text-xl">
              {config.heading}
            </h2>
            {config.badge && (
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-bold leading-none",
                  badgeColorClass[config.badge.color],
                )}
              >
                {config.badge.label}
              </span>
            )}
          </div>
          {config.subtitle && (
            <p className="mt-0.5 text-sm text-muted-foreground">{config.subtitle}</p>
          )}
        </div>
        {config.viewAllHref && (
          <SectionHeading
            title=""
            viewAllHref={config.viewAllHref}
            viewAllLabel="View all"
            className="shrink-0"
          />
        )}
      </div>

      {/* Product grid */}
      {isLoading ? (
        <ProductSectionSkeleton count={limit} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
          {splitVariantCards(products)
            .slice(0, Math.max(limit, products.length))
            .map((p) => (
              <ProductCard key={cardKey(p)} product={p} variant="default" />
            ))}
        </div>
      )}
    </section>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

type ProductSectionProps =
  | {
      /** Config-driven mode — resolves products automatically from DB */
      config: FeaturedSection;
      products?: never;
      title?: never;
      subtitle?: never;
      viewAllHref?: never;
      limit?: never;
      className?: string;
      /** Products already fetched by the page loader (server-rendered first paint) */
      initialProducts?: Product[] | null;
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
  // Config-driven mode: fetch from server
  if (props.config) {
    return (
      <ConfigDrivenSection
        config={props.config}
        {...(props.className ? { className: props.className } : {})}
        {...(props.initialProducts ? { initialProducts: props.initialProducts } : {})}
      />
    );
  }

  // Direct mode: render supplied list synchronously
  const limit = props.limit;
  const products = limit ? props.products.slice(0, limit) : props.products;

  if (products.length === 0) return null;

  return (
    <section aria-label={props.title} className={props.className}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-foreground md:text-xl">
            {props.title}
          </h2>
          {props.subtitle && (
            <p className="mt-0.5 text-sm text-muted-foreground">{props.subtitle}</p>
          )}
        </div>
        {props.viewAllHref && (
          <SectionHeading
            title=""
            viewAllHref={props.viewAllHref}
            viewAllLabel="View all"
            className="shrink-0"
          />
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
        {splitVariantCards(products).map((p) => (
          <ProductCard key={cardKey(p)} product={p} variant="default" />
        ))}
      </div>
    </section>
  );
}
