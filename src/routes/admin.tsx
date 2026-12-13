/**
 * ADMIN LAYOUT ROUTE — ADS Wholesaler (/admin)
 * ─────────────────────────────────────────────────────────────────────────────
 * Parent layout for all /admin/* routes.
 * beforeLoad performs server-side session check — unauthenticated requests
 * are redirected to /admin/login before any child route renders.
 *
 * The admin layout renders AdminLayout (sidebar + topbar) around the Outlet.
 * It does NOT render the storefront Header, BottomNav, or CartDrawer.
 */

import { toPublicAdminPath } from "@/lib/admin-path";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getAdminSessionFn } from "@/lib/admin/session";
import { AdminLayout } from "@/components/admin/layout/AdminLayout";
import { AdminMessageNotifier } from "@frontend/admin/layout/AdminMessageNotifier";
// Permission is used in route context — kept as string for client-safety
type Permission = string;

// ─── Route context ────────────────────────────────────────────────────────────

export type AdminRouteContext = {
  adminId: string;
  adminName: string;
  adminEmail: string;
  adminRole: string;
  adminPermissions: Permission[];
};

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin")({
  beforeLoad: async ({ location }) => {
    try {
      const result = await getAdminSessionFn();

      if (!result.admin) {
        throw redirect({
          to: "/admin/login",
          search: {
            redirect:
              location.href !== "/admin/login" ? toPublicAdminPath(location.href) : undefined,
          },
        });
      }

      return {
        adminId: result.admin.id,
        adminName: result.admin.name,
        adminEmail: result.admin.email,
        adminRole: result.admin.role,
        adminPermissions: result.admin.permissions,
      } satisfies AdminRouteContext;
    } catch (error) {
      // If session check fails for any reason, redirect to login
      if (error instanceof Error && "status" in error) {
        throw error; // Re-throw redirect errors
      }
      throw redirect({
        to: "/admin/login",
        search: {
          redirect:
            location.href !== "/admin/login" ? toPublicAdminPath(location.href) : undefined,
        },
      });
    }
  },

  component: AdminLayoutRoute,
});

function AdminLayoutRoute() {
  const context = Route.useRouteContext();

  return (
    <AdminLayout
      adminName={context.adminName}
      adminEmail={context.adminEmail}
      adminRole={context.adminRole}
      adminPermissions={context.adminPermissions}
    >
      <Outlet />
      {/* New customer message → admin sound + popup on any admin page */}
      {context.adminPermissions.includes("customers.view") && <AdminMessageNotifier />}
    </AdminLayout>
  );
}
