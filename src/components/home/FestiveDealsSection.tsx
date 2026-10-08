/**
 * FESTIVE DEALS SECTION — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Showcase best deals during festivals
 * Displays products with actual discounts from the product catalog
 */

import React from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { Product } from "@/lib/products";
import { getPublishedProducts, getDiscountPercent } from "@/lib/products";
import { FestiveProductCard } from "@/components/shop/FestiveProductCard";
import { getCurrentFestival, getFestiveTheme } from "@/lib/festive";
import { cn } from "@/lib/utils";

type FestiveDealsProps = {
  heading?: string;
  limit?: number;
  className?: string;
};

export function FestiveDealsSection({
  heading,
  limit = 8,
  className,
}: FestiveDealsProps) {
  const festival = getCurrentFestival();
  const theme = getFestiveTheme(festival);

  const { data: allProducts = [] } = useQuery<Product[]>({
    queryKey: ["products", "published"],
    queryFn: () => getPublishedProducts() as Promise<Product[]>,
    staleTime: 60_000,
  });

  // Filter products with discounts
  const dealsProducts = allProducts
    .filter((p) => getDiscountPercent(p) > 0)
    .slice(0, limit);

  if (dealsProducts.length === 0) return null;

  return (
    <section className={cn("w-full", className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className={cn("text-3xl font-bold flex items-center gap-2", theme.text)}>
            {festival === "dashain" ? "🎊" : "🌅"}{" "}
            {heading || "Festival Deals"}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {festival === "dashain"
              ? "Celebrate Dashain with amazing discounts"
              : "Celebrate Chhath with special offers"}
          </p>
        </div>
        <Link
          to="/shop?sort=newest"
          className={cn(
            "inline-flex items-center px-4 py-2 rounded-lg font-semibold",
            `bg-gradient-to-r ${theme.primary} text-white`,
            "hover:shadow-lg transition-shadow duration-200",
          )}
        >
          View All →
        </Link>
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
        {dealsProducts.map((product) => (
          <FestiveProductCard
            key={product.id}
            product={product}
            variant="default"
            showBadge={true}
          />
        ))}
      </div>

      {/* Festive Bottom Decoration */}
      <div className={cn(
        "mt-12 py-8 rounded-xl bg-gradient-to-r px-6 text-white text-center",
        `${theme.primary}`,
      )}>
        <p className="text-lg font-semibold mb-2">
          {festival === "dashain"
            ? "🪷 Celebrate with Premium Quality"
            : "🌅 Celebrate Tradition & Culture"}
        </p>
        <p className="text-sm opacity-90">
          {festival === "dashain"
            ? "Exclusive Dashain collection featuring your favorite products"
            : "Special Chhath Puja selection for your celebrations"}
        </p>
      </div>
    </section>
  );
}
