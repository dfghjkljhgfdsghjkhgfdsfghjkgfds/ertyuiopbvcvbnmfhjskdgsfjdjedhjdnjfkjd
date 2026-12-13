import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { SlidersHorizontal, ArrowUpDown, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FilterOptions } from "@/lib/listing";
import type { ListingSearch, SortKey } from "@/lib/listingSchema";
import { PRICE_SORTS, SORT_LABELS, SORT_MENU, countActiveFilters } from "@/lib/listingSchema";
import { FilterSidebar } from "@/components/shop/FilterSidebar";

/**
 * MOBILE FILTER BAR — ADS Wholesaler Product Listing
 * ─────────────────────────────────────────────────────────────────────────────
 * Sticky top bar with:
 *  • Sort dropdown (opens an inline select-style popover)
 *  • Filter button (opens full-screen drawer containing FilterSidebar)
 *  • Active filter count badge
 *
 * Hidden on md+ — desktop uses the FilterSidebar directly.
 */

type MobileFilterBarProps = {
  search: ListingSearch;
  options: FilterOptions;
  totalCount: number;
  className?: string;
};

export function MobileFilterBar({ search, options, totalCount, className }: MobileFilterBarProps) {
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [sortOpen, setSortOpen] = React.useState(false);
  const navigate = useNavigate();
  const activeCount = countActiveFilters(search);
  const currentSort = search.sort ?? "relevance";
  const pricesHidden = options.priceMax <= 0;
  const sortMenu = SORT_MENU.filter((k) => !pricesHidden || !PRICE_SORTS.includes(k));

  function applySort(key: SortKey) {
    navigate({ to: "/shop", search: { ...search, sort: key, page: undefined } });
    setSortOpen(false);
  }

  return (
    <>
      {/* ── Sticky bar ─────────────────────────────────────────────────── */}
      <div
        className={cn(
          "flex items-center gap-2 border-b border-border bg-card px-4 py-2.5",
          "md:hidden",
          className,
        )}
      >
        {/* Sort button */}
        <div className="relative flex-1">
          <button
            type="button"
            onClick={() => {
              setSortOpen((o) => !o);
              setFilterOpen(false);
            }}
            className={cn(
              "flex w-full items-center justify-between gap-2 rounded-lg border border-border",
              "bg-card px-3 py-2 text-sm font-semibold text-foreground",
              "hover:bg-accent transition-colors",
            )}
          >
            <span className="flex items-center gap-1.5">
              <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{SORT_LABELS[currentSort]}</span>
            </span>
            <ChevronDown
              className={cn(
                "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                sortOpen && "rotate-180",
              )}
            />
          </button>

          {/* Sort popover */}
          {sortOpen && (
            <div
              className={cn(
                "absolute left-0 top-full z-50 mt-1 w-full",
                "rounded-xl border border-border bg-card",
                "shadow-[var(--shadow-lg)] overflow-hidden",
                "animate-in fade-in-0 zoom-in-95 duration-100",
              )}
            >
              {sortMenu.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applySort(key as SortKey)}
                  className={cn(
                    "flex w-full items-center px-4 py-2.5 text-sm transition-colors text-left",
                    currentSort === key
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-foreground hover:bg-accent",
                  )}
                >
                  {SORT_LABELS[key as SortKey]}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Filter button */}
        <button
          type="button"
          onClick={() => {
            setFilterOpen(true);
            setSortOpen(false);
          }}
          aria-label={`Filters${activeCount > 0 ? `, ${activeCount} active` : ""}`}
          className={cn(
            "relative flex items-center gap-1.5 rounded-lg border px-3 py-2",
            "text-sm font-semibold transition-colors",
            activeCount > 0
              ? "border-primary bg-primary/10 text-primary"
              : "border-border bg-card text-foreground hover:bg-accent",
          )}
        >
          <SlidersHorizontal className="size-3.5 shrink-0" />
          Filters
          {activeCount > 0 && (
            <span className="flex size-4.5 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      {/* ── Filter drawer ──────────────────────────────────────────────── */}
      {filterOpen && (
        <MobileFilterDrawer
          search={search}
          options={options}
          totalCount={totalCount}
          onClose={() => setFilterOpen(false)}
        />
      )}

      {/* Close sort popover on outside click */}
      {sortOpen && (
        <div className="fixed inset-0 z-40" aria-hidden="true" onClick={() => setSortOpen(false)} />
      )}
    </>
  );
}

// ─── Mobile Filter Drawer ─────────────────────────────────────────────────────

type MobileFilterDrawerProps = {
  search: ListingSearch;
  options: FilterOptions;
  totalCount: number;
  onClose: () => void;
};

function MobileFilterDrawer({ search, options, totalCount, onClose }: MobileFilterDrawerProps) {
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

  return (
    <div
      className="fixed inset-0 z-50 md:hidden"
      aria-modal="true"
      role="dialog"
      aria-label="Filters"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/25 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel — slides up from bottom */}
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 flex flex-col",
          "max-h-[90dvh] rounded-t-2xl bg-background",
          "shadow-[var(--shadow-lg)]",
          "animate-in slide-in-from-bottom-4 duration-200",
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <span className="text-base font-bold text-foreground">Filters</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {/* Scrollable filter content */}
        <div className="flex-1 overflow-y-auto">
          <FilterSidebar
            search={search}
            options={options}
            totalCount={totalCount}
            className="rounded-none border-0 shadow-none"
          />
        </div>

        {/* Footer CTA */}
        <div className="border-t border-border px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className={cn(
              "w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground",
              "hover:bg-primary-hover transition-colors",
            )}
          >
            Show {totalCount} result{totalCount !== 1 ? "s" : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
