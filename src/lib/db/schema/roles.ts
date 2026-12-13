/**
 * ROLES & PERMISSIONS SCHEMA — ADS Wholesaler
 * Tables: admin_roles, admin_permissions, user_permission_grants
 */

import { sql } from "drizzle-orm";
import { text, boolean, index, uniqueIndex, pgTable } from "drizzle-orm/pg-core";
import { users } from "./users";

// ─── Role name type ────────────────────────────────────────────────────────────

export const ADMIN_ROLE_NAMES = [
  "super_admin",
  "admin",
  "catalog_manager",
  "order_manager",
  "content_manager",
  "customer_support",
] as const;

export type AdminRoleName = (typeof ADMIN_ROLE_NAMES)[number];

/**
 * All granular permission strings.
 * Format: <resource>.<action>
 */
export const ALL_PERMISSIONS = [
  // Products
  "products.view",
  "products.create",
  "products.update",
  "products.delete",
  "products.publish",
  // Categories
  "categories.view",
  "categories.create",
  "categories.update",
  "categories.delete",
  // Brands
  "brands.view",
  "brands.create",
  "brands.update",
  "brands.delete",
  // Orders
  "orders.view",
  "orders.update",
  "orders.cancel",
  "orders.refund",
  // Customers
  "customers.view",
  "customers.update",
  // Reviews
  "reviews.view",
  "reviews.moderate",
  "reviews.delete",
  // Promos
  "promos.view",
  "promos.create",
  "promos.update",
  "promos.delete",
  // Homepage / Content
  "homepage.view",
  "homepage.update",
  // Inventory
  "inventory.view",
  "inventory.update",
  // Media
  "media.view",
  "media.upload",
  "media.delete",
  // Shipping & delivery (zones, charges, address data)
  "shipping.view",
  "shipping.manage",
  // Return policies
  "policies.view",
  "policies.manage",
  // Settings
  "settings.view",
  "settings.update",
  // Admin users
  "admin_users.view",
  "admin_users.manage",
  // Audit logs
  "audit_logs.view",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

// ─── Role → default permissions matrix ───────────────────────────────────────

export const ROLE_PERMISSIONS: Record<AdminRoleName, readonly Permission[]> = {
  super_admin: ALL_PERMISSIONS,

  admin: ALL_PERMISSIONS.filter((p) => p !== "admin_users.manage"),

  catalog_manager: [
    "products.view",
    "products.create",
    "products.update",
    "products.delete",
    "products.publish",
    "categories.view",
    "categories.create",
    "categories.update",
    "categories.delete",
    "brands.view",
    "brands.create",
    "brands.update",
    "brands.delete",
    "inventory.view",
    "inventory.update",
    "media.view",
    "media.upload",
    "media.delete",
    "shipping.view",
    "policies.view",
  ],

  order_manager: [
    "orders.view",
    "orders.update",
    "orders.cancel",
    "orders.refund",
    "customers.view",
    "customers.update",
    "inventory.view",
    "inventory.update",
  ],

  content_manager: [
    "homepage.view",
    "homepage.update",
    "promos.view",
    "promos.create",
    "promos.update",
    "promos.delete",
    "media.view",
    "media.upload",
    "media.delete",
    "products.view",
    "categories.view",
    "brands.view",
  ],

  customer_support: [
    "orders.view",
    "customers.view",
    "reviews.view",
    "reviews.moderate",
    "products.view",
  ],
};

// ─── admin_roles ──────────────────────────────────────────────────────────────

export const adminRoles = pgTable(
  "admin_roles",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex("idx_admin_roles_name").on(t.name)],
);

// ─── admin_permissions ────────────────────────────────────────────────────────
// Stores the flat granular permission strings per role.

export const adminPermissions = pgTable(
  "admin_permissions",
  {
    id: text("id").primaryKey(),
    roleId: text("role_id")
      .notNull()
      .references(() => adminRoles.id, { onDelete: "cascade" }),
    /** Granular permission string e.g. "products.create" */
    permission: text("permission").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index("idx_permissions_role").on(t.roleId),
    uniqueIndex("idx_permissions_role_perm").on(t.roleId, t.permission),
  ],
);

// ─── user_permission_grants ───────────────────────────────────────────────────
// Per-user overrides on top of their role (grant or deny individual permissions).

export const userPermissionGrants = pgTable(
  "user_permission_grants",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    permission: text("permission").notNull(),
    /** true = explicitly granted, false = explicitly denied */
    granted: boolean("granted").notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index("idx_user_grants_user").on(t.userId),
    uniqueIndex("idx_user_grants_user_perm").on(t.userId, t.permission),
  ],
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type AdminRole = typeof adminRoles.$inferSelect;
export type NewAdminRole = typeof adminRoles.$inferInsert;
export type AdminPermission = typeof adminPermissions.$inferSelect;
export type NewAdminPermission = typeof adminPermissions.$inferInsert;
export type UserPermissionGrant = typeof userPermissionGrants.$inferSelect;
export type NewUserPermissionGrant = typeof userPermissionGrants.$inferInsert;
