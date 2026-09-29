import * as React from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronDown, X, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { brands } from "@/lib/brands";
import { sortedCategories, getCategoryBySlug } from "@/config/categories";
import type { FilterOptions } from "@/lib/listing";
import type { ListingSearch, SortKey } from "@/lib/listingSchema";
import {
  SORT_LABELS,
  SORT_KEYS,
  splitParam,
  joinParam,
  countActiveFilters,
} from "@/lib/listingSchema";

/**
 * FILTER SIDEBAR — LightMart Product Listing
 * ─────────────────────────────────────────────────────────────────────────────
 * Desktop left-panel filter sidebar.
 * All changes update the URL search params via useNavigate — no local state
 * except for accordion expand/collapse.
 *
 * Filter groups:
 *  1. Sort (desktop — mirrors mobile sort bar)
 *  2. Category / Subcategory
 *  3. Brand
 *  4. Price range
 *  5. Discount
 *  6. Rating
 *  7. Availability
 *  8. Colour Temperature  (lighting-specific)
 *  9. Wattage             (lighting-specific)
 * 10. Colour
 */

type FilterSidebarProps = {
  search: ListingSearch;
  options: FilterOptions;
  totalCount: number;
  className?: string;
};

export function FilterSidebar({
  search,
  options,
  totalCount,
  className,
}: FilterSidebarProps) {
  const navigate   = useNavigate();
  const activeCount = countActiveFilters(search);

  function update(patch: Partial<ListingSearch>) {
    // Reset to page 1 whenever a filter changes
    navigate({
      to: "/shop",
      search: { ...search, ...patch, page: undefined },
    });
  }

  function clearAll() {
    navigate({
      to: "/shop",
      search: {
        q:   search.q,
        cat: search.cat,
        sub: search.sub,
      },
    });
  }

  return (
    <aside
      aria-label="Product filters"
      className={cn(
        "flex flex-col gap-0 rounded-xl border border-border bg-card",
        "shadow-[var(--shadow-card)] overflow-hidden",
        className,
      )}
    >
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="text-sm font-bold text-foreground">
          Filters
          {activeCount > 0 && (
            <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
              {activeCount}
            </span>
          )}
        </span>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <X className="size-3" /> Clear all
          </button>
        )}
      </div>

      {/* ── Sort ──────────────────────────────────────────────────────── */}
      <FilterGroup label="Sort By" defaultOpen>
        <div className="flex flex-col gap-1">
          {SORT_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => update({ sort: key as SortKey })}
              className={cn(
                "flex items-center rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                (search.sort ?? "relevance") === key
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-foreground hover:bg-accent",
              )}
            >
              {SORT_LABELS[key as SortKey]}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* ── Category ──────────────────────────────────────────────────── */}
      <FilterGroup label="Category" defaultOpen>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => update({ cat: undefined, sub: undefined })}
            className={cn(
              "flex items-center rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
              !search.cat ? "bg-primary/10 text-primary font-semibold" : "text-foreground hover:bg-accent",
            )}
          >
            All Categories
          </button>
          {sortedCategories.map((cat) => (
            <div key={cat.slug}>
              <button
                type="button"
                onClick={() =>
                  update({ cat: cat.slug, sub: undefined })
                }
                className={cn(
                  "flex w-full items-center rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                  search.cat === cat.slug && !search.sub
                    ? "bg-primary/10 text-primary font-semibold"
                    : cat.highlight
                      ? "text-off font-medium hover:bg-off/8"
                      : "text-foreground hover:bg-accent",
                )}
              >
                {cat.label}
              </button>
              {/* Subcategories — shown when this category is active */}
              {search.cat === cat.slug && cat.subcategories.length > 0 && (
                <div className="ml-3 mt-0.5 flex flex-col gap-0.5 border-l border-border pl-3">
                  {cat.subcategories.map((sub) => (
                    <button
                      key={sub.slug}
                      type="button"
                      onClick={() => update({ sub: sub.slug })}
                      className={cn(
                        "flex items-center rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                        search.sub === sub.slug
                          ? "text-primary font-semibold"
                          : "text-muted-foreground hover:text-foreground hover:bg-accent",
                      )}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </FilterGroup>

      {/* ── Brand ─────────────────────────────────────────────────────── */}
      {options.brands.length > 0 && (
        <FilterGroup label="Brand">
          <div className="flex flex-col gap-1">
            {brands
              .filter((b) => options.brands.some((o) => o.id === b.id))
              .map((b) => {
                const active = splitParam(search.brand).includes(b.id);
                return (
                  <CheckboxRow
                    key={b.id}
                    label={b.name}
                    checked={active}
                    count={options.brands.find((o) => o.id === b.id)?.count}
                    onChange={(checked) => {
                      const current = splitParam(search.brand);
                      const next = checked
                        ? [...current, b.id]
                        : current.filter((id) => id !== b.id);
                      update({ brand: next.length ? joinParam(next) : undefined });
                    }}
                  />
                );
              })}
          </div>
        </FilterGroup>
      )}

      {/* ── Price range ───────────────────────────────────────────────── */}
      {options.priceMax > 0 && (
        <FilterGroup label="Price Range">
          <PriceRangeFilter
            min={options.priceMin}
            max={options.priceMax}
            currentMin={search.minPrice}
            currentMax={search.maxPrice}
            onApply={(min, max) =>
              update({
                minPrice: min > options.priceMin ? min : undefined,
                maxPrice: max < options.priceMax ? max : undefined,
              })
            }
          />
        </FilterGroup>
      )}

      {/* ── Discount ──────────────────────────────────────────────────── */}
      {options.discounts.length > 0 && (
        <FilterGroup label="Discount">
          <div className="flex flex-col gap-1">
            {options.discounts.map(({ minPct, count }) => (
              <CheckboxRow
                key={minPct}
                label={`${minPct}% or more`}
                checked={(search.discount ?? 0) >= minPct}
                count={count}
                onChange={(checked) =>
                  update({ discount: checked ? minPct : undefined })
                }
              />
            ))}
          </div>
        </FilterGroup>
      )}

      {/* ── Rating ────────────────────────────────────────────────────── */}
      {options.ratings.length > 0 && (
        <FilterGroup label="Customer Rating">
          <div className="flex flex-col gap-1">
            {options.ratings.map(({ value, count }) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  update({ rating: search.rating === value ? undefined : value })
                }
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors",
                  search.rating === value
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-foreground hover:bg-accent",
                )}
              >
                <span className="flex gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        "size-3",
                        i < value ? "fill-star text-star" : "fill-star-empty text-star-empty",
                      )}
                      strokeWidth={0}
                    />
                  ))}
                </span>
                <span>& above</span>
                <span className="ml-auto text-xs text-muted-foreground">({count})</span>
              </button>
            ))}
          </div>
        </FilterGroup>
      )}

      {/* ── Availability ──────────────────────────────────────────────── */}
      <FilterGroup label="Availability">
        <CheckboxRow
          label="In Stock Only"
          checked={search.inStock === "true"}
          onChange={(checked) =>
            update({ inStock: checked ? "true" : undefined })
          }
        />
      </FilterGroup>

      {/* ── Colour Temperature ────────────────────────────────────────── */}
      {options.colorTemps.length > 0 && (
        <FilterGroup label="Colour Temperature">
          <div className="flex flex-col gap-1">
            {options.colorTemps.map(({ value, label, count }) => (
              <CheckboxRow
                key={value}
                label={label}
                checked={splitParam(search.colorTemp).includes(value)}
                count={count}
                onChange={(checked) => {
                  const current = splitParam(search.colorTemp);
                  const next = checked
                    ? [...current, value]
                    : current.filter((v) => v !== value);
                  update({ colorTemp: next.length ? joinParam(next) : undefined });
                }}
              />
            ))}
          </div>
        </FilterGroup>
      )}

      {/* ── Wattage ───────────────────────────────────────────────────── */}
      {options.wattages.length > 0 && (
        <FilterGroup label="Wattage">
          <div className="flex flex-col gap-1">
            {options.wattages.map(({ value, label, count }) => (
              <CheckboxRow
                key={value}
                label={label}
                checked={splitParam(search.wattage).includes(value)}
                count={count}
                onChange={(checked) => {
                  const current = splitParam(search.wattage);
                  const next = checked
                    ? [...current, value]
                    : current.filter((v) => v !== value);
                  update({ wattage: next.length ? joinParam(next) : undefined });
                }}
              />
            ))}
          </div>
        </FilterGroup>
      )}

      {/* ── Colour ────────────────────────────────────────────────────── */}
      {options.colors.length > 0 && (
        <FilterGroup label="Colour">
          <div className="flex flex-wrap gap-2">
            {options.colors.map(({ value, label, swatch, count }) => {
              const active = splitParam(search.color).includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  title={`${label} (${count})`}
                  onClick={() => {
                    const current = splitParam(search.color);
                    const next = active
                      ? current.filter((v) => v !== value)
                      : [...current, value];
                    update({ color: next.length ? joinParam(next) : undefined });
                  }}
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full border-2 transition-all",
                    active ? "border-primary scale-110" : "border-border hover:border-primary/50",
                  )}
                >
                  {swatch ? (
                    <span
                      className="size-5 rounded-full"
                      style={{ background: swatch }}
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="text-[9px] font-bold">{label.slice(0, 2)}</span>
                  )}
                  <span className="sr-only">{label}</span>
                </button>
              );
            })}
          </div>
        </FilterGroup>
      )}

      {/* ── Smart / Location ──────────────────────────────────────────── */}
      <FilterGroup label="Light Type">
        <div className="flex flex-col gap-1">
          <CheckboxRow
            label="Smart / Wi-Fi"
            checked={search.smart === "true"}
            onChange={(checked) => update({ smart: checked ? "true" : undefined })}
          />
          <CheckboxRow
            label="Outdoor Rated"
            checked={search.location === "outdoor"}
            onChange={(checked) =>
              update({ location: checked ? "outdoor" : undefined })
            }
          />
          <CheckboxRow
            label="Indoor"
            checked={search.location === "indoor"}
            onChange={(checked) =>
              update({ location: checked ? "indoor" : undefined })
            }
          />
        </div>
      </FilterGroup>
    </aside>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

type FilterGroupProps = {
  label: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
};

function FilterGroup({ label, defaultOpen = false, children }: FilterGroupProps) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <div className="border-b border-border last:border-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="text-sm font-semibold text-foreground">{label}</span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>
      {open && <div className="px-4 pb-3">{children}</div>}
    </div>
  );
}

type CheckboxRowProps = {
  label: string;
  checked: boolean;
  count?: number | undefined;
  onChange: (checked: boolean) => void;
};

function CheckboxRow({ label, checked, count, onChange }: CheckboxRowProps) {
  const id = React.useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors",
        "hover:bg-accent",
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-3.5 accent-primary cursor-pointer"
      />
      <span className={cn("flex-1", checked ? "font-semibold text-primary" : "text-foreground")}>
        {label}
      </span>
      {count !== undefined && (
        <span className="text-xs text-muted-foreground">({count})</span>
      )}
    </label>
  );
}

type PriceRangeFilterProps = {
  min: number;
  max: number;
  currentMin?: number | undefined;
  currentMax?: number | undefined;
  onApply: (min: number, max: number) => void;
};

function PriceRangeFilter({ min, max, currentMin, currentMax, onApply }: PriceRangeFilterProps) {
  const [localMin, setLocalMin] = React.useState(String(currentMin ?? min));
  const [localMax, setLocalMax] = React.useState(String(currentMax ?? max));

  // Sync when external values change (e.g. on URL navigation)
  React.useEffect(() => {
    setLocalMin(String(currentMin ?? min));
  }, [currentMin, min]);
  React.useEffect(() => {
    setLocalMax(String(currentMax ?? max));
  }, [currentMax, max]);

  function handleApply() {
    const lo = Math.max(min, Number(localMin) || min);
    const hi = Math.min(max, Number(localMax) || max);
    onApply(lo, hi > lo ? hi : lo);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={min}
          max={max}
          value={localMin}
          onChange={(e) => setLocalMin(e.target.value)}
          aria-label="Minimum price"
          className={cn(
            "w-full rounded-lg border border-input bg-card px-2.5 py-1.5 text-xs text-foreground",
            "focus:outline-none focus:ring-2 focus:ring-ring",
          )}
          placeholder={String(min)}
        />
        <span className="shrink-0 text-xs text-muted-foreground">to</span>
        <input
          type="number"
          min={min}
          max={max}
          value={localMax}
          onChange={(e) => setLocalMax(e.target.value)}
          aria-label="Maximum price"
          className={cn(
            "w-full rounded-lg border border-input bg-card px-2.5 py-1.5 text-xs text-foreground",
            "focus:outline-none focus:ring-2 focus:ring-ring",
          )}
          placeholder={String(max)}
        />
      </div>
      <button
        type="button"
        onClick={handleApply}
        className={cn(
          "w-full rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground",
          "hover:bg-primary-hover transition-colors",
        )}
      >
        Apply
      </button>
    </div>
  );
}
