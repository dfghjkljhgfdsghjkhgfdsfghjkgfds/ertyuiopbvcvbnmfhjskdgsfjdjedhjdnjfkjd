/**
 * ADMIN CLIENT HELPERS — ADS Wholesaler
 * Permission check for UI (buttons/forms). Servers enforce the same
 * permissions independently — this only hides controls the admin can't use.
 */

import { useRouteContext } from "@tanstack/react-router";

export function useAdminCan(): (permission: string) => boolean {
  const ctx = useRouteContext({ from: "/admin" });
  const perms = new Set<string>(ctx.adminPermissions);
  return (permission) => perms.has(permission);
}

/** Server validation errors arrive as a JSON array of zod issues — make them readable. */
export function readableError(message: string): string {
  try {
    const issues = JSON.parse(message) as { message: string }[];
    if (Array.isArray(issues)) return issues.map((i) => i.message).join(" · ");
  } catch {
    // plain message
  }
  return message || "Something went wrong.";
}
