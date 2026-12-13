import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Home, LayoutGrid, ShoppingBasket, Heart } from "lucide-react";
import type { ReactNode } from "react";
import { ProfileMenu } from "@/components/header/ProfileMenu";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";
import { useStoreConfig } from "@/providers/StoreProvider";
import type { LucideIcon } from "lucide-react";

/**
 * BOTTOM NAV — ADS Wholesaler Design System
 * ─────────────────────────────────────────────────────────────────────────────
 * Mobile fixed bottom navigation. Hidden on md+ (DesktopNav takes over).
 *   Home · Category · Cart · Wishlist · Profile
 * - Active tab: "spaceship" light — a glowing bar at the top edge with a soft
 *   beam shining down onto the icon and label
 * - Live cart + wishlist badges; Profile opens the account menu
 */

type LinkItem = { to: string; label: string; icon: LucideIcon; exact?: boolean };

const PROFILE_PATHS = ["/orders", "/returns", "/cancellations", "/notifications", "/settings"];

/** Glowing top bar + light cone shown above the active tab. */
function ActiveBeam() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex justify-center">
      <span className="absolute top-0 h-[3px] w-9 rounded-b-full bg-primary shadow-[0_0_10px_2px_var(--color-primary)]" />
      <span
        className="absolute top-[3px] h-11 w-14 bg-gradient-to-b from-primary/30 via-primary/10 to-transparent"
        style={{ clipPath: "polygon(22% 0, 78% 0, 100% 100%, 0 100%)" }}
      />
    </span>
  );
}

function Tab({ active, children }: { active: boolean; children: ReactNode }) {
  // Admin → Settings → Theme → "Spaceship light on the bottom nav"
  const beamOn = useStoreConfig().display.navBeam ?? true;
  return (
    <li className="relative">
      {active && beamOn && <ActiveBeam />}
      {children}
    </li>
  );
}

export function BottomNav() {
  const { totalQty } = useCart();
  const navigate = useNavigate();
  const { count: wishlistCount } = useWishlist();
  const location = useRouterState({ select: (s) => s.location.pathname });

  const isActive = (to: string, exact = false) =>
    exact ? location === to : location.startsWith(to);

  const home: LinkItem = { to: "/", label: "Home", icon: Home, exact: true };
  const category: LinkItem = { to: "/categories", label: "Category", icon: LayoutGrid };
  const wishlist: LinkItem = { to: "/pages", label: "Wishlist", icon: Heart };

  const linkTab = (item: LinkItem, badge?: number) => {
    const Icon = item.icon;
    const active = isActive(item.to, item.exact);
    return (
      <Tab key={item.label} active={active}>
        <Link
          to={item.to}
          aria-label={badge ? `${item.label}, ${badge} items` : item.label}
          aria-current={active ? "page" : undefined}
          className="flex flex-col items-center gap-0.5 px-1 py-2.5"
        >
          <span className="relative">
            <Icon
              className={cn(
                "size-5 transition-colors",
                active ? "text-primary" : "text-muted-foreground",
              )}
              strokeWidth={active ? 2.4 : 2}
            />
            {!!badge && (
              <span className="absolute -right-1.5 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-heart px-0.5 text-[8px] font-bold leading-none text-white">
                {badge > 9 ? "9+" : badge}
              </span>
            )}
          </span>
          <span
            className={cn(
              "text-[10px] transition-colors",
              active ? "font-bold text-primary" : "font-semibold text-muted-foreground",
            )}
          >
            {item.label}
          </span>
        </Link>
      </Tab>
    );
  };

  const cartActive = location.startsWith("/cart");
  const profileActive = PROFILE_PATHS.some((p) => location.startsWith(p));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 md:hidden" aria-label="Mobile navigation">
      <div className="border-t border-border bg-card shadow-[var(--shadow-nav)]">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {linkTab(home)}
          {linkTab(category)}

          {/* Cart — elevated round button */}
          <li>
            <button
              type="button"
              onClick={() => navigate({ to: "/cart" })}
              aria-label={`Basket${totalQty > 0 ? `, ${totalQty} items` : ""}`}
              aria-current={cartActive ? "page" : undefined}
              className="flex w-full flex-col items-center gap-0.5 px-1 py-2.5"
            >
              <span
                className={cn(
                  "relative -mt-5 flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground ring-4 ring-background",
                  cartActive
                    ? "shadow-[0_0_14px_3px_color-mix(in_oklab,var(--color-primary)_55%,transparent)]"
                    : "shadow-[var(--shadow-sm)]",
                )}
              >
                <ShoppingBasket className="size-5" />
                {totalQty > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-sale px-1 text-[9px] font-bold leading-none text-sale-foreground">
                    {totalQty > 99 ? "99+" : totalQty}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "text-[10px]",
                  cartActive ? "font-bold text-primary" : "font-semibold text-muted-foreground",
                )}
              >
                Basket
              </span>
            </button>
          </li>

          {linkTab(wishlist, wishlistCount)}

          {/* Profile — avatar + account menu (opens upwards) */}
          <Tab active={profileActive}>
            <ProfileMenu variant="bottomNav" active={profileActive} />
          </Tab>
        </ul>
      </div>
    </nav>
  );
}
