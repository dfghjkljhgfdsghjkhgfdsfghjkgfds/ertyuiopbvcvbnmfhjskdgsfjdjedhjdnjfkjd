import * as React from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, Search, X, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { HeaderLogo } from "@/components/header/HeaderLogo";
import { HeaderSearchBar } from "@/components/header/HeaderSearchBar";
import { ProfileMenu } from "@/components/header/ProfileMenu";
import { CartButton } from "@/components/header/CartButton";
import { LocationSelector } from "@/components/header/LocationSelector";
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
 * On the homepage the CategoryNavigation row sits inside this sticky header
 * (z-30) so it sits below the header bar (z-40) but above page content.
 */

// ─── Main Header ─────────────────────────────────────────────────────────────

export function Header() {
  const isHome = useRouterState({ select: (st) => st.location.pathname === "/" });
  const [mobileSearchOpen, setMobileSearchOpen] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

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
        <div className="mx-auto flex max-w-7xl items-center gap-3 md:gap-4 px-3 md:px-6 py-2.5 md:py-3">
          {/* Logo — always visible */}
          <HeaderLogo className="shrink-0" />

          {/* Location Selector — always visible */}
          <LocationSelector className="shrink-0" />

          {/* Search bar — desktop: full with category dropdown */}
          <div className="hidden flex-1 md:flex">
            <HeaderSearchBar variant="default" className="w-full" />
          </div>

          {/* Spacer for mobile to push icons to right */}
          <div className="flex-1 md:hidden" />

          {/* Right cluster */}
          <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
            {/* Mobile: search icon opens overlay (only on very wide phones — the
                search row below the header already covers small screens) */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
              className={cn(
                "hidden size-10 place-items-center rounded-lg sm:grid md:hidden",
                "text-muted-foreground hover:bg-accent hover:text-foreground active:scale-95",
                "transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <Search className="size-5" />
            </button>

            {/* Notification Bell - Simple Icon */}
            <Link
              to="/notifications"
              aria-label="Notifications"
              className={cn(
                "relative grid size-10 place-items-center rounded-lg",
                "text-muted-foreground hover:bg-accent hover:text-foreground active:scale-95",
                "transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <Bell className="size-5" />
              {/* Red dot for new notifications */}
              <div className="absolute -right-1 -top-1 size-3 rounded-full bg-red-500 border-2 border-card" />
            </Link>

            {/* Profile menu */}
            <ProfileMenu />

            {/* Admin Panel - Quick Access */}
            <Link
              to="/admin/dashboard"
              aria-label="Admin panel"
              className={cn(
                "hidden lg:grid size-10 place-items-center rounded-lg",
                "text-muted-foreground hover:bg-primary/10 hover:text-primary active:scale-95",
                "transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
              title="Go to Admin Panel"
            >
              <svg
                className="size-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"
                />
              </svg>
            </Link>

            {/* Cart — pill on desktop, icon on mobile */}
            <div className="hidden md:block">
              <CartButton variant="pill" />
            </div>
            <div className="md:hidden">
              <CartButton variant="icon" />
            </div>

            {/* Mobile menu button (hamburger) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className={cn(
                "grid size-10 place-items-center rounded-lg md:hidden",
                "text-muted-foreground hover:bg-accent hover:text-foreground active:scale-95",
                "transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <Menu className="size-5.5" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* ── Mobile search row (always visible on mobile) ─────────────────── */}
        <div className="border-t border-border px-3 pb-2.5 pt-2 md:hidden">
          <HeaderSearchBar variant="compact" className="w-full md:hidden" />
        </div>
        {/* Category bar — homepage only. Lives inside the sticky header so it
            stays pinned while scrolling, collapsing to names only. */}
        {isHome && <CategoryNavigation />}
      </header>

      {/* ════════════════════ MOBILE SEARCH OVERLAY ════════════════════ */}
      {mobileSearchOpen && <MobileSearchOverlay onClose={() => setMobileSearchOpen(false)} />}

      {/* ════════════════════ MOBILE MENU DRAWER ════════════════════ */}
      {mobileMenuOpen && <MobileMenuDrawer onClose={() => setMobileMenuOpen(false)} />}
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
        <HeaderSearchBar variant="default" autoFocus onSearch={onClose} className="w-full" />

        {/* Quick search hints */}
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Popular searches
          </p>
          <div className="flex flex-wrap gap-2">
            {["LED Bulbs", "Solar Panels", "Extension Board", "Ceiling Fan", "MCB"].map((hint) => (
              <HintChip key={hint} label={hint} onClose={onClose} />
            ))}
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

// ─── Mobile Menu Drawer ───────────────────────────────────────────────────────

/**
 * Mobile menu drawer - slides in from right
 * Contains quick navigation links and categories
 */
type MobileMenuDrawerProps = {
  onClose: () => void;
};

function MobileMenuDrawer({ onClose }: MobileMenuDrawerProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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
        "bg-foreground/30 backdrop-blur-sm",
        "animate-in fade-in-0 duration-200",
      )}
      aria-modal="true"
      role="dialog"
      aria-label="Menu"
      onClick={(e) => {
        // Close when clicking the backdrop
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Drawer Panel */}
      <div
        className={cn(
          "absolute right-0 top-0 h-full w-[280px]",
          "bg-card border-l border-border",
          "shadow-[var(--shadow-xl)]",
          "animate-in slide-in-from-right duration-200",
          "flex flex-col",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-base font-bold text-foreground">Menu</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg",
              "text-muted-foreground hover:bg-accent hover:text-foreground",
              "transition-colors",
            )}
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Menu Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* User Section */}
          {user ? (
            <div className="mb-4 rounded-lg bg-accent/50 p-3">
              <p className="text-sm font-bold text-foreground">{user.name}</p>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
          ) : (
            <div className="mb-4 space-y-2">
              <Link
                to="/auth"
                search={{ tab: "login" }}
                onClick={onClose}
                className={cn(
                  "block w-full rounded-lg border border-primary py-2.5 text-center",
                  "text-sm font-semibold text-primary hover:bg-primary/5 active:bg-primary/10 transition-colors",
                )}
              >
                Sign in
              </Link>
              <Link
                to="/auth"
                search={{ tab: "register" }}
                onClick={onClose}
                className={cn(
                  "block w-full rounded-lg bg-primary py-2.5 text-center",
                  "text-sm font-semibold text-primary-foreground hover:bg-primary-hover active:opacity-90 transition-all",
                )}
              >
                Register
              </Link>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="space-y-1">
            <MobileMenuLink to="/" label="Home" onClose={onClose} />
            <MobileMenuLink to="/shop" label="Shop All Products" onClose={onClose} />
            <MobileMenuLink to="/pages" label="My Wishlist" onClose={onClose} />
            <MobileMenuLink to="/notifications" label="Notifications" onClose={onClose} />
            {user && (
              <>
                <div className="my-2 h-px bg-border" />
                <MobileMenuLink to="/settings" label="Account Settings" onClose={onClose} />
              </>
            )}
          </nav>
        </div>

        {/* Footer - Logout button for logged in users */}
        {user && (
          <div className="border-t border-border p-4">
            <button
              type="button"
              onClick={() => {
                logout();
                onClose();
                navigate({ to: "/" });
              }}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-lg",
                "bg-destructive/10 py-2.5 text-sm font-semibold text-destructive",
                "hover:bg-destructive/20 active:bg-destructive/25 transition-colors",
              )}
            >
              Log out
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function MobileMenuLink({
  to,
  label,
  onClose,
}: {
  to: string;
  label: string;
  onClose: () => void;
}) {
  return (
    <Link
      to={to as "/"}
      onClick={onClose}
      className={cn(
        "block w-full rounded-lg px-3 py-2.5",
        "text-sm font-medium text-foreground",
        "hover:bg-accent active:bg-accent/80 transition-colors",
      )}
    >
      {label}
    </Link>
  );
}

// ─── end of file ─────────────────────────────────────────────────────────────
