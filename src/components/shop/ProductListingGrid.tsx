import { useNavigate } from "@tanstack/react-router";
import { cardKey } from "@/lib/variants";
import { ShoppingBag, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProductCard } from "@/components/shop/ProductCard";
import { ProductCardSkeleton } from "@/components/shop/states/LoadingSkeleton";
import type { PaginatedResult } from "@/lib/listing";
import type { ListingSearch } from "@/lib/listingSchema";

/**
 * PRODUCT LISTING GRID — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Responsive product grid with:
 *  • Loading skeleton state
 *  • Empty state with clear-filters CTA
 *  • Pagination controls (prev / page numbers / next)
 *  • Result count indicator
 */

type ProductListingGridProps = {
  result: PaginatedResult;
  search: ListingSearch;
  loading?: boolean;
  className?: string;
};

export function ProductListingGrid({
  result,
  search,
  loading = false,
  className,
}: ProductListingGridProps) {
  const navigate = useNavigate();

  function goToPage(page: number) {
    navigate({ to: "/shop", search: { ...search, page } });
    // Scroll to top of listing
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div
        className={cn(
          "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4",
          className,
        )}
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  // ── Empty state ────────────────────────────────────────────────────────────
  if (result.items.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-4 py-20 text-center",
          className,
        )}
        role="status"
        aria-label="No products found"
      >
        <div className="grid size-16 place-items-center rounded-2xl bg-muted text-muted-foreground">
          <ShoppingBag className="size-7" strokeWidth={1.5} />
        </div>
        <div className="max-w-xs">
          <p className="text-base font-semibold text-foreground">No products found</p>
          <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
            Try adjusting or clearing your filters to see more results.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            navigate({
              to: "/shop",
              search: { q: search.q, cat: search.cat, sub: search.sub },
            })
          }
          className={cn(
            "flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5",
            "text-sm font-semibold text-foreground hover:bg-accent transition-colors",
          )}
        >
          <RefreshCw className="size-3.5" />
          Clear filters
        </button>
      </div>
    );
  }

  // ── Product grid ───────────────────────────────────────────────────────────
  return (
    <div className={className}>
      {/* Result count */}
      <p className="mb-3 text-sm text-muted-foreground">
        {result.totalCount.toLocaleString()} {result.totalCount === 1 ? "product" : "products"}
        {result.totalPages > 1 && (
          <>
            {" "}
            — page {result.currentPage} of {result.totalPages}
          </>
        )}
      </p>

      {/* Grid */}
      <div
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4"
        aria-label={`${result.totalCount} products`}
      >
        {result.items.map((product) => (
          <ProductCard key={cardKey(product)} product={product} variant="default" />
        ))}
      </div>

      {/* Pagination */}
      {result.totalPages > 1 && (
        <Pagination
          current={result.currentPage}
          total={result.totalPages}
          onPage={goToPage}
          className="mt-8"
        />
      )}
    </div>
  );
}

// ─── Pagination ───────────────────────────────────────────────────────────────

type PaginationProps = {
  current: number;
  total: number;
  onPage: (page: number) => void;
  className?: string;
};

function Pagination({ current, total, onPage, className }: PaginationProps) {
  // Build visible page numbers (always show first, last, and ±2 around current)
  const pages = buildPageList(current, total);

  return (
    <nav
      aria-label="Pagination"
      className={cn("flex items-center justify-center gap-1.5", className)}
    >
      {/* Prev */}
      <button
        type="button"
        onClick={() => onPage(current - 1)}
        disabled={current <= 1}
        aria-label="Previous page"
        className={cn(
          "flex h-9 items-center gap-1 rounded-lg border border-border px-3",
          "text-sm font-semibold transition-colors",
          current <= 1 ? "pointer-events-none opacity-40" : "hover:bg-accent text-foreground",
        )}
      >
        ← Prev
      </button>

      {/* Page numbers */}
      {pages.map((item, idx) =>
        item === "…" ? (
          <span
            key={`ellipsis-${idx}`}
            className="flex h-9 w-9 items-center justify-center text-sm text-muted-foreground"
          >
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPage(item as number)}
            aria-label={`Page ${item}`}
            aria-current={item === current ? "page" : undefined}
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-lg border text-sm font-semibold transition-colors",
              item === current
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-foreground hover:bg-accent",
            )}
          >
            {item}
          </button>
        ),
      )}

      {/* Next */}
      <button
        type="button"
        onClick={() => onPage(current + 1)}
        disabled={current >= total}
        aria-label="Next page"
        className={cn(
          "flex h-9 items-center gap-1 rounded-lg border border-border px-3",
          "text-sm font-semibold transition-colors",
          current >= total ? "pointer-events-none opacity-40" : "hover:bg-accent text-foreground",
        )}
      >
        Next →
      </button>
    </nav>
  );
}

function buildPageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const result: (number | "…")[] = [];
  const show = new Set(
    [1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total),
  );
  let prev = 0;
  for (const p of Array.from(show).sort((a, b) => a - b)) {
    if (prev && p - prev > 1) result.push("…");
    result.push(p);
    prev = p;
  }
  return result;
}
