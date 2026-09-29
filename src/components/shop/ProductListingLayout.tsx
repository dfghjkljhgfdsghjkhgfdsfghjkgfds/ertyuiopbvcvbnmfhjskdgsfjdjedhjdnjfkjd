import { cn } from "@/lib/utils";
import { FilterSidebar }      from "@/components/shop/FilterSidebar";
import { MobileFilterBar }    from "@/components/shop/MobileFilterBar";
import { ProductListingGrid } from "@/components/shop/ProductListingGrid";
import type { FilterOptions, PaginatedResult } from "@/lib/listing";
import type { ListingSearch } from "@/lib/listingSchema";

/**
 * PRODUCT LISTING LAYOUT — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Reusable two-panel layout used by ALL listing surfaces:
 *   /shop            — all products
 *   /shop?cat=bulbs  — category page
 *   /shop?q=led      — search results
 *   /shop?brand=xxx  — brand page
 *
 * Desktop:   [FilterSidebar (left, sticky)] | [ProductListingGrid (right)]
 * Mobile:    [MobileFilterBar (top)] → [ProductListingGrid (full width)]
 *
 * The layout is purely presentational — all data (search, result, options)
 * is passed in from the route.
 *
 * @example
 *   <ProductListingLayout
 *     title="LED Lights"
 *     search={search}
 *     result={pageResult}
 *     options={filterOptions}
 *   />
 */

type ProductListingLayoutProps = {
  /** Page heading — category name, search query, etc. */
  title: string;
  /** Optional breadcrumb subtitle */
  subtitle?: string | undefined;
  search: ListingSearch;
  result: PaginatedResult;
  options: FilterOptions;
  loading?: boolean;
  className?: string;
};

export function ProductListingLayout({
  title,
  subtitle,
  search,
  result,
  options,
  loading = false,
  className,
}: ProductListingLayoutProps) {
  return (
    <div className={cn("mx-auto max-w-7xl px-4 pb-12 md:px-6", className)}>

      {/* ── Page title (desktop) ─────────────────────────────────────── */}
      <div className="hidden py-4 md:block">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">{title}</h1>
        {subtitle && (
          <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
        )}
      </div>

      {/* ── Mobile filter bar ────────────────────────────────────────── */}
      <MobileFilterBar
        search={search}
        options={options}
        totalCount={result.totalCount}
        className="-mx-4"
      />

      {/* ── Page title (mobile — below filter bar) ───────────────────── */}
      <div className="py-3 md:hidden">
        <h1 className="text-lg font-bold tracking-tight text-foreground">{title}</h1>
        {subtitle && (
          <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
        )}
      </div>

      {/* ── Main content: sidebar + grid ─────────────────────────────── */}
      <div className="flex items-start gap-6">

        {/* Desktop filter sidebar — sticky so it stays visible while scrolling */}
        <div className="hidden w-56 shrink-0 md:block lg:w-64">
          <div className="sticky top-[120px]">
            <FilterSidebar
              search={search}
              options={options}
              totalCount={result.totalCount}
            />
          </div>
        </div>

        {/* Product grid */}
        <div className="min-w-0 flex-1">
          <ProductListingGrid
            result={result}
            search={search}
            loading={loading}
          />
        </div>
      </div>
    </div>
  );
}
