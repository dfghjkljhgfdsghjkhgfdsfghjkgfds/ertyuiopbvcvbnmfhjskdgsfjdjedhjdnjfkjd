import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { HeaderLogo } from "@/components/header/HeaderLogo";
import { HeaderSearchBar } from "@/components/header/HeaderSearchBar";
import { ProfileMenu } from "@/components/header/ProfileMenu";
import { CartButton } from "@/components/header/CartButton";
import { CategoryNavigation } from "@/components/category/CategoryNavigation";

/**
 * HEADER — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Responsive sticky header + category navigation bar.
 *
 * LAYOUT
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * ┌──────────────────────────────────────────────────────────────────────┐
 * │  DESKTOP (≥ md)                                                      │
 * │  [Logo + Name]  [──── Search bar (scope dropdown + input) ────────] │
 * │                                        [Profile ▾]  [Cart ●]        │
 * ├──────────────────────────────────────────────────────────────────────┤
 * │  [All Categories] [Ceiling Lights] [Pendant Lights] [LED] … ▶      │
 * └──────────────────────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────┐
 * │  MOBILE (< md)  — three rows                                        │
 * │  Row 1: [Logo]  ·  ·  ·  ·  ·  ·  ·  · [Profile]  [Cart icon]    │
 * │  Row 2: [──────────── Search bar ──────────────────────────────]   │
 * │  Row 3: [All] [🔆 Ceiling] [💡 LED] [☀️ Outdoor] … [≡ All]       │
 * └──────────────────────────────────────────────────────────────────────┘
 *
 * The CategoryNavigation component is sticky and owns its own z-layer
 * (z-30) so it sits below the header bar (z-40) but above page content.
 */

// ─── Main Header ─────────────────────────────────────────────────────────────

export function Header() {
  const [mobileSearchOpen, setMobileSearchOpen] = React.useState(false);

  return (
    <>
      {/* ════════════════════ STICKY HEADER BAR ════════════════════ */}
      <header
        className={cn(
          "sticky top-0 z-40",
          "border-b border-border bg-card",
          "shadow-[var(--shadow-xs)]",
        )}
      >
        {/* ── Primary row ──────────────────────────────────────────────────── */}
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 md:px-6 md:gap-6">

          {/* Logo — always visible */}
          <HeaderLogo className="shrink-0" />

          {/* Search bar — desktop: full with category dropdown */}
          <div className="hidden flex-1 md:flex">
            <HeaderSearchBar variant="default" className="w-full" />
          </div>

          {/* Right cluster */}
          <div className="flex shrink-0 items-center gap-1 md:gap-2">

            {/* Mobile: search icon opens overlay */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
              className={cn(
                "grid size-10 place-items-center rounded-lg md:hidden",
                "text-muted-foreground hover:bg-accent hover:text-foreground",
                "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <Search className="size-5" />
            </button>

            {/* Profile menu */}
            <ProfileMenu />

            {/* Cart — pill on desktop, icon on mobile */}
            <div className="hidden md:block">
              <CartButton variant="pill" />
            </div>
            <div className="md:hidden">
              <CartButton variant="icon" />
            </div>
          </div>
        </div>

        {/* ── Mobile search row (always visible on mobile) ─────────────────── */}
        <div className="border-t border-border px-4 pb-3 pt-2 md:hidden">
          <HeaderSearchBar variant="compact" className="w-full" />
        </div>
      </header>

      {/* ════════════════════ CATEGORY NAVIGATION ════════════════════ */}
      {/*
        CategoryNavigation is sticky (top-[73px]) and owns its own z-layer.
        It renders both the desktop scrollable category strip and the
        mobile horizontal tiles + drawer.
      */}
      <CategoryNavigation />

      {/* ════════════════════ MOBILE SEARCH OVERLAY ════════════════════ */}
      {mobileSearchOpen && (
        <MobileSearchOverlay onClose={() => setMobileSearchOpen(false)} />
      )}
    </>
  );
}

// ─── Mobile Search Overlay ────────────────────────────────────────────────────

/**
 * Full-screen search overlay for mobile.
 * Slides in over the page, allows distraction-free search entry.
 * Closes on Escape, backdrop tap, or after navigation.
 */
type MobileSearchOverlayProps = {
  onClose: () => void;
};

function MobileSearchOverlay({ onClose }: MobileSearchOverlayProps) {
  // Close on Escape key
  React.useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    // Prevent body scroll while open
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    /* Backdrop */
    <div
      className={cn(
        "fixed inset-0 z-50 md:hidden",
        "bg-foreground/20 backdrop-blur-sm",
        "animate-in fade-in-0 duration-150",
      )}
      aria-modal="true"
      role="dialog"
      aria-label="Search"
      onClick={(e) => {
        // Close when clicking the backdrop (not the panel)
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Panel */}
      <div
        className={cn(
          "absolute inset-x-0 top-0",
          "bg-card border-b border-border",
          "px-4 pb-4 pt-3",
          "shadow-[var(--shadow-lg)]",
          "animate-in slide-in-from-top-2 duration-150",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top row: back button + title */}
        <div className="mb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg",
              "text-muted-foreground hover:bg-accent hover:text-foreground",
              "transition-colors",
            )}
          >
            <X className="size-5" />
          </button>
          <span className="text-base font-semibold text-foreground">Search</span>
        </div>

        {/* Search bar — full with category dropdown */}
        <HeaderSearchBar
          variant="default"
          autoFocus
          onSearch={onClose}
          className="w-full"
        />

        {/* Quick search hints */}
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Popular searches
          </p>
          <div className="flex flex-wrap gap-2">
            {["LED Bulbs", "Solar Panels", "Extension Board", "Ceiling Fan", "MCB"].map(
              (hint) => (
                <HintChip key={hint} label={hint} onClose={onClose} />
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Hint chip ────────────────────────────────────────────────────────────────

function HintChip({ label, onClose }: { label: string; onClose: () => void }) {
  const navigate = useNavigate();

  function handleClick() {
    navigate({ to: "/shop", search: { q: label } });
    onClose();
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "rounded-full border border-border bg-secondary px-3 py-1",
        "text-xs font-medium text-foreground",
        "hover:bg-accent hover:border-border/70 transition-colors",
      )}
    >
      {label}
    </button>
  );
}

// ─── end of file ─────────────────────────────────────────────────────────────
