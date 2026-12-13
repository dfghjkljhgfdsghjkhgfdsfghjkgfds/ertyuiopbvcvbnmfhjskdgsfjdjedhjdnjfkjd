import { Star, StarHalf } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * RATING STARS — ADS Wholesaler Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Displays a 1–5 star rating. Supports:
 *   - Full stars only (default, fast render)
 *   - Half-star precision (halfStars prop)
 *   - Numeric rating label (e.g. "4.5")
 *   - Review count label (e.g. "(21)")
 *
 * Size variants: xs | sm | md | lg
 *
 * @example
 *   <RatingStars rating={4} count={38} />
 *   <RatingStars rating={4.5} halfStars size="lg" showValue />
 */

type RatingSize = "xs" | "sm" | "md" | "lg";

type RatingStarsProps = {
  /** Rating value 0–5 */
  rating: number;
  /** Total number of ratings/reviews */
  count?: number;
  /** Render half-star when rating has a 0.5 fraction */
  halfStars?: boolean;
  /** Show the numeric rating value next to stars */
  showValue?: boolean;
  /** Show the count in parentheses */
  showCount?: boolean;
  size?: RatingSize;
  className?: string;
};

const starSize: Record<RatingSize, string> = {
  xs: "size-3",
  sm: "size-3.5",
  md: "size-4",
  lg: "size-5",
};

const labelSize: Record<RatingSize, string> = {
  xs: "text-[10px]",
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
};

export function RatingStars({
  rating,
  count,
  halfStars = false,
  showValue = false,
  showCount = true,
  size = "sm",
  className,
}: RatingStarsProps) {
  // Clamp to 0–5
  const clamped = Math.max(0, Math.min(5, rating));
  const starClass = starSize[size];

  const stars = Array.from({ length: 5 }, (_, i) => {
    const position = i + 1;
    if (halfStars) {
      if (clamped >= position) return "full";
      if (clamped >= position - 0.5) return "half";
      return "empty";
    }
    return Math.round(clamped) >= position ? "full" : "empty";
  });

  return (
    <div className={cn("flex items-center gap-1", className)}>
      {/* Stars row */}
      <div className="flex items-center gap-0.5">
        {stars.map((type, i) => {
          if (type === "full") {
            return (
              <Star
                key={i}
                className={cn(starClass, "fill-star text-star")}
                strokeWidth={0}
                aria-hidden="true"
              />
            );
          }
          if (type === "half") {
            return (
              <StarHalf
                key={i}
                className={cn(starClass, "fill-star text-star")}
                strokeWidth={0}
                aria-hidden="true"
              />
            );
          }
          return (
            <Star
              key={i}
              className={cn(starClass, "fill-star-empty text-star-empty")}
              strokeWidth={0}
              aria-hidden="true"
            />
          );
        })}
      </div>

      {/* Numeric value */}
      {showValue && (
        <span className={cn("font-semibold text-foreground tabular-nums", labelSize[size])}>
          {clamped % 1 === 0 ? `${clamped}.0` : clamped.toFixed(1)}
        </span>
      )}

      {/* Review count */}
      {showCount && count !== undefined && count > 0 && (
        <span className={cn("text-muted-foreground tabular-nums", labelSize[size])}>
          ({count.toLocaleString()})
        </span>
      )}

      {/* Screen-reader label */}
      <span className="sr-only">
        {clamped} out of 5 stars{count !== undefined ? `, ${count} reviews` : ""}
      </span>
    </div>
  );
}
