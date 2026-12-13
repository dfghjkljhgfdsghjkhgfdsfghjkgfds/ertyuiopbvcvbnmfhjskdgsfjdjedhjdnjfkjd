/**
 * ACCOUNT LAYOUT — ADS Wholesaler
 * Daraz-style "Hello, name" sidebar shared by My Orders, order details,
 * My Returns and My Cancellations. Collapses to a scrollable chip row on mobile.
 */

import * as React from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { openSellerChat } from "@/components/chat/chat-events";

type NavLink = { label: string; to: string; search?: Record<string, string>; match?: string };

const SECTIONS: { title: NavLink; children: NavLink[] }[] = [
  {
    title: { label: "Manage My Account", to: "/settings" },
    children: [
      { label: "My Profile", to: "/settings" },
      { label: "Address Book", to: "/settings" },
    ],
  },
  {
    title: { label: "My Orders", to: "/orders", match: "/orders" },
    children: [
      { label: "My Returns", to: "/returns" },
      { label: "My Cancellations", to: "/cancellations" },
    ],
  },
  {
    title: { label: "My Reviews", to: "/orders", search: { tab: "to_review" }, match: "__reviews" },
    children: [],
  },
  { title: { label: "My Wishlist", to: "/pages" }, children: [] },
];

export function AccountLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { pathname, search } = useRouterState({
    select: (s) => ({ pathname: s.location.pathname, search: s.location.search as Record<string, unknown> }),
  });
  const reviewsTab = pathname === "/orders" && search["tab"] === "to_review";

  const isActive = (l: NavLink) => {
    if (l.match === "__reviews") return reviewsTab;
    if (l.match) return pathname.startsWith(l.match) && !reviewsTab;
    return pathname === l.to;
  };

  const linkCls = (active: boolean, strong: boolean) =>
    cn(
      "block transition-colors hover:text-primary",
      strong ? "text-[15px] font-semibold" : "pl-4 text-sm text-muted-foreground",
      active && "text-sky-600",
    );

  return (
    <div className="min-h-screen bg-muted/40 pb-24">
      <div className="mx-auto flex max-w-6xl gap-6 px-3 py-4 md:px-6 md:py-6">
        <aside className="hidden w-48 shrink-0 md:block">
          <p className="text-xs text-muted-foreground">Hello, {user?.name ?? "there"}</p>
          <nav className="mt-4 space-y-4" aria-label="My account">
            {SECTIONS.map((s) => (
              <div key={s.title.label} className="space-y-1.5">
                <Link
                  to={s.title.to as "/orders"}
                  search={s.title.search as never}
                  className={linkCls(isActive(s.title), true)}
                >
                  {s.title.label}
                </Link>
                {s.children.map((c) => (
                  <Link
                    key={c.label}
                    to={c.to as "/orders"}
                    className={linkCls(isActive(c), false)}
                  >
                    {c.label}
                  </Link>
                ))}
              </div>
            ))}
            <button
              type="button"
              onClick={() => openSellerChat({})}
              className="block text-left text-[15px] font-semibold hover:text-primary"
            >
              Messages
            </button>
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Mobile quick links */}
          <div className="-mx-3 mb-3 flex gap-2 overflow-x-auto px-3 pb-1 md:hidden">
            {[
              { label: "My Orders", to: "/orders" },
              { label: "Returns", to: "/returns" },
              { label: "Cancellations", to: "/cancellations" },
              { label: "Account", to: "/settings" },
            ].map((l) => (
              <Link
                key={l.to}
                to={l.to as "/orders"}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
                  pathname.startsWith(l.to)
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card",
                )}
              >
                {l.label}
              </Link>
            ))}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
