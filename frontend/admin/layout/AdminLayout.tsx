/**
 * ADMIN LAYOUT — LightMart
 * Root wrapper for all /admin/* pages.
 * Composes sidebar + topbar around the page content.
 */

import * as React from "react";
import { AdminSidebar } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";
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

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <AdminSidebar
        permissions={adminPermissions}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <AdminTopbar
          adminName={adminName}
          adminEmail={adminEmail}
          adminRole={adminRole}
          onMenuToggle={() => setSidebarOpen((o) => !o)}
        />

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
