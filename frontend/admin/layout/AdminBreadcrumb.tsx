/**
 * ADMIN BREADCRUMB — ADS Wholesaler
 * Auto-generates breadcrumbs from the current URL path.
 */

import { useRouterState, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

const PATH_LABELS: Record<string, string> = {
  admin: "Admin",
  dashboard: "Dashboard",
  products: "Products",
  categories: "Departments",
  inquiries: "Contact Forms",
  subscribers: "Subscribers",
  email: "Email",
  "product-offers": "Offers",
  brands: "Brands",
  media: "Media Library",
  inventory: "Inventory",
  "hero-banners": "Hero Banners",
  "homepage-sections": "Homepage Sections",
  orders: "Orders",
  customers: "Customers",
  reviews: "Reviews",
  "promo-codes": "Promo Codes",
  settings: "Settings",
  shipping: "Shipping",
  tax: "Tax",
  payments: "Payment Methods",
  seo: "SEO",
  homepage: "Trust Badges",
  pages: "Pages & Policies",
  festive: "Festive Overlay",
  "admin-users": "Admin Users",
  roles: "Roles & Permissions",
  "audit-logs": "Audit Logs",
  new: "New",
  edit: "Edit",
};

export function AdminBreadcrumb() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const segments = pathname
    .split("/")
    .filter(Boolean)
    .filter((s) => s !== "admin");

  if (segments.length === 0) {
    return <span className="text-sm font-semibold text-foreground">Dashboard</span>;
  }

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm">
      <Link
        to="/admin/dashboard"
        className="text-muted-foreground hover:text-foreground transition-colors"
      >
        Admin
      </Link>

      {segments.map((segment, i) => {
        const isLast = i === segments.length - 1;
        const label = PATH_LABELS[segment] ?? segment;

        return (
          <span key={segment} className="flex items-center gap-1">
            <ChevronRight className="size-3.5 text-muted-foreground/60" />
            {isLast ? (
              <span className="font-semibold text-foreground">{label}</span>
            ) : (
              <Link
                to={`/admin/${segments.slice(0, i + 1).join("/")}` as "/admin/dashboard"}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
