/**
 * ADMIN LAYOUT — ADS Wholesaler
 * Root wrapper for all /admin/* pages.
 * Composes sidebar + topbar around the page content.
 */

import * as React from "react";
import { cn } from "@/lib/utils";
import { AdminSidebar } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";
import { ConfirmHost } from "../shared/ConfirmHost";
import type { Permission } from "@/lib/db/schema/roles";

type AdminLayoutProps = {
  children: React.ReactNode;
  adminName: string;
  adminEmail: string;
  adminRole: string;
  adminPermissions: Permission[];
};

export function AdminLayout({
  children,
  adminName,
  adminEmail,
  adminRole,
  adminPermissions,
}: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(() => {
    // Initialize from localStorage if available
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("lightmart-admin-sidebar-collapsed");
      return saved === "true";
    }
    return false;
  });

  const closeSidebar = React.useCallback(() => setSidebarOpen(false), []);
  const toggleCollapsed = React.useCallback(() => {
    setSidebarCollapsed((c) => {
      const newValue = !c;
      // Persist to localStorage
      if (typeof window !== "undefined") {
        localStorage.setItem("lightmart-admin-sidebar-collapsed", String(newValue));
      }
      return newValue;
    });
  }, []);

  // Keyboard shortcut for toggling sidebar
  React.useEffect(() => {
    const handleKeydown = (event: KeyboardEvent) => {
      // Ctrl/Cmd + [ to toggle collapse
      if ((event.ctrlKey || event.metaKey) && event.key === "[") {
        event.preventDefault();
        toggleCollapsed();
      }
      // Escape to close mobile sidebar
      if (event.key === "Escape" && sidebarOpen) {
        closeSidebar();
      }
    };

    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  }, [toggleCollapsed, closeSidebar, sidebarOpen]);

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Sidebar — full viewport height; its menu scrolls on its own */}
      <div className="h-full shrink-0">
        <AdminSidebar
          permissions={adminPermissions}
          isOpen={sidebarOpen}
          isCollapsed={sidebarCollapsed}
          onClose={closeSidebar}
          onToggleCollapsed={toggleCollapsed}
        />
      </div>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <AdminTopbar
          adminName={adminName}
          adminEmail={adminEmail}
          adminRole={adminRole}
          onMenuToggle={() => setSidebarOpen((o) => !o)}
          onToggleCollapsed={toggleCollapsed}
          sidebarCollapsed={sidebarCollapsed}
        />

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 transition-all duration-300">
          {children}
        </main>
        {/* Shared delete / action confirmation dialog (confirmAction) */}
        <ConfirmHost />
      </div>
    </div>
  );
}
