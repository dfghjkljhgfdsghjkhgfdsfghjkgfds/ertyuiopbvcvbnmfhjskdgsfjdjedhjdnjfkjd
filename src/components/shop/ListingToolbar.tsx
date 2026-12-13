import { useNavigate } from "@tanstack/react-router";
import { LayoutGrid, List, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/config/store";
import { useCatalog } from "@/providers/StoreProvider";
import type { PaginatedResult } from "@/lib/listing";
import {
  PRICE_SORTS,
  SORT_LABELS,
  SORT_MENU,
  splitParam,
  joinParam,
  type ListingSearch,
  type SortKey,
} from "@/lib/listingSchema";

/**
 * LISTING TOOLBAR — sits above the product grid.
 *   left:  result count + removable chips for every active filter
 *   right: sort (desktop; phones use MobileFilterBar) + grid / list toggle
 */

type ToolbarProps = {
  search: ListingSearch;
  result: PaginatedResult;
  className?: string;
};

export function ListingToolbar({ search, result, className }: ToolbarProps) {
  const navigate = useNavigate();
  const { getCategory, getBrand } = useCatalog();
  const view = search.view ?? "grid";
  const pricesHidden = result.items.some((p) => p.priceHidden);
  const sortMenu = SORT_MENU.filter((k) => !pricesHidden || !PRICE_SORTS.includes(k));

  const go = (patch: Partial<ListingSearch>, resetPage = true) =>
    navigate({
      to: "/shop",
      search: { ...search, ...patch, ...(resetPage ? { page: undefined } : {}) },
      resetScroll: false,
    });

  // ── Active filter chips ────────────────────────────────────────────────────
  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (search.q) chips.push({ key: "q", label: `“${search.q}”`, clear: () => go({ q: undefined }) });
  if (search.sub && search.cat) {
    const sub = getCategory(search.cat)?.subcategories.find((s) => s.slug === search.sub);
    if (sub) chips.push({ key: "sub", label: sub.label, clear: () => go({ sub: undefined }) });
  }
  for (const id of splitParam(search.brand)) {
    chips.push({
      key: `brand-${id}`,
      label: getBrand(id)?.name ?? id,
      clear: () => {
        const rest = splitParam(search.brand).filter((b) => b !== id);
        go({ brand: rest.length ? joinParam(rest) : undefined });
      },
    });
  }
  if (search.minPrice !== undefined || search.maxPrice !== undefined) {
    const lo = search.minPrice !== undefined ? formatPrice(search.minPrice) : "";
    const hi = search.maxPrice !== undefined ? formatPrice(search.maxPrice) : "";
    chips.push({
      key: "price",
      label: lo && hi ? `${lo} – ${hi}` : lo ? `From ${lo}` : `Up to ${hi}`,
      clear: () => go({ minPrice: undefined, maxPrice: undefined }),
    });
  }
  if (search.discount)
    chips.push({ key: "discount", label: `${search.discount}%+ off`, clear: () => go({ discount: undefined }) });
  if (search.inStock === "true")
    chips.push({ key: "stock", label: "In stock", clear: () => go({ inStock: undefined }) });

  const clearAll = () =>
    navigate({ to: "/shop", search: { cat: search.cat, view: search.view }, resetScroll: false });

  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{result.totalCount.toLocaleString()}</span>{" "}
        {result.totalCount === 1 ? "product" : "products"}
        {result.totalPages > 1 && (
          <span className="hidden sm:inline">
            {" "}
            · page {result.currentPage} of {result.totalPages}
          </span>
        )}
      </p>

      {chips.length > 0 && (
        <ul className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                onClick={c.clear}
                aria-label={`Remove filter ${c.label}`}
                className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 py-1 pl-2.5 pr-1.5 text-xs font-medium text-primary hover:bg-primary/10"
              >
                {c.label}
                <X className="size-3" />
              </button>
            </li>
          ))}
          {chips.length > 1 && (
            <li>
              <button type="button" onClick={clearAll} className="px-1 text-xs font-semibold text-muted-foreground hover:text-foreground hover:underline">
                Clear all
              </button>
            </li>
          )}
        </ul>
      )}

      <div className="ml-auto flex items-center gap-2">
        <label className="hidden items-center gap-2 text-sm text-muted-foreground md:flex">
          Sort by
          <select
            value={sortMenu.includes(search.sort ?? "relevance") ? (search.sort ?? "relevance") : "relevance"}
            onChange={(e) => go({ sort: e.target.value === "relevance" ? undefined : (e.target.value as SortKey) })}
            className="h-9 rounded-md border border-border bg-card px-2.5 pr-8 text-sm font-medium text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          >
            {sortMenu.map((k) => (
              <option key={k} value={k}>
                {SORT_LABELS[k]}
              </option>
            ))}
          </select>
        </label>

        <div role="group" aria-label="View" className="flex h-9 overflow-hidden rounded-md border border-border bg-card">
          {(
            [
              { v: "grid", Icon: LayoutGrid, label: "Grid view" },
              { v: "list", Icon: List, label: "List view" },
            ] as const
          ).map(({ v, Icon, label }) => (
            <button
              key={v}
              type="button"
              onClick={() => go({ view: v === "grid" ? undefined : v }, false)}
              aria-label={label}
              aria-pressed={view === v}
              title={label}
              className={cn(
                "grid w-9 place-items-center transition-colors",
                view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Aisle shortcuts for a department page: All · Canned goods · Flour & sugar … */
export function AislePills({ search, className }: { search: ListingSearch; className?: string }) {
  const navigate = useNavigate();
  const { getCategory } = useCatalog();
  const cat = search.cat ? getCategory(search.cat) : undefined;
  if (!cat || cat.subcategories.length === 0) return null;

  const pill = (active: boolean) =>
    cn(
      "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition-colors",
      active
        ? "border-primary bg-primary font-semibold text-primary-foreground"
        : "border-border bg-card text-foreground hover:border-primary hover:text-primary",
    );
  const go = (sub: string | undefined) =>
    navigate({ to: "/shop", search: { ...search, sub, page: undefined }, resetScroll: false });

  return (
    <nav aria-label={`${cat.label} aisles`} className={cn("-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden", className)}>
      <ul className="flex gap-2 md:flex-wrap">
        <li>
          <button type="button" onClick={() => go(undefined)} className={pill(!search.sub)} aria-current={!search.sub}>
            All {cat.label}
          </button>
        </li>
        {cat.subcategories.map((s) => (
          <li key={s.slug}>
            <button
              type="button"
              onClick={() => go(s.slug)}
              className={pill(search.sub === s.slug)}
              aria-current={search.sub === s.slug}
            >
              {s.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
