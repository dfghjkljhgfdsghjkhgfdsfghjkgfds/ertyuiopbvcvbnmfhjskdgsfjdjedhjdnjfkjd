/**
 * ADMIN SIDEBAR — Store
 * Responsive sidebar with collapsible navigation groups.
 * Respects permissions — hidden items are not rendered at all.
 */

import * as React from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useStoreConfig, useStoreLogo } from "@/providers/StoreProvider";
import { useQuery } from "@tanstack/react-query";
import { adminListChats } from "@/lib/admin/aftersales-fn";
import { adminNewInquiryCount } from "@/lib/admin/inquiries-fn";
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
  DollarSign,
  CreditCard,
  Search,
  UserCog,
  Shield,
  ScrollText,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  X,
  Boxes,
  MessageSquareText,
  BadgeCheck,
  FileText,
  Palette,
  Percent,
  Inbox,
  Mail,
  MailPlus,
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
        label: "Departments",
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
      {
        label: "Offer Banners",
        href: "/admin/offers",
        icon: Tag,
        permission: "homepage.view",
      },
      {
        label: "Trust Badges",
        href: "/admin/settings/homepage",
        icon: BadgeCheck,
        permission: "settings.view",
      },
      {
        label: "Theme",
        href: "/admin/settings/theme",
        icon: Palette,
        permission: "settings.view",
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
        label: "Returns & Cancellations",
        href: "/admin/returns",
        icon: RotateCcw,
        permission: "orders.view",
      },
      {
        label: "Messages",
        href: "/admin/messages",
        icon: MessageSquareText,
        permission: "customers.view",
      },
      {
        label: "Contact Forms",
        href: "/admin/inquiries",
        icon: Inbox,
        permission: "customers.view",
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
        label: "Offers",
        href: "/admin/product-offers",
        icon: Percent,
        permission: "products.view",
      },
      {
        label: "Subscribers",
        href: "/admin/subscribers",
        icon: MailPlus,
        permission: "customers.view",
      },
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
        label: "Email",
        href: "/admin/email",
        icon: Mail,
        permission: "settings.view",
      },
      {
        label: "Pages & Policies",
        href: "/admin/settings/pages",
        icon: FileText,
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
  isCollapsed: boolean;
  onClose: () => void;
  onToggleCollapsed: () => void;
};

// ─── Component ────────────────────────────────────────────────────────────────

export function AdminSidebar({
  permissions,
  isOpen,
  isCollapsed,
  onClose,
  onToggleCollapsed,
}: AdminSidebarProps) {
  const permSet = new Set(permissions);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const activeHref = findActiveHref(pathname);

  // Unread customer messages — same query (and cache) as AdminMessageNotifier
  const canChat = permSet.has("customers.view" as Permission);
  const { data: chats } = useQuery({
    queryKey: ["admin", "chat-notifier"],
    queryFn: () => adminListChats({ data: {} }),
    refetchInterval: 10_000,
    enabled: canChat,
    retry: false,
  });
  const { data: newInquiries } = useQuery({
    queryKey: ["admin", "inquiries-new"],
    queryFn: () => adminNewInquiryCount(),
    refetchInterval: 30_000,
    enabled: canChat,
    retry: false,
  });
  const counts: Record<string, number> = {
    "/admin/messages": chats?.unread ?? 0,
    "/admin/inquiries": newInquiries ?? 0,
  };

  React.useEffect(() => {
    if (!isOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, onClose]);

  // Keep the active item in view (e.g. after a full page load on a bottom item)
  const navRef = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    active?.scrollIntoView({ block: "nearest" });
  }, [activeHref]);

  const { name: storeName } = useStoreConfig();
  const storeLogo = useStoreLogo();

  // Collapsible groups + quick search. The group holding the current page is
  // always open; Catalog and Sales start open, the rest stay folded.
  const activeGroup = NAV_GROUPS.find((g) => g.items.some((i) => i.href === activeHref))?.title;
  const [openGroups, setOpenGroups] = React.useState<Set<string>>(
    () => new Set(["Catalog", "Sales", ...(activeGroup ? [activeGroup] : [])]),
  );
  React.useEffect(() => {
    if (!activeGroup) return;
    setOpenGroups((prev) => (prev.has(activeGroup) ? prev : new Set(prev).add(activeGroup)));
  }, [activeGroup]);
  const toggleGroup = (title: string) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  const [query, setQuery] = React.useState("");
  const q = query.trim().toLowerCase();

  // Called as a function (not rendered as <Component />) so the nav keeps its
  // DOM — and its scroll position — across re-renders
  const renderContent = (isMobile: boolean) => (
    <>
      {/* Logo area */}
      <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-4 shrink-0 bg-sidebar">
        <div className="flex min-w-0 flex-1 items-center">
          {!isCollapsed || isMobile ? (
            <span className="flex min-w-0 flex-col">
              <img
                src={storeLogo}
                alt={`${storeName} logo`}
                className="h-9 w-auto max-w-[150px] object-contain object-left"
              />
              <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/60">
                Admin panel
              </span>
            </span>
          ) : (
            // Collapsed: just the basket mark from the left of the logo
            <img
              src={storeLogo}
              alt={`${storeName} logo`}
              className="size-8 shrink-0 object-cover object-left"
            />
          )}
        </div>

        {/* Desktop collapse button */}
        {!isMobile && (
          <button
            onClick={onToggleCollapsed}
            className="hidden md:flex items-center justify-center size-6 rounded text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <ChevronRight className="size-3.5" />
            ) : (
              <ChevronLeft className="size-3.5" />
            )}
          </button>
        )}

        {/* Mobile close button */}
        {isMobile && (
          <button
            onClick={onClose}
            className="text-sidebar-foreground/60 hover:text-sidebar-foreground p-1"
            aria-label="Close sidebar"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Quick search */}
      {(!isCollapsed || isMobile) && (
        <div className="shrink-0 border-b border-sidebar-border bg-sidebar px-3 py-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-sidebar-foreground/50" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search menu…"
              aria-label="Search admin menu"
              className="h-8 w-full rounded-md border border-sidebar-border bg-sidebar-accent/40 pl-8 pr-2 text-xs text-sidebar-foreground placeholder:text-sidebar-foreground/50 outline-none focus:border-sidebar-primary"
            />
          </div>
        </div>
      )}

      {/* Nav scroll area */}
      <nav
        ref={isMobile ? undefined : navRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 px-2 space-y-0.5 bg-sidebar [scrollbar-width:thin]"
      >
        {NAV_GROUPS.map((group) => {
          const allowed = group.items.filter(
            (item) => !item.permission || permSet.has(item.permission),
          );
          const searching = q.length > 0 && (!isCollapsed || isMobile);
          const visible = searching
            ? allowed.filter((i) => i.label.toLowerCase().includes(q))
            : allowed;
          if (visible.length === 0) return null;

          // Single-item group (Dashboard) has nothing to fold
          const foldable = (!isCollapsed || isMobile) && !searching && group.items.length > 1;
          const expanded = !foldable || openGroups.has(group.title);

          return (
            <div key={group.title} className="mb-1">
              {(!isCollapsed || isMobile) &&
                (foldable ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.title)}
                    aria-expanded={expanded}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/60 hover:text-sidebar-foreground"
                  >
                    {group.title}
                    <ChevronDown
                      className={cn("size-3 transition-transform", !expanded && "-rotate-90")}
                    />
                  </button>
                ) : (
                  <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/50 select-none">
                    {group.title}
                  </p>
                ))}
              {isCollapsed && !isMobile && visible.length > 0 && (
                <div className="h-px bg-sidebar-border/30 mx-2 my-2" />
              )}
              {expanded && visible.map((item) => {
                const Icon = item.icon;
                const isActive = item.href === activeHref;
                const count = counts[item.href] ?? 0;
                const countLabel = count > 99 ? "99+" : String(count);

                return (
                  <Link
                    key={item.href}
                    to={item.href as "/admin/dashboard"}
                    onClick={onClose}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "group flex items-center rounded-lg text-sm font-medium",
                      "transition-all duration-150",
                      isCollapsed && !isMobile
                        ? "justify-center p-2.5 relative"
                        : "gap-2.5 px-2.5 py-2",
                      isActive
                        ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    )}
                    title={isCollapsed && !isMobile ? item.label : undefined}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0 transition-transform",
                        isCollapsed && !isMobile && "group-hover:scale-110",
                      )}
                    />
                    {(!isCollapsed || isMobile) && (
                      <>
                        <span className="truncate">{item.label}</span>
                        {item.badge && (
                          <span className="ml-auto rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                            {item.badge}
                          </span>
                        )}
                        {count > 0 && (
                          <span
                            className="ml-auto grid min-w-5 place-items-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm"
                            aria-label={`${count} unread`}
                          >
                            {countLabel}
                          </span>
                        )}
                      </>
                    )}
                    {/* Unread count on the icon when the sidebar is collapsed */}
                    {count > 0 && isCollapsed && !isMobile && (
                      <span className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[9px] font-bold leading-4 text-white">
                        {countLabel}
                      </span>
                    )}
                    {/* Tooltip for collapsed state */}
                    {isCollapsed && !isMobile && (
                      <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2 py-1 bg-popover text-popover-foreground text-xs rounded shadow-lg border opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 whitespace-nowrap z-50">
                        {item.label}
                        <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-popover" />
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Bottom: back to store link */}
      <div className="border-t border-sidebar-border p-3 shrink-0 bg-sidebar">
        <a
          href="/"
          className={cn(
            "flex items-center rounded-lg text-xs font-medium text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors",
            isCollapsed && !isMobile ? "justify-center p-2.5" : "gap-2 px-2.5 py-2",
          )}
          title={isCollapsed && !isMobile ? "Back to Store" : undefined}
        >
          <ChevronRight className="size-3.5 rotate-180" />
          {(!isCollapsed || isMobile) && "Back to Store"}
        </a>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile overlay sidebar */}
      {isOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 z-40 bg-black/50"
            onClick={onClose}
            aria-label="Close navigation"
          />
          <aside className="md:hidden fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-sidebar border-r border-sidebar-border shadow-2xl">
            {renderContent(true)}
          </aside>
        </>
      )}

      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden md:flex shrink-0 flex-col bg-sidebar border-r border-sidebar-border h-full",
          "transition-all duration-300 ease-in-out",
          isCollapsed ? "w-20" : "w-64",
        )}
      >
        {renderContent(false)}
      </aside>
    </>
  );
}
