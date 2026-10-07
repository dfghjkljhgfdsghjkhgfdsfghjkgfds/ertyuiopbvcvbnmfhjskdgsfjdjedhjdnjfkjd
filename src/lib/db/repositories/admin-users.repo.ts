<<<<<<< HEAD
// SHIM — canonical location moved to backend/repositories/admin-users/admin-users.repo.ts
export * from "@backend/repositories/admin-users/admin-users.repo";
=======
/**
 * ADMIN USERS REPOSITORY — LightMart
 * CRUD for admin user management. Only callable from admin server functions.
 */

import { eq, isNull, and, ne, sql, desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema/users";
import { adminRoles, adminPermissions, userPermissionGrants } from "@/lib/db/schema/roles";
import type { NewUserPermissionGrant } from "@/lib/db/schema/roles";
import type { UserRole } from "@/lib/auth";

function genId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ─── List admin users ─────────────────────────────────────────────────────────

export async function dbListAdminUsers(opts: { page: number; limit: number }) {
  const { page, limit } = opts;
  const offset = (page - 1) * limit;

  const adminRoleValues: UserRole[] = [
    "super_admin",
    "admin",
    "catalog_manager" as UserRole,
    "order_manager" as UserRole,
    "content_manager" as UserRole,
    "customer_support" as UserRole,
  ];

  const where = and(
    isNull(users.deletedAt),
    sql`${users.role} IN (${sql.join(
      adminRoleValues.map((r) => sql`${r}`),
      sql`, `,
    )})`,
  );

  const [rows, countRows] = await Promise.all([
    db.select().from(users).where(where).orderBy(desc(users.createdAt)).limit(limit).offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(where),
  ]);

  return { rows, total: countRows[0]?.count ?? 0 };
}

// ─── Get single admin user ────────────────────────────────────────────────────

export async function dbGetAdminUser(id: string) {
  return (
    db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .then(rows => rows[0]) ?? null
  );
}

// ─── Update admin user role ───────────────────────────────────────────────────

export async function dbUpdateAdminUserRole(id: string, role: UserRole) {
  const now = new Date().toISOString();
  await db.update(users).set({ role, updatedAt: now }).where(eq(users.id, id));
}

// ─── Deactivate / reactivate admin user ──────────────────────────────────────

export async function dbSetAdminUserActive(id: string, isActive: boolean) {
  const now = new Date().toISOString();
  await db.update(users).set({ isActive, updatedAt: now }).where(eq(users.id, id));
}

// ─── Per-user permission grants ───────────────────────────────────────────────

export async function dbGetUserGrantedPermissions(userId: string) {
  return db.select().from(userPermissionGrants).where(eq(userPermissionGrants.userId, userId));
}

export async function dbSetUserPermissionGrant(
  userId: string,
  permission: string,
  granted: boolean,
) {
  const id = genId("upg");
  const now = new Date().toISOString();
  const data: NewUserPermissionGrant = {
    id,
    userId,
    permission,
    granted,
    createdAt: now,
  };
  await db
    .insert(userPermissionGrants)
    .values(data)
    .onConflictDoUpdate({
      target: [userPermissionGrants.userId, userPermissionGrants.permission],
      set: { granted },
    });
}

export async function dbRemoveUserPermissionGrant(userId: string, permission: string) {
  await db
    .delete(userPermissionGrants)
    .where(
      and(eq(userPermissionGrants.userId, userId), eq(userPermissionGrants.permission, permission)),
    );
}

// ─── Role info ────────────────────────────────────────────────────────────────

export async function dbGetRoles() {
  return db.select().from(adminRoles);
}

export async function dbGetRolePermissions(roleId: string) {
  return db.select().from(adminPermissions).where(eq(adminPermissions.roleId, roleId));
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
