import { Link } from "@tanstack/react-router";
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
 * Renders a responsive grid of category cards.
 * Content is driven entirely by `categorySpotlights` in banners.ts —
 * add/remove/reorder entries there without touching this component.
 *
 * Each card shows:
 *  • Category icon (from the icon registry — same keys as CategoryNavigation)
 *  • Category name
 *  • Optional product count
 *  • Links to /shop?cat=<slug>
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
  // Resolve category data for each spotlight; skip entries with unknown slugs
  const resolved = spotlights
    .map((s) => ({ spotlight: s, category: getCategoryBySlug(s.categorySlug) }))
    .filter((r): r is { spotlight: CategorySpotlight; category: NonNullable<ReturnType<typeof getCategoryBySlug>> } =>
      r.category !== undefined,
    );

  if (resolved.length === 0) return null;

  return (
    <section aria-label="Popular categories" className={className}>
      {/* Responsive grid:
          mobile  → 3 cols
          sm      → 4 cols
          md      → 6 cols
          lg      → 6 cols (max 12 visible) */}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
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
        "group flex flex-col items-center gap-2 rounded-xl p-3 text-center",
        "border border-border bg-card",
        "shadow-[var(--shadow-card)]",
        "transition-all duration-200 hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        highlight && "border-off/30 bg-off/5",
      )}
    >
      {/* Icon / image area */}
      <div
        className={cn(
          "grid size-12 place-items-center rounded-xl",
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
            width={48}
            height={48}
            loading="lazy"
            className="size-8 object-contain"
          />
        ) : (
          <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
        )}
      </div>

      {/* Label */}
      <span
        className={cn(
          "text-xs font-semibold leading-tight",
          "line-clamp-2",
          highlight ? "text-off" : "text-foreground",
          "group-hover:text-primary transition-colors",
        )}
      >
        {label}
      </span>

      {/* Product count */}
      {productCount !== undefined && (
        <span className="text-[10px] text-muted-foreground tabular-nums">
          {productCount.toLocaleString()} products
        </span>
      )}
    </Link>
  );
}
