import { Link } from "@tanstack/react-router";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Lightbulb, Lamp, LampCeiling, LampDesk, LampWallUp, LampFloor,
  Zap, Sun, Battery, Fan, Cable, Plug, Shield, Wrench,
  Sparkles, Tag, Wifi, Flashlight, PartyPopper,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { getCategoryBySlug } from "@/config/categories";
import type { CategoryIconKey } from "@/config/categories";
import { categorySpotlights } from "@/config/banners";
import type { CategorySpotlight } from "@/config/banners";

/**
 * POPULAR CATEGORIES — LightMart Homepage
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders a horizontal scrollable slider of category cards.
 * Content is driven entirely by `categorySpotlights` in banners.ts —
 * add/remove/reorder entries there without touching this component.
 *
 * Each card shows:
 *  • Category icon (from the icon registry — same keys as CategoryNavigation)
 *  • Category name
 *  • Optional product count
 *  • Links to /shop?cat=<slug>
 *
 * Features:
 *  • Horizontal scroll with smooth scrolling
 *  • Left/Right arrow buttons (hidden when not needed)
 *  • Touch/swipe friendly
 *  • Responsive card sizing
 */

// ─── Icon registry (mirrors CategoryNavigation.tsx) ──────────────────────────

const iconRegistry: Record<CategoryIconKey, LucideIcon> = {
  lightbulb:       Lightbulb,
  lamp:            Lamp,
  "lamp-ceiling":  LampCeiling,
  "lamp-desk":     LampDesk,
  "lamp-wall-up":  LampWallUp,
  "lamp-floor":    LampFloor,
  zap:             Zap,
  sun:             Sun,
  battery:         Battery,
  fan:             Fan,
  cable:           Cable,
  plug:            Plug,
  shield:          Shield,
  wrench:          Wrench,
  sparkles:        Sparkles,
  wifi:            Wifi,
  flashlight:      Flashlight,
  "party-popper":  PartyPopper,
  tag:             Tag,
};

// ─── Component ───────────────────────────────────────────────────────────────

type PopularCategoriesProps = {
  /** Override the default spotlight list from banners.ts */
  spotlights?: CategorySpotlight[];
  className?: string;
};

export function PopularCategories({
  spotlights = categorySpotlights,
  className,
}: PopularCategoriesProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);

  // Resolve category data for each spotlight; skip entries with unknown slugs
  const resolved = spotlights
    .map((s) => ({ spotlight: s, category: getCategoryBySlug(s.categorySlug) }))
    .filter((r): r is { spotlight: CategorySpotlight; category: NonNullable<ReturnType<typeof getCategoryBySlug>> } =>
      r.category !== undefined,
    );

  // Update scroll button visibility
  const updateScrollButtons = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 1);
  }, []);

  // Check scroll on mount and resize
  React.useEffect(() => {
    updateScrollButtons();
    window.addEventListener("resize", updateScrollButtons);
    return () => window.removeEventListener("resize", updateScrollButtons);
  }, [updateScrollButtons]);

  // Scroll functions
  const scrollLeft = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: -300, behavior: "smooth" });
  };

  const scrollRight = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: 300, behavior: "smooth" });
  };

  if (resolved.length === 0) return null;

  return (
    <section aria-label="Popular categories" className={cn("relative", className)}>
      {/* Horizontal scrollable container */}
      <div
        ref={scrollRef}
        onScroll={updateScrollButtons}
        className={cn(
          "flex gap-3 overflow-x-auto scrollbar-hide",
          "scroll-smooth snap-x snap-mandatory",
          // Hide scrollbar
          "[&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]",
        )}
      >
        {resolved.map(({ spotlight, category }) => {
          const Icon = iconRegistry[category.icon];
          return (
            <CategoryCard
              key={category.slug}
              slug={category.slug}
              label={category.label}
              Icon={Icon}
              image={spotlight.image}
              productCount={spotlight.productCount}
              highlight={category.highlight}
            />
          );
        })}
      </div>

      {/* Left Arrow Button */}
      {canScrollLeft && (
        <button
          type="button"
          onClick={scrollLeft}
          aria-label="Scroll left"
          className={cn(
            "absolute left-0 top-1/2 z-10 -translate-y-1/2",
            "hidden md:grid size-10 place-items-center rounded-full",
            "bg-card/95 text-foreground backdrop-blur-sm",
            "border border-border shadow-[var(--shadow-md)]",
            "hover:bg-card active:scale-95 transition-all duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          <ChevronLeft className="size-5" />
        </button>
      )}

      {/* Right Arrow Button */}
      {canScrollRight && (
        <button
          type="button"
          onClick={scrollRight}
          aria-label="Scroll right"
          className={cn(
            "absolute right-0 top-1/2 z-10 -translate-y-1/2",
            "hidden md:grid size-10 place-items-center rounded-full",
            "bg-card/95 text-foreground backdrop-blur-sm",
            "border border-border shadow-[var(--shadow-md)]",
            "hover:bg-card active:scale-95 transition-all duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          <ChevronRight className="size-5" />
        </button>
      )}
    </section>
  );
}

// ─── Category Card ────────────────────────────────────────────────────────────

type CategoryCardProps = {
  slug: string;
  label: string;
  Icon: LucideIcon;
  image?: string | undefined;
  productCount?: number | undefined;
  highlight?: boolean | undefined;
};

function CategoryCard({
  slug,
  label,
  Icon,
  image,
  productCount,
  highlight,
}: CategoryCardProps) {
  return (
    <Link
      to="/shop"
      search={{ cat: slug }}
      className={cn(
        "group flex flex-col items-center gap-2 rounded-xl p-4 text-center",
        "border border-border bg-card shrink-0 snap-start",
        "w-[140px] md:w-[160px]", // Fixed width for slider
        "shadow-[var(--shadow-card)]",
        "transition-all duration-200 hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        highlight && "border-off/30 bg-off/5",
      )}
    >
      {/* Icon / image area */}
      <div
        className={cn(
          "grid size-14 md:size-16 place-items-center rounded-xl",
          "transition-colors duration-200",
          highlight
            ? "bg-off/10 text-off group-hover:bg-off/15"
            : "bg-primary/8 text-primary group-hover:bg-primary/12",
        )}
      >
        {image ? (
          <img
            src={image}
            alt={label}
            width={56}
            height={56}
            loading="lazy"
            className="size-10 md:size-11 object-contain"
          />
        ) : (
          <Icon className="size-7 md:size-8" strokeWidth={1.75} aria-hidden="true" />
        )}
      </div>

      {/* Label */}
      <span
        className={cn(
          "text-sm md:text-base font-semibold leading-tight",
          "line-clamp-2",
          highlight ? "text-off" : "text-foreground",
          "group-hover:text-primary transition-colors",
        )}
      >
        {label}
      </span>

      {/* Product count */}
      {productCount !== undefined && (
        <span className="text-xs md:text-sm text-muted-foreground tabular-nums">
          {productCount.toLocaleString()} products
        </span>
      )}
    </Link>
  );
}
