import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/shop/SectionHeading";
import { ProductCard } from "@/components/shop/ProductCard";
import type { FeaturedSection } from "@/config/banners";
import type { Product } from "@/lib/products";
import { useQuery } from "@tanstack/react-query";
import {
  getStorefrontFeaturedProducts,
  getStorefrontBestSellingProducts,
  getStorefrontNewestProducts,
  getStorefrontOnSaleProducts,
  getStorefrontTopRatedProducts,
  getStorefrontProductsByCategory,
  getStorefrontPublishedProducts,
} from "@/lib/storefront-data";

/**
 * PRODUCT SECTION — LightMart Homepage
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
 *  "manual"       → filtered by config.productIds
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
}: {
  config: FeaturedSection;
  className?: string;
}) {
  const { strategy, limit = 8, categorySlug, productIds } = config;

  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ["storefront-products", strategy, categorySlug, limit, productIds],
    queryFn: async () => {
      switch (strategy) {
        case "on-sale":
          return getStorefrontOnSaleProducts({ data: limit });
        case "best-selling":
          return getStorefrontBestSellingProducts({ data: limit });
        case "newest":
          return getStorefrontNewestProducts({ data: limit });
        case "top-rated":
          return getStorefrontTopRatedProducts({ data: limit });
        case "category":
          if (categorySlug) {
            return getStorefrontProductsByCategory({ data: { categorySlug, limit } });
          }
          return getStorefrontPublishedProducts({ data: undefined }).then((ps) =>
            ps.slice(0, limit),
          );
        case "manual": {
          if (!productIds?.length) return getStorefrontFeaturedProducts({ data: limit });
          const all = await getStorefrontPublishedProducts({ data: undefined });
          return productIds
            .map((id) => all.find((p) => p.id === id))
            .filter((p): p is Product => p !== undefined)
            .slice(0, limit);
        }
        default:
          return getStorefrontPublishedProducts({ data: undefined }).then((ps) =>
            ps.slice(0, limit),
          );
      }
    },
    staleTime: 0,
      refetchOnWindowFocus: true,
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
          {products.map((p) => (
            <ProductCard key={p.id} product={p} variant="default" />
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
    return <ConfigDrivenSection config={props.config} {...(props.className ? { className: props.className } : {})} />;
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
        {products.map((p) => (
          <ProductCard key={p.id} product={p} variant="default" />
        ))}
      </div>
    </section>
  );
}
