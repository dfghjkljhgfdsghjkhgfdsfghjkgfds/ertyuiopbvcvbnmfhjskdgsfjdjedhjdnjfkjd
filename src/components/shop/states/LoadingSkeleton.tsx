import { cn } from "@/lib/utils";

/**
 * LOADING SKELETONS — LightMart Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Placeholder shimmer components that match the shape of real content.
 * Use these as the loading state before actual data is available.
 *
 * Available skeletons:
 *   Skeleton              — base building block (any shape)
 *   ProductCardSkeleton   — matches ProductCard default layout
 *   ProductGridSkeleton   — n-column grid of ProductCardSkeletons
 *   NavSkeleton           — top navigation bar placeholder
 *   SectionHeadingSkeleton — section title + view-all placeholder
 *
 * All use the `.skeleton` CSS class defined in styles.css for the shimmer.
 *
 * @example
 *   <ProductGridSkeleton count={8} columns={4} />
 */

// ─── Base Skeleton ────────────────────────────────────────────────────────────

type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn("skeleton", className)}
      aria-hidden="true"
    />
  );
}

// ─── Product Card Skeleton ────────────────────────────────────────────────────

export function ProductCardSkeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-xl border border-border bg-card p-3 shadow-[var(--shadow-card)]",
        className,
      )}
      aria-hidden="true"
    >
      {/* Badge row */}
      <div className="flex justify-between mb-2">
        <Skeleton className="h-5 w-12 rounded-full" />
        <Skeleton className="size-5 rounded-full" />
      </div>

      {/* Image */}
      <Skeleton className="aspect-square w-full rounded-lg" />

      {/* Name lines */}
      <div className="mt-3 space-y-1.5">
        <Skeleton className="h-3.5 w-full rounded" />
        <Skeleton className="h-3.5 w-2/3 rounded" />
      </div>

      {/* Rating */}
      <Skeleton className="mt-2 h-3 w-20 rounded" />

      {/* Price row */}
      <div className="mt-2 flex items-center justify-between">
        <Skeleton className="h-4 w-16 rounded" />
        <Skeleton className="size-8 rounded-full" />
      </div>
    </div>
  );
}

// ─── Product Grid Skeleton ────────────────────────────────────────────────────

type ProductGridSkeletonProps = {
  count?: number;
  columns?: 2 | 3 | 4;
  className?: string;
};

const gridColClass: Record<2 | 3 | 4, string> = {
  2: "grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 md:grid-cols-4",
};

export function ProductGridSkeleton({
  count = 8,
  columns = 4,
  className,
}: ProductGridSkeletonProps) {
  return (
    <div
      className={cn("grid gap-4", gridColClass[columns], className)}
      aria-label="Loading products"
      aria-busy="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

// ─── Section Heading Skeleton ────────────────────────────────────────────────

export function SectionHeadingSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("flex items-center justify-between", className)} aria-hidden="true">
      <Skeleton className="h-5 w-32 rounded" />
      <Skeleton className="h-4 w-16 rounded" />
    </div>
  );
}

// ─── Nav Skeleton ─────────────────────────────────────────────────────────────

export function NavSkeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        "hidden md:flex items-center gap-6 px-6 py-4 border-b border-border bg-card",
        className,
      )}
      aria-hidden="true"
    >
      {/* Logo */}
      <Skeleton className="h-8 w-24 rounded-lg" />
      {/* Nav links */}
      <div className="flex flex-1 gap-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-4 w-14 rounded" />
        ))}
      </div>
      {/* Icons */}
      <div className="flex gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="size-5 rounded-full" />
        ))}
      </div>
    </div>
  );
}

// ─── Banner Skeleton ──────────────────────────────────────────────────────────

export function BannerSkeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn("skeleton w-full rounded-2xl", className)}
      style={{ aspectRatio: "3 / 1" }}
      aria-hidden="true"
    />
  );
}
