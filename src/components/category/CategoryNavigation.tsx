import * as React from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Lightbulb, Lamp, LampCeiling, LampDesk, LampWallUp, LampFloor,
  Zap, Sun, Battery, Fan, Cable, Plug, Shield, Wrench,
  Sparkles, Tag, Wifi, Flashlight, PartyPopper,
  ChevronLeft, ChevronRight, ChevronDown, X, Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { sortedCategories } from "@/config/categories";
import type { CategoryIconKey, Category } from "@/config/categories";
import { CategoryMenu } from "@/components/category/CategoryMenu";

/**
 * CATEGORY NAVIGATION — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Horizontal category navigation bar. Sits directly below the Header.
 *
 * DESKTOP (≥ md)
 * ─────────────────────────────────────────────────────────────────────────────
 *   • Full-width scrollable strip of category labels.
 *   • Left / right arrow buttons appear when content overflows.
 *   • Each label opens a subcategory dropdown on hover (CategoryMenu).
 *   • Active category is highlighted with the primary colour.
 *   • "All Categories" pill on the far left links to /shop.
 *
 * MOBILE (< md)
 * ─────────────────────────────────────────────────────────────────────────────
 *   • Horizontal scroll strip with icon + label tiles.
 *   • Each tile links directly to /shop?cat=<slug> (no hover dropdown).
 *   • A "All" pill is prepended.
 *   • A "Browse All ≡" button at the right opens the full mobile menu drawer.
 *
 * MOBILE DRAWER
 * ─────────────────────────────────────────────────────────────────────────────
 *   • Full-screen slide-in drawer with all categories.
 *   • Expanding accordion per category to reveal subcategories.
 *   • Closes on Escape, backdrop tap, or after navigation.
 */

// ─── Icon registry ────────────────────────────────────────────────────────────

/**
 * Maps CategoryIconKey → Lucide React component.
 * Add an entry here whenever a new CategoryIconKey is defined in categories.ts.
 */
const iconRegistry: Record<CategoryIconKey, React.ElementType> = {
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

// ─── CategoryNavigation ───────────────────────────────────────────────────────

type CategoryNavigationProps = {
  /**
   * When true the bar is sticky (stays below the header as user scrolls).
   * Default: true. Pass false for embedded / non-sticky usage.
   */
  sticky?: boolean;
  /** Additional className on the outer wrapper */
  className?: string;
};

export function CategoryNavigation({
  sticky = true,
  className,
}: CategoryNavigationProps) {
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);

  // ── Scroll shadow indicators ──────────────────────────────────────────────

  function updateScrollState() {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();
    el.addEventListener("scroll", updateScrollState, { passive: true });
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", updateScrollState);
      ro.disconnect();
    };
  }, []);

  function scrollBy(dir: "left" | "right") {
    scrollRef.current?.scrollBy({
      left: dir === "right" ? 240 : -240,
      behavior: "smooth",
    });
  }

  return (
    <>
      {/* ═══════════════════ NAV BAR ════════════════════ */}
      <div
        role="navigation"
        aria-label="Product categories"
        className={cn(
          "z-30 border-b border-border bg-card",
          sticky && "sticky top-[73px]",   // sits just below the 73px header
          className,
        )}
      >
        {/* ── DESKTOP strip ─────────────────────────────────────────────── */}
        <div className="relative hidden md:block">
          {/* Left fade + scroll button */}
          {canScrollLeft && (
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-card to-transparent" />
          )}
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollBy("left")}
              aria-label="Scroll categories left"
              className={cn(
                "absolute left-1 top-1/2 z-20 -translate-y-1/2",
                "grid size-7 place-items-center rounded-full",
                "border border-border bg-card text-muted-foreground",
                "shadow-[var(--shadow-sm)] hover:bg-accent hover:text-foreground",
                "transition-colors",
              )}
            >
              <ChevronLeft className="size-3.5" />
            </button>
          )}

          {/* Scrollable category strip */}
          <div
            ref={scrollRef}
            className={cn(
              "mx-auto flex max-w-7xl items-center gap-0.5",
              "overflow-x-auto scrollbar-hide",
              "px-6 py-1",
            )}
          >
            {/* "All" pill */}
            <AllPill />

            {/* Category items */}
            {sortedCategories.map((cat) => (
              <CategoryMenu key={cat.slug} category={cat} />
            ))}
          </div>

          {/* Right fade + scroll button */}
          {canScrollRight && (
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-card to-transparent" />
          )}
          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollBy("right")}
              aria-label="Scroll categories right"
              className={cn(
                "absolute right-1 top-1/2 z-20 -translate-y-1/2",
                "grid size-7 place-items-center rounded-full",
                "border border-border bg-card text-muted-foreground",
                "shadow-[var(--shadow-sm)] hover:bg-accent hover:text-foreground",
                "transition-colors",
              )}
            >
              <ChevronRight className="size-3.5" />
            </button>
          )}
        </div>

        {/* ── MOBILE strip ──────────────────────────────────────────────── */}
        <div className="flex items-center md:hidden">
          {/* Horizontally scrollable icon tiles */}
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto scrollbar-hide px-3 py-2">
            {/* All pill */}
            <MobileAllPill />

            {/* Category tiles */}
            {sortedCategories.map((cat) => (
              <MobileCategoryTile key={cat.slug} category={cat} />
            ))}
          </div>

          {/* Browse All button */}
          <div className="shrink-0 border-l border-border pl-1 pr-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Browse all categories"
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-lg px-2 py-1.5",
                "text-muted-foreground hover:bg-accent hover:text-foreground",
                "transition-colors",
              )}
            >
              <Menu className="size-4 shrink-0" />
              <span className="text-[10px] font-semibold whitespace-nowrap">All</span>
            </button>
          </div>
        </div>
      </div>

      {/* ═══════════════════ MOBILE DRAWER ════════════════════ */}
      {drawerOpen && (
        <MobileDrawer onClose={() => setDrawerOpen(false)} />
      )}
    </>
  );
}

// ─── AllPill (desktop) ────────────────────────────────────────────────────────

function AllPill() {
  const searchString = useRouterState({ select: (s) => s.location.searchStr });
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAll = pathname === "/shop" && !searchString.includes("cat=");

  return (
    <Link
      to="/shop"
      className={cn(
        "flex shrink-0 items-center rounded-lg px-3 py-2.5",
        "text-sm font-semibold whitespace-nowrap transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isAll
          ? "bg-primary text-primary-foreground"
          : "text-foreground hover:bg-accent",
      )}
    >
      All Categories
    </Link>
  );
}

// ─── MobileAllPill ────────────────────────────────────────────────────────────

function MobileAllPill() {
  const searchString = useRouterState({ select: (s) => s.location.searchStr });
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAll = pathname === "/shop" && !searchString.includes("cat=");

  return (
    <Link
      to="/shop"
      className={cn(
        "flex shrink-0 items-center rounded-full px-3 py-1.5",
        "text-xs font-semibold whitespace-nowrap border",
        "transition-all duration-150",
        isAll
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-card text-foreground border-border hover:bg-accent",
      )}
    >
      All
    </Link>
  );
}

// ─── MobileCategoryTile ───────────────────────────────────────────────────────

function MobileCategoryTile({ category }: { category: Category }) {
  const searchString = useRouterState({ select: (s) => s.location.searchStr });
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isActive =
    pathname.startsWith("/shop") && searchString.includes(`cat=${category.slug}`);

  const Icon = iconRegistry[category.icon];

  return (
    <Link
      to="/shop"
      search={{ cat: category.slug }}
      className={cn(
        "flex shrink-0 flex-col items-center gap-1 rounded-xl px-3 py-1.5",
        "border transition-all duration-150",
        category.highlight
          ? isActive
            ? "bg-off text-off-foreground border-off"
            : "border-off/30 text-off hover:bg-off/8"
          : isActive
            ? "bg-primary/10 text-primary border-primary/20"
            : "bg-card text-muted-foreground border-border hover:bg-accent hover:text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" strokeWidth={1.75} />
      <span className="text-[10px] font-semibold whitespace-nowrap leading-none">
        {/* Shorten long labels on mobile */}
        {category.label.length > 12
          ? category.label.split(" ").slice(0, 2).join(" ")
          : category.label}
      </span>
    </Link>
  );
}

// ─── MobileDrawer ─────────────────────────────────────────────────────────────

type MobileDrawerProps = {
  onClose: () => void;
};

function MobileDrawer({ onClose }: MobileDrawerProps) {
  const [expandedSlug, setExpandedSlug] = React.useState<string | null>(null);

  // Close on Escape
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  function toggleExpand(slug: string) {
    setExpandedSlug((s) => (s === slug ? null : slug));
  }

  return (
    /* Backdrop */
    <div
      className={cn(
        "fixed inset-0 z-50 md:hidden",
        "bg-foreground/25 backdrop-blur-sm",
        "animate-in fade-in-0 duration-150",
      )}
      aria-modal="true"
      role="dialog"
      aria-label="All categories"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Panel — slides in from left */}
      <div
        className={cn(
          "absolute inset-y-0 left-0 flex w-[80vw] max-w-xs flex-col",
          "bg-card border-r border-border",
          "shadow-[var(--shadow-lg)]",
          "animate-in slide-in-from-left-4 duration-200",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <span className="text-base font-extrabold text-foreground">All Categories</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close categories menu"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {/* All link */}
        <Link
          to="/shop"
          onClick={onClose}
          className={cn(
            "flex items-center gap-3 border-b border-border px-4 py-3.5",
            "text-sm font-semibold text-primary hover:bg-accent transition-colors",
          )}
        >
          All Products
        </Link>

        {/* Scrollable category list */}
        <div className="flex-1 overflow-y-auto">
          {sortedCategories.map((cat) => {
            const Icon = iconRegistry[cat.icon];
            const isExpanded = expandedSlug === cat.slug;
            const hasSubcategories = cat.subcategories.length > 0;

            return (
              <div key={cat.slug} className="border-b border-border last:border-0">
                {/* Category row */}
                <div className="flex items-center">
                  {/* Navigate to category */}
                  <Link
                    to="/shop"
                    search={{ cat: cat.slug }}
                    onClick={onClose}
                    className={cn(
                      "flex flex-1 items-center gap-3 px-4 py-3.5",
                      "text-sm font-medium transition-colors hover:bg-accent",
                      cat.highlight ? "text-off font-semibold" : "text-foreground",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4.5 shrink-0",
                        cat.highlight ? "text-off" : "text-muted-foreground",
                      )}
                      strokeWidth={1.75}
                    />
                    {cat.label}
                  </Link>

                  {/* Expand toggle — only when subcategories exist */}
                  {hasSubcategories && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(cat.slug)}
                      aria-label={isExpanded ? `Collapse ${cat.label}` : `Expand ${cat.label}`}
                      aria-expanded={isExpanded}
                      className="grid size-10 shrink-0 place-items-center text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                    >
                      <ChevronDown
                        className={cn(
                          "size-4 transition-transform duration-150",
                          isExpanded && "rotate-180",
                        )}
                      />
                    </button>
                  )}
                </div>

                {/* Subcategory list */}
                {isExpanded && hasSubcategories && (
                  <div className="bg-secondary/50 pb-1 pt-0.5">
                    {cat.subcategories.map((sub) => (
                      <Link
                        key={sub.slug}
                        to="/shop"
                        search={{ cat: cat.slug, sub: sub.slug }}
                        onClick={onClose}
                        className={cn(
                          "flex items-center gap-3 py-2.5 pl-12 pr-4",
                          "text-sm text-foreground hover:bg-accent transition-colors",
                        )}
                      >
                        <span className="size-1 shrink-0 rounded-full bg-muted-foreground/50" aria-hidden="true" />
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
