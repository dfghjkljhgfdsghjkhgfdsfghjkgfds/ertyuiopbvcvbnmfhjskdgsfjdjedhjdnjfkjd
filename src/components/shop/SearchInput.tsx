import * as React from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStoreConfig } from "@/providers/StoreProvider";

/**
 * SEARCH INPUT — LightMart Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Prominent search bar with icon, clear button, and optional filter trigger.
 * Styled for marketplace-style search — wide, rounded, elevated.
 *
 * @example
 *   <SearchInput placeholder="Search products…" onSearch={(q) => navigate(`/shop?q=${q}`)} />
 */

export type SearchInputProps = {
  /** Controlled value */
  value?: string;
  /** Uncontrolled default value */
  defaultValue?: string;
  /** Callback when the user submits (Enter or search button) */
  onSearch?: (query: string) => void;
  /** Callback on every keystroke (for live filtering) */
  onChange?: (value: string) => void;
  /** Placeholder — defaults to "Search in {storeName}" */
  placeholder?: string;
  /** Render a filter button on the right */
  showFilterButton?: boolean;
  /** Callback when the filter button is clicked */
  onFilterClick?: () => void;
  /** Filter icon badge — shown when filters are active */
  filtersActive?: boolean;
  className?: string;
  autoFocus?: boolean;
};

export function SearchInput({
  value,
  defaultValue,
  onSearch,
  onChange,
  placeholder,
  showFilterButton = false,
  onFilterClick,
  filtersActive = false,
  className,
  autoFocus,
}: SearchInputProps) {
  const { name } = useStoreConfig();
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? "");

  // Support both controlled and uncontrolled
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value;
    if (!isControlled) setInternalValue(v);
    onChange?.(v);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      onSearch?.(currentValue);
    }
  }

  function handleClear() {
    if (!isControlled) setInternalValue("");
    onChange?.("");
    onSearch?.("");
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {/* Search field */}
      <div className="relative flex min-w-0 flex-1 items-center">
        <Search className="absolute left-3 size-4 shrink-0 text-muted-foreground pointer-events-none" />
        <input
          type="search"
          autoFocus={autoFocus}
          value={currentValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? `Search in ${name}`}
          className={cn(
            "h-11 w-full rounded-xl border border-border bg-card",
            "pl-10 pr-10 text-sm text-foreground",
            "placeholder:text-muted-foreground",
            "shadow-[var(--shadow-xs)]",
            "transition-all duration-150",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0 focus:border-primary/40",
          )}
        />
        {currentValue.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-3 grid size-5 place-items-center rounded-full bg-muted text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <X className="size-3" />
          </button>
        )}
      </div>

      {/* Optional filter button */}
      {showFilterButton && (
        <button
          type="button"
          onClick={onFilterClick}
          aria-label="Open filters"
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-xl border transition-colors",
            filtersActive
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card text-muted-foreground border-border hover:bg-accent hover:text-foreground",
          )}
        >
          {/* Slider / filter icon */}
          <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden="true">
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M3 5a1 1 0 000 2h14a1 1 0 100-2H3zm3 5a1 1 0 000 2h8a1 1 0 100-2H6zm2 5a1 1 0 000 2h4a1 1 0 100-2H8z"
            />
          </svg>
          {filtersActive && (
            <span className="sr-only">Filters active</span>
          )}
        </button>
      )}
    </div>
  );
}
