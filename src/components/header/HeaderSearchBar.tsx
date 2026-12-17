import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCatalog, useStoreConfig } from "@/providers/StoreProvider";
import { useAuth } from "@/providers/AuthProvider";
import { useQuery } from "@tanstack/react-query";
import { getSearchSuggestions, type SearchSuggestion } from "@/lib/search-suggestions";
import { imgUrl } from "@/lib/image-url";
import { formatPrice } from "@/config/store";

/**
 * HEADER SEARCH BAR — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Prominent marketplace-style search bar supporting:
 *   • Free-text product search
 *   • Category-scoped search via dropdown
 *   • Brand / SKU search (passed as query param — backend handles matching)
 *   • Auto-suggestions with real-time search
 *   • Keyboard: Enter to search, Escape to clear, Tab-accessible dropdown
 *
 * On submit → navigates to /shop?q={query}&cat={categorySlug}
 *
 * Layout variants:
 *   default  — full bar with category dropdown (desktop header)
 *   compact  — no category dropdown (tablet / narrow spaces)
 */

const ALL_CATEGORIES_SLUG = "__all__";

type SearchBarVariant = "default" | "compact";

type HeaderSearchBarProps = {
  variant?: SearchBarVariant;
  className?: string;
  /** Called after successful navigation (e.g. to close a mobile overlay) */
  onSearch?: (query: string, categorySlug: string) => void;
  autoFocus?: boolean;
};

export function HeaderSearchBar({
  variant = "default",
  className,
  onSearch,
  autoFocus = false,
}: HeaderSearchBarProps) {
  const { user } = useAuth();
  const { name } = useStoreConfig();
  const { categories } = useCatalog();
  const navigate = useNavigate();

  const [query, setQuery] = React.useState("");
  const [categorySlug, setCategorySlug] = React.useState(ALL_CATEGORIES_SLUG);
  const [catOpen, setCatOpen] = React.useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = React.useState(false);

  const inputRef = React.useRef<HTMLInputElement>(null);
  const catMenuRef = React.useRef<HTMLDivElement>(null);
  const suggestionsRef = React.useRef<HTMLDivElement>(null);

  // Fetch search suggestions when user types
  const { data: suggestions } = useQuery({
    queryKey: ["search-suggestions", query.trim()],
    queryFn: () => getSearchSuggestions({ data: { query: query.trim() } }),
    enabled: query.trim().length >= 2,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });

  // Close dropdowns when clicking outside
  React.useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (!catMenuRef.current?.contains(e.target as Node)) {
        setCatOpen(false);
      }
      if (
        !suggestionsRef.current?.contains(e.target as Node) &&
        !inputRef.current?.contains(e.target as Node)
      ) {
        setSuggestionsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Show suggestions when query changes and we have suggestions
  React.useEffect(() => {
    if (query.trim().length >= 2 && suggestions && suggestions.length > 0) {
      setSuggestionsOpen(true);
    } else {
      setSuggestionsOpen(false);
    }
  }, [query, suggestions]);

  // Active category label
  const activeCatLabel =
    categorySlug === ALL_CATEGORIES_SLUG
      ? "All"
      : (categories.find((c) => c.slug === categorySlug)?.label ?? "All");

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    const cat = categorySlug === ALL_CATEGORIES_SLUG ? undefined : categorySlug;

    // Navigate to /shop with typed search params matching the route schema
    navigate({
      to: "/shop",
      search: {
        ...(q ? { q } : {}),
        ...(cat ? { cat } : {}),
      },
    });
    onSearch?.(q, categorySlug);
    setCatOpen(false);
    setSuggestionsOpen(false);
  }

  const storeCfg = useStoreConfig();

  /** Products / brands / categories open their page; plain terms run a search. */
  function openSuggestion(s: SearchSuggestion) {
    if (s.type === "term") return handleSuggestionClick(s.label);
    setSuggestionsOpen(false);
    const u = new URL(s.href, "http://local");
    navigate({ to: u.pathname as "/", search: Object.fromEntries(u.searchParams) as never });
  }

  function handleSuggestionClick(suggestion: string) {
    setQuery(suggestion);
    setSuggestionsOpen(false);
    // Auto-submit when suggestion is selected
    const cat = categorySlug === ALL_CATEGORIES_SLUG ? undefined : categorySlug;
    navigate({
      to: "/shop",
      search: {
        q: suggestion,
        ...(cat ? { cat } : {}),
      },
    });
    onSearch?.(suggestion, categorySlug);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") handleSubmit();
    if (e.key === "Escape") {
      setQuery("");
      setSuggestionsOpen(false);
      inputRef.current?.blur();
    }
    // Handle up/down arrows to navigate suggestions
    if (e.key === "ArrowDown" && suggestionsOpen && suggestions?.length) {
      e.preventDefault();
      // Focus first suggestion
      const firstSuggestion = suggestionsRef.current?.querySelector("button");
      firstSuggestion?.focus();
    }
  }

  function handleCatKey(e: React.KeyboardEvent, slug: string) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setCategorySlug(slug);
      setCatOpen(false);
      inputRef.current?.focus();
    }
  }

  const showCatDropdown = variant === "default";

  return (
    <div className="relative w-full">
      <form
        role="search"
        onSubmit={handleSubmit}
        className={cn("flex w-full items-stretch", className)}
        aria-label="Search products"
      >
        {/* ── Category scope dropdown (desktop only) ─────────────────────────── */}
        {showCatDropdown && (
          <div ref={catMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setCatOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={catOpen}
              aria-label={`Search category: ${activeCatLabel}`}
              className={cn(
                "flex h-full items-center gap-1.5 rounded-l-xl border border-r-0 border-border",
                "bg-secondary px-3 text-sm font-semibold text-foreground",
                "hover:bg-accent transition-colors duration-150 whitespace-nowrap",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:z-10",
                "min-w-[88px] max-w-[120px]",
              )}
            >
              <span className="truncate">{activeCatLabel}</span>
              <ChevronDown
                className={cn(
                  "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                  catOpen && "rotate-180",
                )}
              />
            </button>

            {/* Dropdown list */}
            {catOpen && (
              <div
                role="listbox"
                aria-label="Select category"
                className={cn(
                  "absolute left-0 top-full z-50 mt-1",
                  "w-52 rounded-xl border border-border bg-card",
                  "shadow-[var(--shadow-lg)] overflow-hidden",
                  "py-1",
                )}
              >
                {/* All option */}
                <button
                  role="option"
                  type="button"
                  aria-selected={categorySlug === ALL_CATEGORIES_SLUG}
                  onClick={() => {
                    setCategorySlug(ALL_CATEGORIES_SLUG);
                    setCatOpen(false);
                    inputRef.current?.focus();
                  }}
                  onKeyDown={(e) => handleCatKey(e, ALL_CATEGORIES_SLUG)}
                  className={cn(
                    "flex w-full items-center px-4 py-2.5 text-sm font-medium",
                    "hover:bg-accent transition-colors text-left",
                    categorySlug === ALL_CATEGORIES_SLUG
                      ? "text-primary font-semibold bg-primary/5"
                      : "text-foreground",
                  )}
                >
                  All Categories
                </button>

                <div className="my-1 h-px bg-border" />

                {/* Category list */}
                <div className="max-h-72 overflow-y-auto">
                  {categories.map((cat) => (
                    <button
                      key={cat.slug}
                      role="option"
                      type="button"
                      aria-selected={categorySlug === cat.slug}
                      onClick={() => {
                        setCategorySlug(cat.slug);
                        setCatOpen(false);
                        inputRef.current?.focus();
                      }}
                      onKeyDown={(e) => handleCatKey(e, cat.slug)}
                      className={cn(
                        "flex w-full items-center px-4 py-2.5 text-sm",
                        "hover:bg-accent transition-colors text-left",
                        categorySlug === cat.slug
                          ? "text-primary font-semibold bg-primary/5"
                          : "text-foreground font-medium",
                      )}
                    >
                      {cat.highlight && (
                        <span className="mr-2 size-1.5 rounded-full bg-off shrink-0" />
                      )}
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Text input ─────────────────────────────────────────────────────── */}
        <div className="relative flex min-w-0 flex-1">
          <input
            ref={inputRef}
            type="search"
            autoFocus={autoFocus}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              if (query.trim().length >= 2 && suggestions?.length) {
                setSuggestionsOpen(true);
              }
            }}
            placeholder={`Search products, brands, SKU…`}
            aria-label={`Search in ${name}`}
            autoComplete="off"
            spellCheck={false}
            className={cn(
              "h-11 w-full border border-border bg-card",
              "pl-4 pr-12 text-sm text-foreground",
              "[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:hidden",
              "placeholder:text-muted-foreground",
              "transition-all duration-150",
              "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-inset focus:border-primary/50",
              // Shape: join with category btn on left, search btn on right
              showCatDropdown ? "rounded-none border-l-0" : "rounded-l-xl border-r-0",
            )}
          />

          {/* Clear button — appears when there is text */}
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSuggestionsOpen(false);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              tabIndex={-1}
              className={cn(
                "absolute right-3 top-1/2 -translate-y-1/2",
                "grid size-5 place-items-center rounded-full",
                "bg-muted text-muted-foreground",
                "hover:bg-accent hover:text-foreground transition-colors",
              )}
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        {/* ── Search submit button ───────────────────────────────────────────── */}
        <button
          type="submit"
          aria-label="Search"
          className={cn(
            "flex shrink-0 items-center justify-center",
            "h-11 w-12 rounded-r-xl border border-border border-l-0",
            "bg-primary text-primary-foreground",
            "hover:bg-primary-hover active:scale-95",
            "transition-all duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:z-10",
          )}
        >
          <Search className="size-4.5" strokeWidth={2.5} />
        </button>
      </form>

      {/* ── Search Suggestions Dropdown ──────────────────────────────────────── */}
      {suggestionsOpen && suggestions && suggestions.length > 0 && (
        <div
          ref={suggestionsRef}
          className={cn(
            "absolute left-0 right-0 top-full z-50 mt-1",
            showCatDropdown ? "ml-[88px]" : "", // Offset for category dropdown width
            "rounded-xl border border-border bg-card",
            "shadow-[var(--shadow-lg)] overflow-hidden",
            "py-2 max-h-80 overflow-y-auto",
          )}
        >
          {suggestions.map((s, index) => (
            <button
              key={`${s.type}-${s.label}-${index}`}
              type="button"
              onClick={() => openSuggestion(s)}
              className={cn(
                "flex w-full items-center gap-3 px-3 py-2 text-left text-sm",
                "transition-colors hover:bg-accent focus:bg-accent focus:outline-none",
              )}
            >
              {/* Thumbnail: product photo / brand logo / category image, else an icon */}
              <span
                className={cn(
                  "grid size-11 shrink-0 place-items-center overflow-hidden border border-border bg-[#F1F2F4]",
                  s.type === "brand" || s.type === "category" ? "rounded-full" : "rounded-lg",
                )}
              >
                {s.type !== "term" && s.image ? (
                  <img
                    src={imgUrl(s.image, 96)}
                    alt=""
                    loading="lazy"
                    className="size-full object-contain p-0.5 mix-blend-multiply"
                  />
                ) : (
                  <Search className="size-4 text-muted-foreground" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-foreground">{s.label}</span>
                {s.type === "product" && (!user || s.priceHidden) ? (
                  <span className="block text-xs font-medium text-primary">Register to see price</span>
                ) : s.type === "product" ? (
                  <span className="flex items-center gap-1.5 text-xs">
                    <span className="font-bold text-primary">{formatPrice(s.price, storeCfg)}</span>
                    {s.compareAtPrice != null && s.compareAtPrice > s.price && (
                      <span className="text-muted-foreground line-through">
                        {formatPrice(s.compareAtPrice, storeCfg)}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="block text-xs text-muted-foreground">
                    {s.type === "brand" ? "Brand" : s.type === "category" ? "Category" : "Search"}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
