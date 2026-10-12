import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/admin/settings", label: "General" },
  { to: "/admin/settings/shipping", label: "Shipping" },
  { to: "/admin/settings/tax", label: "Tax" },
  { to: "/admin/settings/payments", label: "Payments" },
  { to: "/admin/settings/returns", label: "Returns & Exchange" },
  { to: "/admin/settings/reviews", label: "Reviews" },
  { to: "/admin/settings/theme", label: "Theme" },
  { to: "/admin/settings/festive", label: "Festive Overlay" },
  { to: "/admin/settings/homepage", label: "Homepage" },
  { to: "/admin/settings/pages", label: "Pages" },
  { to: "/admin/settings/seo", label: "SEO" },
] as const;

/** Tab strip shared by all /admin/settings/* pages. */
export function SettingsTabs({ className }: { className?: string }) {
  return (
    <nav
      aria-label="Settings sections"
      className={cn("mb-5 flex gap-1 overflow-x-auto border-b border-border", className)}
    >
      {TABS.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          activeOptions={{ exact: true }}
          className="-mb-px whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          activeProps={{ className: "border-primary text-primary" }}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
