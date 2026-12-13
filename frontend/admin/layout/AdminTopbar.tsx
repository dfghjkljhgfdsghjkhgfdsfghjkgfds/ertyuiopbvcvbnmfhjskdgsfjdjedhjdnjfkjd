/**
 * ADMIN TOPBAR — ADS Wholesaler
 * Fixed top navigation with hamburger, breadcrumb slot, and profile menu.
 */

import { confirmLogout } from "@/lib/confirm-logout";
import * as React from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Menu, LogOut, User, ChevronDown, Bell, MoreVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { adminLogout } from "@/lib/admin/logout-fn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { AdminBreadcrumb } from "./AdminBreadcrumb";

type AdminTopbarProps = {
  adminName: string;
  adminEmail: string;
  adminRole: string;
  onMenuToggle: () => void;
  onToggleCollapsed: () => void;
  sidebarCollapsed: boolean;
};

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  catalog_manager: "Catalog Manager",
  order_manager: "Order Manager",
  content_manager: "Content Manager",
  customer_support: "Customer Support",
};

export function AdminTopbar({
  adminName,
  adminEmail,
  adminRole,
  onMenuToggle,
  onToggleCollapsed,
  sidebarCollapsed,
}: AdminTopbarProps) {
  const navigate = useNavigate();

  const logoutMutation = useMutation({
    mutationFn: () => adminLogout(),
    onSuccess: () => navigate({ to: "/admin/login" }),
  });

  const initials = adminName
    .split(" ")
    .map((w) => w[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="h-14 border-b border-border bg-card flex items-center gap-3 px-4 shrink-0 sticky top-0 z-30">
      {/* Hamburger — mobile only */}
      <button
        onClick={onMenuToggle}
        className="md:hidden p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </button>

      {/* Sidebar collapse toggle — desktop only */}
      <button
        onClick={onToggleCollapsed}
        className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-all duration-200 border border-transparent hover:border-border/50 group"
        aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={`${sidebarCollapsed ? "Expand" : "Collapse"} sidebar (Ctrl+[)`}
      >
        <div className="flex items-center gap-1">
          <div
            className={cn(
              "w-3 h-3 border-2 border-current rounded-sm transition-all duration-200",
              sidebarCollapsed ? "border-dashed" : "border-solid",
            )}
          />
          <div
            className={cn(
              "flex flex-col gap-0.5 transition-all duration-200",
              sidebarCollapsed ? "opacity-50" : "opacity-100",
            )}
          >
            <div className="w-1 h-0.5 bg-current rounded-full" />
            <div className="w-1 h-0.5 bg-current rounded-full" />
            <div className="w-1 h-0.5 bg-current rounded-full" />
          </div>
        </div>
        <span className="text-xs font-medium">{sidebarCollapsed ? "Expand" : "Collapse"}</span>
      </button>

      {/* Breadcrumb */}
      <div className="flex-1 min-w-0">
        <AdminBreadcrumb />
      </div>

      {/* Right side */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Notifications — placeholder */}
        <button
          className="relative p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          aria-label="Notifications"
        >
          <Bell className="size-4.5" />
        </button>

        {/* Profile menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-1.5",
                "text-sm text-foreground hover:bg-accent transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <Avatar className="size-7">
                <AvatarFallback className="bg-primary/15 text-primary text-xs font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden sm:block font-medium truncate max-w-32">{adminName}</span>
              <ChevronDown className="size-3.5 text-muted-foreground hidden sm:block" />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-foreground">{adminName}</span>
                <span className="text-xs text-muted-foreground truncate">{adminEmail}</span>
                <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
                  {ROLE_LABELS[adminRole] ?? adminRole}
                </span>
              </div>
            </DropdownMenuLabel>

            <DropdownMenuSeparator />

            <DropdownMenuItem asChild>
              <a href="/" className="cursor-pointer">
                <User className="size-4 mr-2" />
                View Store
              </a>
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              onClick={async () => {
                if (await confirmLogout("admin")) logoutMutation.mutate();
              }}
              disabled={logoutMutation.isPending}
              className="text-destructive focus:text-destructive cursor-pointer"
            >
              <LogOut className="size-4 mr-2" />
              {logoutMutation.isPending ? "Signing out…" : "Sign Out"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
