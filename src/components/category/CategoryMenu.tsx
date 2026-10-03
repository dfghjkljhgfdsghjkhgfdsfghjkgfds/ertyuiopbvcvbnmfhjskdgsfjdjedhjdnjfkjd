import * as React from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Category } from "@/config/categories";

/**
 * CATEGORY MENU — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * A single top-level category item in the horizontal nav bar.
 *
 * DESKTOP BEHAVIOUR
 *   - Label + optional chevron, active underline.
 *   - On hover: a dropdown panel slides down listing all subcategories.
 *   - Clicking the label navigates to /shop?cat=<slug>.
 *   - Clicking a subcategory navigates to /shop?cat=<slug>&sub=<subSlug>.
 *   - Dropdown closes when mouse leaves the entire item (label + panel).
 *   - Dropdown closes on Escape.
 *
 * MOBILE BEHAVIOUR
 *   - Rendered differently by CategoryNavigation — this component is
 *     desktop-only. CategoryNavigation handles the mobile strip.
 *
 * ACCESSIBILITY
 *   - Button has aria-haspopup + aria-expanded when it has subcategories.
 *   - Dropdown panel has role="menu".
 *   - Sub-items have role="menuitem".
 *   - Focus-visible ring on all interactive elements.
 */

type CategoryMenuProps = {
  category: Category;
  /** Close handler injected by the parent nav (for keyboard / focus events) */
  onClose?: () => void;
};

export function CategoryMenu({ category, onClose }: CategoryMenuProps) {
  const [open, setOpen] = React.useState(false);
  const itemRef = React.useRef<HTMLDivElement>(null);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const searchString = useRouterState({ select: (s) => s.location.searchStr });

  const hasSubcategories = category.subcategories.length > 0;

  // Active when the URL has ?cat=<slug>
  const isActive = pathname.startsWith("/shop") && searchString.includes(`cat=${category.slug}`);

  // ── Hover delay ──────────────────────────────────────────────────────────
  // Small delay prevents accidental opens when moving the mouse across the bar

  function handleMouseEnter() {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (hasSubcategories) setOpen(true);
  }

  function handleMouseLeave() {
    timerRef.current = setTimeout(() => setOpen(false), 120);
  }

  // ── Keyboard ─────────────────────────────────────────────────────────────

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      setOpen(false);
      onClose?.();
    }
    if ((e.key === "Enter" || e.key === " ") && hasSubcategories) {
      e.preventDefault();
      setOpen((o) => !o);
    }
    if (e.key === "ArrowDown" && hasSubcategories) {
      e.preventDefault();
      setOpen(true);
      // Move focus into the first menu item
      const firstItem = itemRef.current?.querySelector<HTMLElement>("[role='menuitem']");
      firstItem?.focus();
    }
  }

  function handleMenuKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      // Return focus to trigger
      itemRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    }
    // Arrow key navigation within the menu
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const items = Array.from(
        itemRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? [],
      );
      const idx = items.indexOf(e.target as HTMLElement);
      const next = e.key === "ArrowDown" ? idx + 1 : idx - 1;
      items.at(next % items.length)?.focus();
    }
  }

  // Cleanup timer on unmount
  React.useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return (
    <div
      ref={itemRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* ── Trigger ──────────────────────────────────────────────────────── */}
      <Link
        to="/shop"
        search={{ cat: category.slug }}
        onKeyDown={handleKeyDown}
        aria-haspopup={hasSubcategories ? "menu" : undefined}
        aria-expanded={hasSubcategories ? open : undefined}
        onClick={() => {
          setOpen(false);
          onClose?.();
        }}
        className={cn(
          // Layout
          "flex items-center gap-1 whitespace-nowrap",
          "px-3 py-2.5 rounded-lg",
          // Typography
          "text-sm font-semibold",
          // Transitions
          "transition-all duration-150",
          // Active / inactive states
          isActive
            ? "text-primary bg-primary/8"
            : category.highlight
              ? "text-off font-bold hover:bg-off/8"
              : "text-foreground hover:bg-accent hover:text-foreground",
          // Focus ring
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        <span>{category.label}</span>
        {hasSubcategories && (
          <ChevronDown
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground",
              "transition-transform duration-150",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        )}
      </Link>

      {/* ── Dropdown panel ───────────────────────────────────────────────── */}
      {hasSubcategories && open && (
        <div
          role="menu"
          aria-label={`${category.label} subcategories`}
          onKeyDown={handleMenuKeyDown}
          className={cn(
            // Position
            "absolute left-0 top-full z-50 mt-1",
            // Size
            "min-w-[200px]",
            // Surface
            "rounded-xl border border-border bg-card",
            "shadow-[var(--shadow-lg)]",
            // Spacing
            "py-1.5 overflow-hidden",
            // Animation
            "animate-in fade-in-0 zoom-in-95 duration-100 origin-top-left",
          )}
        >
          {/* Category header link — "View all in <Category>" */}
          <Link
            to="/shop"
            search={{ cat: category.slug }}
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onClose?.();
            }}
            className={cn(
              "flex items-center px-4 py-2.5",
              "text-xs font-semibold uppercase tracking-wide text-primary",
              "hover:bg-accent transition-colors",
              "focus-visible:outline-none focus-visible:bg-accent",
            )}
          >
            All {category.label} →
          </Link>

          <div className="my-1 h-px bg-border" />

          {/* Subcategory items */}
          {category.subcategories.map((sub) => (
            <Link
              key={sub.slug}
              to="/shop"
              search={{ cat: category.slug, sub: sub.slug }}
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onClose?.();
              }}
              className={cn(
                "flex items-center gap-3 px-4 py-2.5",
                "text-sm text-foreground font-medium",
                "hover:bg-accent hover:text-foreground transition-colors",
                "focus-visible:outline-none focus-visible:bg-accent",
              )}
            >
              {/* Small dot */}
              <span className="size-1 shrink-0 rounded-full bg-border" aria-hidden="true" />
              {sub.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
