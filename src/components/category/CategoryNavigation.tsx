import * as React from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCatalog } from "@/providers/StoreProvider";
import type { StorefrontCategory } from "@/lib/storefront-data";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { CategoryIcon, resolveCategoryIcon, type CategoryIconKey } from "./CategoryIcon";

/**
 * CATEGORY NAVIGATION — LightMart (Flipkart-style)
 * ─────────────────────────────────────────────────────────────────────────────
 * A single row directly under the search header: an illustrated icon above
 * each category name, "For You" first. The active item gets a tinted icon tile
 * and a blue underline. Scrolls horizontally when there are more categories
 * than fit; desktop shows arrow buttons and a subcategory menu on hover.
 *
 * Categories come from the database (admin → Categories), in nav order.
 */

export function CategoryNavigation({ className }: { className?: string; sticky?: boolean }) {
  const { categories } = useCatalog();
  const location = useRouterState({ select: (s) => s.location });
  const activeCat =
    location.pathname === "/shop"
      ? ((location.search as Record<string, unknown>)["cat"] as string | undefined)
      : undefined;
  const forYouActive = location.pathname === "/";

  // After scrolling down the page, collapse to names only (Flipkart behaviour).
  // Two thresholds so the bar's own height change can't make it flicker.
  const [compact, setCompact] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setCompact((c) => (c ? window.scrollY > 60 : window.scrollY > 140));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollRef = React.useRef<HTMLUListElement>(null);
  const [canLeft, setCanLeft] = React.useState(false);
  const [canRight, setCanRight] = React.useState(false);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      setCanLeft(el.scrollLeft > 4);
      setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [categories.length]);

  // Keep the active category in view (e.g. arriving on /shop?cat=… from a link).
  React.useEffect(() => {
    const el = scrollRef.current?.querySelector<HTMLElement>("[data-active='true']");
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeCat]);

  if (categories.length === 0) return null;

  const scroll = (dir: 1 | -1) =>
    scrollRef.current?.scrollBy({ left: dir * 320, behavior: "smooth" });

  return (
    <CompactCtx.Provider value={compact}>
      <nav
        aria-label="Product categories"
        className={cn("border-b border-border bg-card", className)}
      >
        <div className="relative mx-auto max-w-7xl">
          {canLeft && <ScrollButton dir="left" onClick={() => scroll(-1)} />}
          <ul
            ref={scrollRef}
            className={cn(
              "flex items-stretch overflow-x-auto scrollbar-hide",
              "gap-0.5 px-1.5 md:gap-1 md:px-4",
              // Spread items across the bar when they all fit, like Flipkart.
              "lg:justify-between",
            )}
          >
            <li className="shrink-0">
              <NavItem to="/" label="For You" icon="for-you" active={forYouActive} />
            </li>
            {categories.map((cat, index) => (
              <li key={cat.id || cat.slug || `category-${index}`} className="shrink-0">
                <CategoryItem category={cat} active={activeCat === cat.slug} />
              </li>
            ))}
            
            {/* Add Category Button for Admin */}
            <li className="shrink-0 ml-auto">
              <Link
                to="/admin/categories"
                title="Add new category"
                className={cn(
                  "group relative flex flex-col items-center",
                  "w-[72px] gap-1 pb-2.5 pt-2 md:w-[84px]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md",
                )}
              >
                <span
                  className={cn(
                    "grid size-11 place-items-center rounded-xl transition-colors md:size-12",
                    "bg-primary/10 group-hover:bg-primary/20",
                  )}
                >
                  <svg
                    className="size-6 md:size-7 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </span>
                <span
                  className={cn(
                    "leading-tight",
                    "max-w-full truncate px-0.5 text-xs md:text-[13.5px]",
                    "font-medium text-primary",
                  )}
                >
                  Add
                </span>
              </Link>
            </li>
          </ul>
          {canRight && <ScrollButton dir="right" onClick={() => scroll(1)} />}
        </div>
      </nav>
    </CompactCtx.Provider>
  );
}

const CompactCtx = React.createContext(false);

// ─── Items ────────────────────────────────────────────────────────────────────

function CategoryItem({ category, active }: { category: StorefrontCategory; active: boolean }) {
  const item = (
    <NavItem
      to="/shop"
      search={{ cat: category.slug }}
      label={category.label}
      icon={resolveCategoryIcon(category)}
      // An uploaded picture is used only when the admin picks "Use category image".
      image={category.icon === "image" ? category.image : null}
      active={active}
    />
  );
  if (category.subcategories.length === 0) return item;

  return (
    <HoverCard openDelay={120} closeDelay={80}>
      <HoverCardTrigger asChild>
        <div>{item}</div>
      </HoverCardTrigger>
      <HoverCardContent align="start" sideOffset={0} className="hidden w-56 p-1.5 md:block">
        <Link
          to="/shop"
          search={{ cat: category.slug }}
          className="block rounded-md px-3 py-2 text-sm font-semibold text-foreground hover:bg-accent"
        >
          All {category.label}
        </Link>
        {category.subcategories.map((sub, index) => (
          <Link
            key={sub.id || sub.slug || `subcategory-${index}`}
            to="/shop"
            search={{ cat: category.slug, sub: sub.slug }}
            className="block rounded-md px-3 py-2 text-sm text-foreground/80 hover:bg-accent hover:text-foreground"
          >
            {sub.label}
          </Link>
        ))}
      </HoverCardContent>
    </HoverCard>
  );
}

type NavItemProps = {
  to: "/" | "/shop";
  search?: Record<string, string>;
  label: string;
  icon: CategoryIconKey;
  image?: string | null;
  active: boolean;
};

function NavItem({ to, search, label, icon, image, active }: NavItemProps) {
  const compact = React.useContext(CompactCtx);
  return (
    <Link
      to={to}
      search={search as never}
      title={label}
      data-active={active}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex flex-col items-center",
        compact
          ? "whitespace-nowrap px-3 py-2.5 md:px-3.5"
          : "w-[72px] gap-1 pb-2.5 pt-2 md:w-[84px]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md",
      )}
    >
      <span
        className={cn(
          "grid size-11 place-items-center rounded-xl transition-colors md:size-12",
          compact && "hidden",
          active ? "bg-[#E8F0FE]" : "group-hover:bg-muted/70",
        )}
      >
        {image ? (
          <img src={image} alt="" className="size-8 object-contain md:size-9" loading="lazy" />
        ) : (
          <CategoryIcon icon={icon} className="size-8 md:size-9" />
        )}
      </span>
      <span
        className={cn(
          "leading-tight",
          compact
            ? "text-[13px] md:text-sm"
            : "max-w-full truncate px-0.5 text-xs md:text-[13.5px]",
          active ? "font-bold text-foreground" : "font-medium text-foreground/90",
        )}
      >
        {label}
      </span>
      <span
        aria-hidden
        className={cn(
          "absolute bottom-0 h-[3px] rounded-full bg-[#2A55E5] transition-all",
          active ? (compact ? "inset-x-2 opacity-100" : "w-[64px] opacity-100") : "w-0 opacity-0",
        )}
      />
    </Link>
  );
}

function ScrollButton({ dir, onClick }: { dir: "left" | "right"; onClick: () => void }) {
  const Icon = dir === "left" ? ChevronLeft : ChevronRight;
  return (
    <>
      <div
        className={cn(
          "pointer-events-none absolute inset-y-0 z-10 hidden w-14 md:block",
          dir === "left" ? "left-0 bg-gradient-to-r" : "right-0 bg-gradient-to-l",
          "from-card to-transparent",
        )}
      />
      <button
        type="button"
        onClick={onClick}
        aria-label={`Scroll categories ${dir}`}
        className={cn(
          "absolute top-1/2 z-20 hidden size-8 -translate-y-1/2 place-items-center rounded-full md:grid",
          "border border-border bg-card text-foreground shadow-[var(--shadow-sm)] hover:bg-accent",
          dir === "left" ? "left-1" : "right-1",
        )}
      >
        <Icon className="size-4" />
      </button>
    </>
  );
}
