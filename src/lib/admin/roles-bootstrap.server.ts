/**
 * DEFAULT ROLES BOOTSTRAP (server only)
 * ─────────────────────────────────────────────────────────────────────────────
 * The roles / permissions tables are normally filled by `npm run db:seed`. A
 * database that skipped the seed had none, so every staff member except the
 * super admin had zero permissions and Roles & Permissions showed nothing.
 *
 * ensureDefaultRoles() adds any missing built-in role together with its
 * default permissions (ROLE_PERMISSIONS). Roles that already exist are left
 * untouched, so permissions edited in the admin are never overwritten.
 * Runs once per server process.
 */

import { db } from "@/lib/db/client";
import {
  ADMIN_ROLE_NAMES,
  ROLE_PERMISSIONS,
  adminPermissions,
  adminRoles,
} from "@/lib/db/schema/roles";

const ROLE_DESCRIPTIONS: Record<string, string> = {
  super_admin: "Full access to everything including staff management",
  admin: "Full store management, cannot manage other admins",
  catalog_manager: "Manages products, categories, brands, inventory, and media",
  order_manager: "Manages orders, fulfilment, and inventory adjustments",
  content_manager: "Manages homepage content, banners, promos, and media",
  customer_support: "View-only access to orders, customers, and reviews",
};

const g = globalThis as unknown as { __lmRolesReady?: Promise<void> | undefined };

export function ensureDefaultRoles(): Promise<void> {
  g.__lmRolesReady ??= seedMissingRoles().catch((err) => {
    // Retry on the next request instead of caching the failure
    g.__lmRolesReady = undefined;
    console.error("[roles] could not create default roles", err);
  });
  return g.__lmRolesReady;
}

async function seedMissingRoles(): Promise<void> {
  const existing = await db.select({ name: adminRoles.name }).from(adminRoles);
  const have = new Set(existing.map((r) => r.name));
  const missing = ADMIN_ROLE_NAMES.filter((n) => !have.has(n));
  if (missing.length === 0) return;

  const now = new Date().toISOString();
  await db
    .insert(adminRoles)
    .values(
      missing.map((name) => ({
        id: `role_${name}`,
        name,
        description: ROLE_DESCRIPTIONS[name] ?? name,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .onConflictDoNothing();

  const perms = missing.flatMap((name) =>
    ROLE_PERMISSIONS[name].map((permission) => ({
      id: `perm_${name}_${permission.replace(".", "_")}`,
      roleId: `role_${name}`,
      permission,
      createdAt: now,
    })),
  );
  if (perms.length > 0) await db.insert(adminPermissions).values(perms).onConflictDoNothing();

  console.log(`[roles] created missing default roles: ${missing.join(", ")}`);
}
