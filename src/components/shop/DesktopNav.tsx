import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, Search, ShoppingBag, Heart } from "lucide-react";
import { useStoreConfig, useStoreLogo } from "@/providers/StoreProvider";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

/**
 * DESKTOP NAV — Battery Mandu Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Sticky top navigation for md+ viewports.
 * - Store name + logo from StoreConfig context (no hard-coding)
 * - Live cart badge from useCart()
 * - Live wishlist badge from useWishlist()
 * - Active route highlight via useRouterState()
 * - All colours via CSS design tokens
 */

const navLinks = [
  { to: "/", label: "Home", exact: true },
  { to: "/shop", label: "Shop", exact: false },
  { to: "/pages", label: "Wishlist", exact: false },
  { to: "/notifications", label: "Notifications", exact: false },
  { to: "/settings", label: "Settings", exact: false },
] as const;

export function DesktopNav() {
  const { name } = useStoreConfig();
  const logo = useStoreLogo();
  const { totalQty } = useCart();
  const navigate = useNavigate();
  const openCart = () => navigate({ to: "/cart" });
  const { count: wishlistCount } = useWishlist();
  const location = useRouterState({ select: (s) => s.location.pathname });

  function isActive(to: string, exact: boolean) {
    return exact ? location === to : location.startsWith(to);
  }

  return (
    <header className="sticky top-0 z-40 hidden md:block">
      {/* Main nav bar */}
      <div className="border-b border-border bg-card shadow-[var(--shadow-xs)]">
        <div className="mx-auto flex max-w-6xl items-center gap-8 px-6 py-3.5">
          {/* Brand */}
          <Link to="/" className="flex shrink-0 items-center gap-2.5 group">
            <img
              src={logo}
              alt={`${name} logo`}
              width={36}
              height={36}
              className="size-9 rounded-lg object-contain transition-opacity group-hover:opacity-80"
            />
            <span className="text-lg font-extrabold tracking-tight text-foreground">{name}</span>
          </Link>

          {/* Nav links */}
          <nav className="flex min-w-0 flex-1 items-center gap-1" aria-label="Main navigation">
            {navLinks.map((link) => {
              const active = isActive(link.to, link.exact);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm font-semibold transition-all duration-150",
                    active
                      ? "bg-primary/8 text-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right-side actions */}
          <div className="flex shrink-0 items-center gap-1">
            {/* Search */}
            <Link
              to="/shop"
              aria-label="Search"
              className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            >
              <Search className="size-4.5" />
            </Link>

            {/* Notifications */}
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            >
              <Bell className="size-4.5" />
            </Link>

            {/* Wishlist with badge */}
            <Link
              to="/pages"
              aria-label={`Wishlist${wishlistCount > 0 ? `, ${wishlistCount} items` : ""}`}
              className="relative grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            >
              <Heart className="size-4.5" />
              {wishlistCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-heart px-1 text-[9px] font-bold text-white leading-none">
                  {wishlistCount > 99 ? "99+" : wishlistCount}
                </span>
              )}
            </Link>

            {/* Cart with badge */}
            <button
              aria-label={`Cart${totalQty > 0 ? `, ${totalQty} items` : ""}`}
              onClick={openCart}
              className={cn(
                "relative flex items-center gap-2 rounded-lg px-3 py-2",
                "text-sm font-semibold transition-all duration-150",
                totalQty > 0
                  ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <ShoppingBag className="size-4.5 shrink-0" />
              {totalQty > 0 ? (
                <span className="tabular-nums">{totalQty > 99 ? "99+" : totalQty}</span>
              ) : (
                <span>Cart</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
