import { cn } from "@/lib/utils";
import { contrastText } from "@/lib/banner-colors";
import type { ProductBadge as ProductBadgeType } from "@/lib/products";

/**
 * PRODUCT BADGE — ADS Wholesaler Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders product label badges: Sale, New, Hot, % Off.
 * Badge colours are driven entirely by CSS tokens — no raw colour values here.
 *
 * All four badge "tones" map to design tokens defined in styles.css:
 *   sale → --sale / --sale-foreground    (amber)
 *   new  → --new  / --new-foreground     (teal)
 *   hot  → --hot  / --hot-foreground     (red-orange)
 *   off  → --off  / --off-foreground     (vivid orange — discount %)
 *
 * Size variants: sm | md
 *
 * @example
 *   <ProductBadge badge={{ label: "Sale", tone: "sale" }} />
 *   <ProductBadge badge={{ label: "-18%", tone: "off" }} size="md" />
 *   <ProductBadge discountPercent={22} />   // auto-generates "-22% off" badge
 */

type BadgeSize = "sm" | "md";

type ProductBadgeProps = {
  /** Pass a badge object from the Product type */
  badge?: ProductBadgeType | null;
  /**
   * Auto-render a discount badge when no explicit badge is provided.
   * Ignored if `badge` is set.
   */
  discountPercent?: number;
  size?: BadgeSize;
  className?: string;
};

// Tone → Tailwind class pairs (all reference CSS tokens)
const toneClasses: Record<Exclude<ProductBadgeType["tone"], "custom">, string> = {
  sale: "bg-sale text-sale-foreground",
  new: "bg-new  text-new-foreground",
  hot: "bg-hot  text-hot-foreground",
  off: "bg-off  text-off-foreground",
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: "px-2   py-0.5 text-[10px] font-bold",
  md: "px-2.5 py-1   text-xs     font-bold",
};

export function ProductBadge({
  badge,
  discountPercent,
  size = "sm",
  className,
}: ProductBadgeProps) {
  // Only show explicit badges with sale/new/hot tones — never auto-generate discount badges
  const resolved: ProductBadgeType | null = badge && badge.tone !== "off" ? badge : null;

  if (!resolved) return null;

  if (resolved.tone === "custom") {
    const bg = resolved.color && /^#[0-9a-f]{6}$/i.test(resolved.color) ? resolved.color : "#e11d48";
    return (
      <span
        className={cn("inline-flex items-center rounded-full leading-none", sizeClasses[size], className)}
        style={{ background: bg, color: contrastText(bg) }}
      >
        {resolved.label}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full leading-none",
        toneClasses[resolved.tone],
        sizeClasses[size],
        className,
      )}
    >
      {resolved.label}
    </span>
  );
}
