import { cn } from "@/lib/utils";
import { useStoreConfig } from "@/providers/StoreProvider";
import { formatPrice } from "@/config/store";

/**
 * PRICE DISPLAY — LightMart Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders a product price with optional compare-at (strikethrough) price and
 * discount percentage pill. All formatting uses the store's currency config.
 *
 * Size variants:
 *   sm   — product cards, compact listings
 *   md   — default / search results
 *   lg   — product detail page hero price
 *
 * @example
 *   <PriceDisplay price={350} compareAtPrice={500} />
 *   <PriceDisplay price={1299} size="lg" showDiscount />
 */

type PriceSize = "sm" | "md" | "lg";

type PriceDisplayProps = {
  /** Selling price */
  price: number;
  /** Original price — shows strikethrough when greater than price */
  compareAtPrice?: number | null;
  /** Override the auto-calculated discount %. Pass 0 to hide the pill. */
  discountPercent?: number | null;
  /** Whether to show the green discount pill next to the prices */
  showDiscount?: boolean;
  size?: PriceSize;
  className?: string;
};

const priceTextSize: Record<PriceSize, string> = {
  sm: "text-sm  font-bold",
  md: "text-base font-bold",
  lg: "text-2xl  font-extrabold",
};

const compareTextSize: Record<PriceSize, string> = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
};

const discountTextSize: Record<PriceSize, string> = {
  sm: "text-[10px]",
  md: "text-xs",
  lg: "text-sm",
};

export function PriceDisplay({
  price,
  compareAtPrice,
  discountPercent,
  showDiscount = true,
  size = "md",
  className,
}: PriceDisplayProps) {
  const config = useStoreConfig();

  // Auto-calculate discount if not explicitly provided
  const discount =
    discountPercent !== undefined && discountPercent !== null
      ? discountPercent
      : compareAtPrice && compareAtPrice > price
        ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100)
        : 0;

  const hasCompare = !!compareAtPrice && compareAtPrice > price;
  const showPill = showDiscount && discount > 0;

  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      {/* Selling price */}
      <span className={cn("text-price", priceTextSize[size])}>
        {formatPrice(price, config)}
      </span>

      {/* Compare-at (crossed out) + inline discount % */}
      {hasCompare && (
        <span className="flex items-baseline gap-1.5">
          <span
            className={cn(
              "text-compare line-through",
              compareTextSize[size],
            )}
          >
            {formatPrice(compareAtPrice!, config)}
          </span>
          {showPill && (
            <span
              className={cn(
                "font-semibold text-hot",
                discountTextSize[size],
              )}
            >
              -{discount}%
            </span>
          )}
        </span>
      )}
    </div>
  );
}
