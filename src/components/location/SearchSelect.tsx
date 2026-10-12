/**
 * SEARCH SELECT — LightMart
 * Accessible, searchable dropdown (WAI-ARIA combobox + listbox) used by the
 * address fields. Type to filter (English, Nepali and alias spellings), arrow
 * keys to move, Enter to choose, Esc to close; × clears the choice.
 * Options are filtered locally; `onQueryChange` lets a parent load them from
 * the server instead (tole / village search).
 */

import * as React from "react";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { looseKey, normalizeName, prepareNames, scorePrepared } from "@/lib/location-search";

export type SearchOption = {
  value: string;
  label: string;
  /** Second line, e.g. Nepali name or parent location */
  hint?: string | null | undefined;
  /** Small badge, e.g. "Rural Municipality" */
  badge?: string | null | undefined;
  /** Extra spellings to match on */
  keywords?: (string | null | undefined)[];
};

type Props = {
  id: string;
  value: string | null;
  /** Label shown when the selected value is not among `options` (e.g. server-loaded) */
  selectedLabel?: string | null | undefined;
  options: SearchOption[];
  onChange: (value: string | null, option: SearchOption | null) => void;
  placeholder: string;
  disabled?: boolean | undefined;
  loading?: boolean | undefined;
  error?: boolean | undefined;
  /** Shown when nothing matches */
  emptyText?: string | undefined;
  /** Server-side search: parent filters `options` itself */
  onQueryChange?: ((q: string) => void) | undefined;
  /** Extra row at the end of the list (e.g. "Use what I typed") */
  footer?: ((q: string, close: () => void) => React.ReactNode) | undefined;
  /** Max options rendered (keep long lists fast) */
  max?: number | undefined;
  className?: string | undefined;
  "aria-describedby"?: string | undefined;
  "aria-required"?: boolean | undefined;
};

export function SearchSelect({
  id,
  value,
  selectedLabel,
  options,
  onChange,
  placeholder,
  disabled,
  loading,
  error,
  emptyText = "No matches",
  onQueryChange,
  footer,
  max = 80,
  className,
  ...aria
}: Props) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const listId = `${id}-list`;

  const selected = options.find((o) => o.value === value) ?? null;
  const shownLabel = selected?.label ?? (value ? (selectedLabel ?? "") : "");

  const prepared = React.useMemo(
    () =>
      options.map((o) => ({ o, names: prepareNames([o.label, o.hint, ...(o.keywords ?? [])]) })),
    [options],
  );
  const filtered = React.useMemo(() => {
    if (onQueryChange) return options.slice(0, max);
    const q = normalizeName(query);
    if (!q) return options.slice(0, max);
    const ql = looseKey(query);
    return prepared
      .map((p) => ({ o: p.o, s: scorePrepared(q, ql, p.names) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, max)
      .map((x) => x.o);
  }, [prepared, options, query, onQueryChange, max]);

  React.useEffect(() => setActive(0), [query, open]);
  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  });
  React.useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function openList() {
    if (disabled) return;
    setOpen(true);
    setQuery("");
    onQueryChange?.("");
  }
  function close() {
    setOpen(false);
    setQuery("");
  }
  function choose(o: SearchOption) {
    onChange(o.value, o);
    close();
    inputRef.current?.blur();
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && filtered[active] ? `${id}-opt-${active}` : undefined}
          aria-invalid={error || undefined}
          aria-describedby={aria["aria-describedby"]}
          aria-required={aria["aria-required"]}
          autoComplete="off"
          disabled={disabled}
          value={open ? query : shownLabel}
          placeholder={open && shownLabel ? shownLabel : placeholder}
          onFocus={openList}
          onClick={() => !open && openList()}
          onChange={(e) => {
            setQuery(e.target.value);
            onQueryChange?.(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (!open) openList();
              else setActive((a) => Math.min(a + 1, Math.max(filtered.length - 1, 0)));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              if (open && filtered[active]) {
                e.preventDefault();
                choose(filtered[active]);
              }
            } else if (e.key === "Escape") {
              if (open) {
                e.preventDefault();
                close();
              }
            } else if (e.key === "Tab") {
              close();
            }
          }}
          className={cn(
            "h-10 w-full rounded-lg border bg-card pl-3 pr-16 text-sm text-foreground placeholder:text-muted-foreground",
            "focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
            error ? "border-destructive" : "border-input",
          )}
        />
        <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center gap-1">
          {loading && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />}
          {value && !disabled && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Clear selection"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(null, null);
                close();
              }}
              className="pointer-events-auto rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
          <ChevronDown
            className={cn(
              "size-4 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </div>
      </div>
      {open && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-border bg-popover shadow-lg">
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            className="max-h-64 overflow-y-auto overscroll-contain py-1 text-sm"
          >
            {filtered.length === 0 && (
              <li className="px-3 py-2.5 text-muted-foreground" role="presentation">
                {loading ? "Searching…" : emptyText}
              </li>
            )}
            {filtered.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-opt-${i}`}
                data-index={i}
                role="option"
                aria-selected={o.value === value}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(o)}
                className={cn(
                  "flex cursor-pointer items-start gap-2 px-3 py-2",
                  i === active ? "bg-accent text-accent-foreground" : "",
                )}
              >
                <Check
                  className={cn(
                    "mt-0.5 size-3.5 shrink-0",
                    o.value === value ? "opacity-100" : "opacity-0",
                  )}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{o.label}</span>
                  {o.hint && (
                    <span className="block truncate text-xs text-muted-foreground">{o.hint}</span>
                  )}
                </span>
                {o.badge && (
                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {o.badge}
                  </span>
                )}
              </li>
            ))}
            {!onQueryChange && options.length > max && filtered.length === max && (
              <li role="presentation" className="px-3 py-1.5 text-xs text-muted-foreground">
                Keep typing to narrow the list…
              </li>
            )}
          </ul>
          {footer?.(query, close)}
        </div>
      )}
    </div>
  );
}
