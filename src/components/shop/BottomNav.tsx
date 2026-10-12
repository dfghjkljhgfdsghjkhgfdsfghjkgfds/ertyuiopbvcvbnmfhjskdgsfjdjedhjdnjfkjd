import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Home, User, ShoppingBag, Heart, Settings } from "lucide-react";
import { ProfileMenu } from "@/components/header/ProfileMenu";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

/**
 * BOTTOM NAV — Battery Mandu Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Mobile fixed bottom navigation. Hidden on md+ (DesktopNav takes over).
 * - Live cart + wishlist badges
 * - Cart tab opens the cart page
 * - Active tab uses primary colour via CSS token
 * - All spacing/colour via design tokens
 */

type NavItem =
  | { type: "link"; to: string; label: string; icon: LucideIcon; exact?: boolean }
  | { type: "action"; label: string; icon: LucideIcon }
  | { type: "profile"; label: string; icon: LucideIcon };

export function BottomNav() {
  const { totalQty } = useCart();
  const navigate = useNavigate();
  const openCart = () => navigate({ to: "/cart" });
  const { count: wishlistCount } = useWishlist();
  const location = useRouterState({ select: (s) => s.location.pathname });

  const items: NavItem[] = [
    { type: "link", to: "/", label: "Home", icon: Home, exact: true },
    // Profile (avatar + account menu) — moved here from the mobile header
    { type: "profile", label: "Profile", icon: User },
    { type: "action", label: "Cart", icon: ShoppingBag },
    { type: "link", to: "/pages", label: "Wishlist", icon: Heart, exact: false },
    { type: "link", to: "/settings", label: "Account", icon: Settings, exact: false },
  ];

  function isActive(to: string, exact = false) {
    return exact ? location === to : location.startsWith(to);
  }

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 md:hidden" aria-label="Mobile navigation">
      {/* Elevated bar */}
      <div className="border-t border-border bg-card shadow-[var(--shadow-nav)]">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {items.map((item) => {
            const Icon = item.icon;

            // Profile tab — opens the account menu upwards
            if (item.type === "profile") {
              return (
                <li key={item.label}>
                  <ProfileMenu
                    variant="bottomNav"
                    active={["/orders", "/returns", "/cancellations", "/notifications"].some((p) =>
                      location.startsWith(p),
                    )}
                  />
                </li>
              );
            }

            // Cart action tab
            if (item.type === "action") {
              return (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={openCart}
                    aria-label={`${item.label}${totalQty > 0 ? `, ${totalQty} items` : ""}`}
                    className="flex w-full flex-col items-center gap-0.5 px-1 py-2.5"
                  >
                    {/* Cart icon with badge — elevated pill */}
                    <span className="relative flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-sm)] -mt-5 ring-4 ring-background">
                      <Icon className="size-5" />
                      {totalQty > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-sale text-sale-foreground px-1 text-[9px] font-bold leading-none">
                          {totalQty > 99 ? "99+" : totalQty}
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] font-semibold text-muted-foreground">
                      {item.label}
                    </span>
                  </button>
                </li>
              );
            }

            // Link tabs
            const active = isActive(item.to, item.exact);
            const isWishlist = item.to === "/pages";

            return (
              <li key={item.label}>
                <Link
                  to={item.to}
                  aria-label={
                    isWishlist && wishlistCount > 0
                      ? `${item.label}, ${wishlistCount} items`
                      : item.label
                  }
                  aria-current={active ? "page" : undefined}
                  className="flex flex-col items-center gap-0.5 px-1 py-2.5"
                >
                  <span className="relative">
                    <Icon
                      className={cn(
                        "size-5 transition-colors",
                        active ? "text-primary" : "text-muted-foreground",
                      )}
                      strokeWidth={active ? 2.5 : 2}
                    />
                    {/* Wishlist badge */}
                    {isWishlist && wishlistCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-heart px-0.5 text-[8px] font-bold text-white leading-none">
                        {wishlistCount > 9 ? "9+" : wishlistCount}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-semibold transition-colors",
                      active ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
