/**
 * FESTIVE DEALS SECTION — LightMart
 * Showcase best deals during festivals
 * Displays products from database-managed festival deals
 */

import React from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { Product } from "@/lib/products";
import { getPublishedProducts } from "@/lib/products";
import { getFestivalDeals, parseFestivalProducts } from "@/lib/festival-deals-fn";
import type { FestivalDeal } from "@/lib/db/schema/homepage";
import { FestiveProductCard } from "@/components/shop/FestiveProductCard";
import { getCurrentFestival, getFestiveTheme } from "@/lib/festive";
import { cn } from "@/lib/utils";

type FestiveDealsProps = {
  className?: string;
};

export function FestiveDealsSection({ className }: FestiveDealsProps) {
  const festival = getCurrentFestival();
  const theme = getFestiveTheme(festival);

  // Fetch all products
  const { data: allProducts = [] } = useQuery<Product[]>({
    queryKey: ["products", "published"],
    queryFn: () => getPublishedProducts() as Promise<Product[]>,
    staleTime: 60_000,
  });

  // Fetch festival deals from database
  const { data: festivalDealsData = [] } = useQuery<FestivalDeal[]>({
    queryKey: ["festival-deals", festival],
    queryFn: async () => {
      try {
        return await getFestivalDeals({
          festivalType: festival as "dashain" | "chhath" | "general",
        });
      } catch (error) {
        console.error("Failed to fetch festival deals:", error);
        return [];
      }
    },
    staleTime: 120_000, // 2 minutes
  });

  // Get first active deal (or show first one)
  const activeDeal = festivalDealsData[0];

  if (!activeDeal || !allProducts.length) return null;

  // Get products for this deal
  const dealProductIds = parseFestivalProducts(activeDeal.productIds);
  const dealProducts = allProducts
    .filter((p) => dealProductIds.includes(p.id))
    .slice(0, activeDeal.limitCount || 8);

  if (dealProducts.length === 0) return null;

  return (
    <section className={cn("w-full", className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className={cn("text-3xl font-bold flex items-center gap-2", theme.text)}>
            {activeDeal.emoji} {activeDeal.heading}
          </h2>
          <p className="mt-2 text-muted-foreground">{activeDeal.description}</p>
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
        {dealProducts.map((product) => (
          <FestiveProductCard
            key={product.id}
            product={product}
            variant="default"
            showBadge={true}
          />
        ))}
      </div>

      {/* Festive Bottom Decoration */}
      <div
        className={cn(
          "mt-12 py-8 rounded-xl bg-gradient-to-r px-6 text-white text-center",
          activeDeal.bgGradient || theme.primary,
        )}
      >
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
