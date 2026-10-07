/**
 * ADMIN SIDEBAR — LightMart
 * Responsive sidebar with collapsible navigation groups.
 * Respects permissions — hidden items are not rendered at all.
 */

import * as React from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import type { Permission } from "@/lib/db/schema/roles";
import {
  LayoutDashboard,
  Package,
  Tag,
  Award,
  Image,
  Layers,
  Layout,
  Images,
  ShoppingCart,
  Users,
  Star,
  Ticket,
  Settings,
  Truck,
  MapPinned,
  RotateCcw,
  Map as MapIcon,
  DollarSign,
  CreditCard,
  Search,
  UserCog,
  Shield,
  ScrollText,
  ChevronDown,
  ChevronRight,
  X,
  Boxes,
} from "lucide-react";

/** The nav href that best matches the current path (longest prefix wins). */
function findActiveHref(pathname: string): string | null {
  let best: string | null = null;
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      const matches =
        pathname === item.href ||
        (item.href !== "/admin/dashboard" && pathname.startsWith(`${item.href}/`));
      if (matches && (!best || item.href.length > best.length)) best = item.href;
    }
  }
  return best;
}

// ─── Nav item types ───────────────────────────────────────────────────────────

type NavItem = {
  label: string;
  href: string;
  icon: React.ElementType;
  permission?: Permission | undefined;
  badge?: string | undefined;
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

// ─── Navigation config ────────────────────────────────────────────────────────

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Dashboard",
    items: [
      {
        label: "Dashboard",
        href: "/admin/dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "Catalog",
    items: [
      {
        label: "Products",
        href: "/admin/products",
        icon: Package,
        permission: "products.view",
      },
      {
        label: "Categories",
        href: "/admin/categories",
        icon: Tag,
        permission: "categories.view",
      },
      {
        label: "Brands",
        href: "/admin/brands",
        icon: Award,
        permission: "brands.view",
      },
      {
        label: "Media Library",
        href: "/admin/media",
        icon: Image,
        permission: "media.view",
      },
      {
        label: "Inventory",
        href: "/admin/inventory",
        icon: Boxes,
        permission: "inventory.view",
      },
    ],
  },
  {
    title: "Homepage",
    items: [
      {
        label: "Hero Banners",
        href: "/admin/hero-banners",
        icon: Images,
        permission: "homepage.view",
      },
      {
        label: "Homepage Sections",
        href: "/admin/homepage-sections",
        icon: Layout,
        permission: "homepage.view",
      },
    ],
  },
  {
    title: "Sales",
    items: [
      {
        label: "Orders",
        href: "/admin/orders",
        icon: ShoppingCart,
        permission: "orders.view",
      },
      {
        label: "Users",
        href: "/admin/users",
        icon: Users,
        permission: "customers.view",
      },
      {
        label: "Reviews",
        href: "/admin/reviews",
        icon: Star,
        permission: "reviews.view",
      },
    ],
  },
  {
    title: "Marketing",
    items: [
      {
        label: "Promo Codes",
        href: "/admin/promo-codes",
        icon: Ticket,
        permission: "promos.view",
      },
    ],
  },
  {
    title: "Settings",
    items: [
      {
        label: "Store Settings",
        href: "/admin/settings",
        icon: Settings,
        permission: "settings.view",
      },
      {
        label: "Shipping",
        href: "/admin/settings/shipping",
        icon: Truck,
        permission: "settings.view",
      },
      {
        label: "Delivery Zones",
        href: "/admin/delivery-zones",
        icon: MapPinned,
        permission: "shipping.view",
      },
      {
        label: "Return Policies",
        href: "/admin/return-policies",
        icon: RotateCcw,
        permission: "policies.view",
      },
      {
        label: "Address Data",
        href: "/admin/locations",
        icon: MapIcon,
        permission: "shipping.view",
      },
      {
        label: "Tax",
        href: "/admin/settings/tax",
        icon: DollarSign,
        permission: "settings.view",
      },
      {
        label: "Payment Methods",
        href: "/admin/settings/payments",
        icon: CreditCard,
        permission: "settings.view",
      },
      {
        label: "SEO",
        href: "/admin/settings/seo",
        icon: Search,
        permission: "settings.view",
      },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        label: "Admin Users",
        href: "/admin/admin-users",
        icon: UserCog,
        permission: "admin_users.view",
      },
      {
        label: "Roles & Permissions",
        href: "/admin/roles",
        icon: Shield,
        permission: "admin_users.view",
      },
      {
        label: "Audit Logs",
        href: "/admin/audit-logs",
        icon: ScrollText,
        permission: "audit_logs.view",
      },
    ],
  },
];

// ─── Props ────────────────────────────────────────────────────────────────────

type AdminSidebarProps = {
  permissions: Permission[];
  isOpen: boolean;
  onClose: () => void;
};

// ─── Component ────────────────────────────────────────────────────────────────

export function AdminSidebar({ permissions, isOpen, onClose }: AdminSidebarProps) {
  const permSet = new Set(permissions);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const activeHref = findActiveHref(pathname);

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} aria-hidden />
      )}

      {/* Sidebar panel */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar border-r border-sidebar-border",
          "transition-transform duration-200 ease-in-out",
          "lg:static lg:z-auto lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Logo area */}
        <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-4 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-7 rounded-lg bg-primary flex items-center justify-center shrink-0">
              <Shield className="size-4 text-primary-foreground" />
            </div>
            <span className="text-sm font-bold text-sidebar-foreground truncate">
              LightMart Admin
            </span>
          </div>
          <button
            onClick={onClose}
            className="ml-auto lg:hidden text-sidebar-foreground/60 hover:text-sidebar-foreground p-1"
            aria-label="Close sidebar"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Nav scroll area */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {NAV_GROUPS.map((group) => {
            const visible = group.items.filter(
              (item) => !item.permission || permSet.has(item.permission),
            );
            if (visible.length === 0) return null;

            return (
              <div key={group.title} className="mb-1">
                <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/50 select-none">
                  {group.title}
                </p>
                {visible.map((item) => {
                  const Icon = item.icon;
                  // Highlight only the most specific match, so "Store Settings"
                  // isn't also lit up on /admin/settings/shipping.
                  const isActive = item.href === activeHref;

                  return (
                    <Link
                      key={item.href}
                      to={item.href as "/admin/dashboard"}
                      onClick={onClose}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium",
                        "transition-colors duration-150",
                        isActive
                          ? "bg-sidebar-primary text-sidebar-primary-foreground"
                          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span className="ml-auto rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Bottom: back to store link */}
        <div className="border-t border-sidebar-border p-3 shrink-0">
          <a
            href="/"
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
          >
            <ChevronRight className="size-3.5 rotate-180" />
            Back to Store
          </a>
        </div>
      </aside>
    </>
  );
}
