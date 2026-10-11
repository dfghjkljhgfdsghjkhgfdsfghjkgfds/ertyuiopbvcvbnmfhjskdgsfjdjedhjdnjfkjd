/**
 * FESTIVE CATEGORY SECTION — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Enhanced category display with festive visual touches:
 *  - Festive gradient overlays
 *  - Animated hover states
 *  - Tasteful decorative elements
 *  - Responsive layout
 */

import { imgUrl } from "@/lib/image-url";
import React from "react";
import { Link } from "@tanstack/react-router";
import type { Category } from "@/config/categories";
import { getCurrentFestival, getFestiveTheme } from "@/lib/festive";
import { cn } from "@/lib/utils";

type FestiveCategorySectionProps = {
  categories: Category[];
  heading?: string;
  className?: string;
};

export function FestiveCategorySection({
  categories,
  heading = "Explore Festive Collections",
  className,
}: FestiveCategorySectionProps) {
  const festival = getCurrentFestival();
  const theme = getFestiveTheme(festival);

  return (
    <section className={cn("w-full", className)}>
      {/* Section Heading */}
      <div className="mb-8">
        <h2 className={cn("text-3xl font-bold", theme.text)}>
          {festival === "dashain"
            ? "✨ Dashain Collections"
            : "🌅 Chhath Puja Collections"}
        </h2>
        <p className="mt-2 text-muted-foreground">{heading}</p>
      </div>

      {/* Category Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
        {categories.map((category) => (
          <FestiveCategoryCard key={category.id} category={category} theme={theme} />
        ))}
      </div>
    </section>
  );
}

// ─── Individual Festive Category Card ──────────────────────────────────────

type FestiveCategoryCardProps = {
  category: Category;
  theme: ReturnType<typeof getFestiveTheme>;
};

function FestiveCategoryCard({ category, theme }: FestiveCategoryCardProps) {
  const festival = getCurrentFestival();

  return (
    <Link to={`/shop?category=${category.id}`}>
      <div
        className={cn(
          "relative group h-40 md:h-48 overflow-hidden rounded-xl",
          "cursor-pointer transition-all duration-300 shadow-card",
          "hover:shadow-lg hover:scale-105",
        )}
      >
        {/* Background Image */}
        {category.image && (
          <img
            src={imgUrl(category.image, 300)}
            alt={category.name}
            className={cn(
              "absolute inset-0 w-full h-full object-cover",
              "transition-transform duration-300 group-hover:scale-110",
            )}
          />
        )}

        {/* Festive Gradient Overlay */}
        <div
          className={cn(
            "absolute inset-0 bg-gradient-to-br",
            `${theme.primary} opacity-40`,
            "group-hover:opacity-50 transition-opacity duration-300",
          )}
        />

        {/* Content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
          <h3 className="text-center font-bold text-white text-lg md:text-xl drop-shadow">
            {category.name}
          </h3>

          {/* Festive Icon */}
          <span className="text-3xl mt-2 group-hover:scale-125 transition-transform duration-300">
            {festival === "dashain" ? "🎊" : "🌅"}
          </span>
        </div>

        {/* Festive Border Glow */}
        <div
          className={cn(
            "absolute inset-0 rounded-xl border-2 opacity-0 group-hover:opacity-100",
            `border-${festival === "dashain" ? "orange-400" : "amber-400"}`,
            "transition-opacity duration-300",
          )}
        />
      </div>
    </Link>
  );
}
