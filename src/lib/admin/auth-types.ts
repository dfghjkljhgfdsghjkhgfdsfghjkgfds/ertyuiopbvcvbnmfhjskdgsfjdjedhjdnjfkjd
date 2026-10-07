<<<<<<< HEAD
// SHIM — canonical location moved to shared/types/admin-auth.types.ts
export * from "@shared/types/admin-auth.types";
=======
/**
 * ADMIN AUTH TYPES — LightMart (client-safe, no server imports)
 * ─────────────────────────────────────────────────────────────────────────────
 * Shared types imported by both client routes and server functions.
 * MUST NOT import from @tanstack/react-start/server or any DB module.
 */

import type { PublicUser, UserRole } from "@/lib/auth-types";
import type { Permission } from "@/lib/db/schema/roles";

export type AdminSession = PublicUser & {
  permissions: Permission[];
};

export const ADMIN_ROLE_VALUES: UserRole[] = [
  "super_admin",
  "admin",
  "catalog_manager",
  "order_manager",
  "content_manager",
  "customer_support",
];

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  catalog_manager: "Catalog Manager",
  order_manager: "Order Manager",
  content_manager: "Content Manager",
  customer_support: "Customer Support",
};

export function isAdminRole(role: string): boolean {
  return ADMIN_ROLE_VALUES.includes(role as UserRole);
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
