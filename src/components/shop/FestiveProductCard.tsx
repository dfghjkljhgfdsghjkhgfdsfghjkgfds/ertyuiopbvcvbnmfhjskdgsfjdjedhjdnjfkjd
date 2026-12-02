/**
 * FESTIVE PRODUCT CARD ENHANCEMENT — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Wraps existing ProductCard with festive visual enhancements:
 *  - Festive corner badges for eligible products
 *  - Elegant hover animations
 *  - Subtle animated borders
 *  - Golden glow effects
 *
 * Non-intrusive: doesn't modify the underlying product data or checkout logic
 */

import { cardKey } from "@/lib/variants";
import React from "react";
import type { Product } from "@/lib/products";
import { ProductCard } from "@/components/shop/ProductCard";
import { getCurrentFestival, getFestiveTheme } from "@/lib/festive";
import { cn } from "@/lib/utils";

type FestiveProductCardProps = {
  product: Product;
  isFestival?: boolean; // Manually set if different from global festival
  showBadge?: boolean; // Show festive badge
  variant?: "default" | "compact" | "horizontal";
  className?: string;
};

export function FestiveProductCard({
  product,
  isFestival = true,
  showBadge = true,
  variant = "default",
  className,
}: FestiveProductCardProps) {
  const festival = getCurrentFestival();
  const theme = getFestiveTheme(festival);

  if (!isFestival) {
    return <ProductCard product={product} variant={variant} className={className} />;
  }

  return (
    <div
      className={cn(
        "relative group",
        // Subtle animated glow on hover
        "transition-all duration-300",
        className,
      )}
      style={{
        animation: "none",
      }}
    >
      {/* Festive Corner Badge */}
      {showBadge && (
        <div
          className={cn(
            "absolute top-2 right-2 z-20 px-3 py-1.5 rounded-lg text-xs font-bold text-white",
            `bg-gradient-to-br ${theme.primary}`,
            "shadow-lg",
            "transform group-hover:scale-110 transition-transform duration-200",
          )}
        >
          {festival === "dashain" ? "🎊 Festival Deal" : "🌅 Chhath Special"}
        </div>
      )}

      {/* Animated Border Glow (on hover) */}
      <div
        className={cn(
          "absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100",
          `bg-gradient-to-r ${theme.primary}`,
          "transition-opacity duration-300 blur-md -z-10",
        )}
      />

      {/* Product Card */}
      <div className="relative bg-card rounded-lg overflow-hidden">
        <ProductCard product={product} variant={variant} />
      </div>

      {/* Festive Lighting Effect (pure CSS) */}
      <style>{`
        .group:hover {
          box-shadow: 0 0 20px rgba(255, 152, 0, 0.2);
        }
      `}</style>
    </div>
  );
}

/**
 * Batch render multiple products with festive enhancements
 */
export function FestiveProductGrid({
  products,
  className,
}: {
  products: Product[];
  className?: string;
}) {
  return (
    <div className={cn("grid gap-4 md:gap-6", className)}>
      {products.map((product) => (
        <FestiveProductCard key={cardKey(product)} product={product} />
      ))}
    </div>
  );
}
