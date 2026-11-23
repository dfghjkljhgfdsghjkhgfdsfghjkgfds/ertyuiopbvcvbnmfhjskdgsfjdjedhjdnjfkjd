import { confirmLogout } from "@/lib/confirm-logout";
import * as React from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, Bell, Clock3, Search, X, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { useUnreadNotificationCount } from "@/lib/notification-read";
import { HeaderLogo } from "@/components/header/HeaderLogo";
import { HeaderSearchBar } from "@/components/header/HeaderSearchBar";
import { ProfileMenu } from "@/components/header/ProfileMenu";
import { CartButton } from "@/components/header/CartButton";
import { LocationSelector } from "@/components/header/LocationSelector";
import { CategoryNavigation } from "@/components/category/CategoryNavigation";

/**
 * HEADER — Battery Mandu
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
  const { user: signedInUser } = useAuth();
  const unreadNotifications = useUnreadNotificationCount(!!signedInUser);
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
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 sm:gap-3 md:gap-4 px-2.5 sm:px-3 md:px-6 py-2.5 md:py-3">
          {/* Logo — always visible */}
          <HeaderLogo className="shrink-0" />

          {/* Location Selector — always visible */}
          <LocationSelector className="shrink min-w-0" />

          {/* Search bar — desktop: full with category dropdown */}
          <div className="hidden flex-1 md:flex">
            <HeaderSearchBar variant="default" className="w-full" />
          </div>

          {/* Spacer for mobile to push icons to right */}
          <div className="flex-1 md:hidden min-w-[2px]" />

          {/* Right cluster */}
          <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
            {/* Mobile: search icon opens overlay (only on very wide phones — the
                search row below the header already covers small screens) */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
              className={cn(
                "grid size-10 place-items-center rounded-lg md:hidden",
                "text-muted-foreground hover:bg-accent hover:text-foreground active:scale-95",
                "transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <Search className="size-5" />
            </button>

            {/* Notification Bell - Simple Icon */}
            <Link
              to="/notifications"
              aria-label={
                unreadNotifications > 0
                  ? `Notifications, ${unreadNotifications} unread`
                  : "Notifications"
              }
              className={cn(
                "relative grid size-10 place-items-center rounded-lg",
                "text-muted-foreground hover:bg-accent hover:text-foreground active:scale-95",
                "transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <Bell className="size-5" />
              {/* Unread count — hidden when everything has been read */}
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-card bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>

            {/* Profile menu — on phones it lives in the bottom nav instead */}
            <ProfileMenu className="hidden md:block" />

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
          <button type="button" onClick={() => setMobileSearchOpen(true)} className="flex h-11 w-full items-center justify-between rounded-xl border border-border bg-card px-4 text-sm text-muted-foreground" aria-label="Open product search">
            <span>Search products, brands, SKU...</span><Search className="size-5 text-foreground" />
          </button>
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
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");
  const [recentSearches, setRecentSearches] = React.useState<string[]>([]);

  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("battery-mandu-recent-searches") ?? "[]");
      if (Array.isArray(saved)) setRecentSearches(saved.filter((item): item is string => typeof item === "string").slice(0, 8));
    } catch { setRecentSearches([]); }
  }, []);

  React.useEffect(() => {
    function handleKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", handleKey); document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", handleKey); document.body.style.overflow = ""; };
  }, [onClose]);

  function saveRecent(items: string[]) { setRecentSearches(items); localStorage.setItem("battery-mandu-recent-searches", JSON.stringify(items)); }
  function runSearch(term: string) {
    const value = term.trim(); if (!value) return;
    saveRecent([value, ...recentSearches.filter((item) => item.toLowerCase() !== value.toLowerCase())].slice(0, 8));
    navigate({ to: "/shop", search: { q: value } }); onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-background md:hidden" aria-modal="true" role="dialog" aria-label="Search">
      <div className="absolute inset-0 overflow-y-auto bg-background animate-in slide-in-from-top-2 duration-150">
        <div className="flex h-14 items-center gap-3 border-b border-border px-4">
          <button type="button" onClick={onClose} aria-label="Close search" className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><ArrowLeft className="size-5" /></button>
          <span className="text-base font-semibold text-foreground">Search</span>
        </div>
        <div className="p-4">
          <form onSubmit={(event) => { event.preventDefault(); runSearch(query); }} className="relative">
            <input autoFocus type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search Items" className="h-11 w-full rounded-lg border border-border bg-card px-3 pr-11 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
            <button type="submit" aria-label="Search" className="absolute right-0 top-0 grid size-11 place-items-center text-foreground"><Search className="size-5" /></button>
          </form>
          <div className="mt-4 flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-bold text-foreground">Recent</h2>
            {recentSearches.length > 0 && <button type="button" onClick={() => saveRecent([])} className="text-sm font-medium text-primary underline underline-offset-2">Clear All</button>}
          </div>
          {recentSearches.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Your recent searches will appear here.</p> : (
            <ul>{recentSearches.map((item) => <li key={item} className="flex items-center gap-3 border-b border-border/70 py-3.5">
              <Clock3 className="size-4 shrink-0 text-muted-foreground" />
              <button type="button" onClick={() => runSearch(item)} className="min-w-0 flex-1 truncate text-left text-sm font-semibold text-foreground">{item}</button>
              <button type="button" onClick={() => saveRecent(recentSearches.filter((recent) => recent !== item))} aria-label={`Remove ${item} from recent searches`} className="grid size-8 place-items-center text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
            </li>)}</ul>
          )}
        </div>
      </div>
    </div>
  );
}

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
              onClick={async () => {
                if (!(await confirmLogout())) return;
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
