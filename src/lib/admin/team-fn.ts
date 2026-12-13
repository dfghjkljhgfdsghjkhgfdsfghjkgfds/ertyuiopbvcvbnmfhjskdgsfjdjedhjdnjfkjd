/**
 * ADMIN TEAM & ROLES SERVER FUNCTIONS — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Staff accounts (users with an admin role) and the role → permission matrix.
 * Safe to import from route files; server-only modules are lazy-imported.
 *
 * Guard rails:
 *   • Only super admins can create/promote super admins.
 *   • Nobody can change their own role or deactivate themselves.
 *   • The last active super admin can never be demoted or deactivated.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const STAFF_ROLES = [
  "super_admin",
  "admin",
  "catalog_manager",
  "order_manager",
  "content_manager",
  "customer_support",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

const passwordSchema = z
  .string()
  .min(8, "At least 8 characters")
  .regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[0-9]/, "Include a number");

async function requireManage() {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, "admin_users.manage");
  return admin;
}

async function activeSuperAdminCount(excludeId?: string): Promise<number> {
  const { db } = await import("@/lib/db/client");
  const { users } = await import("@/lib/db/schema/users");
  const { and, eq, isNull, ne, sql } = await import("drizzle-orm");
  const conds = [eq(users.role, "super_admin"), eq(users.isActive, true), isNull(users.deletedAt)];
  if (excludeId) conds.push(ne(users.id, excludeId));
  const row = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(users)
    .where(and(...conds))
    .then((r) => r[0]);
  return row?.n ?? 0;
}

// ─── Staff list ───────────────────────────────────────────────────────────────

export const listStaff = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, "admin_users.view");

  const { db } = await import("@/lib/db/client");
  const { users } = await import("@/lib/db/schema/users");
  const { auditLogs } = await import("@/lib/db/schema/store");
  const { userPermissionGrants } = await import("@/lib/db/schema/roles");
  const { and, eq, isNull, inArray, desc, sql } = await import("drizzle-orm");

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(and(isNull(users.deletedAt), inArray(users.role, [...STAFF_ROLES])))
    .orderBy(desc(users.createdAt));

  const ids = rows.map((r) => r.id);
  const [logins, grants] = ids.length
    ? await Promise.all([
        db
          .select({ userId: auditLogs.userId, last: sql<string>`max(${auditLogs.createdAt})` })
          .from(auditLogs)
          .where(and(eq(auditLogs.action, "login"), inArray(auditLogs.userId, ids)))
          .groupBy(auditLogs.userId),
        db.select().from(userPermissionGrants).where(inArray(userPermissionGrants.userId, ids)),
      ])
    : [[], []];

  const lastLogin = new Map(logins.map((l) => [l.userId, l.last]));
  return {
    currentAdminId: admin.id,
    canManage: admin.permissions.includes("admin_users.manage"),
    isSuperAdmin: admin.role === "super_admin",
    staff: rows.map((r) => ({
      ...r,
      lastLoginAt: lastLogin.get(r.id) ?? null,
      overrides: grants
        .filter((g) => g.userId === r.id)
        .map((g) => ({ permission: g.permission, granted: g.granted })),
    })),
  };
});

// ─── Create staff ─────────────────────────────────────────────────────────────

export const createStaff = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: z.string().trim().min(2, "Name is required").max(100),
      email: z.string().trim().email("Enter a valid email"),
      password: passwordSchema,
      role: z.enum(STAFF_ROLES),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await requireManage();
    if (data.role === "super_admin" && admin.role !== "super_admin") {
      throw new Error("Only a super admin can create another super admin.");
    }
    const { dbGetUserByEmail, dbCreateUser } = await import("@/lib/db/repositories/users.repo");
    const { db } = await import("@/lib/db/client");
    const { users } = await import("@/lib/db/schema/users");
    const { eq } = await import("drizzle-orm");
    const { hashPassword } = await import("@/lib/auth");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    const existing = await dbGetUserByEmail(data.email);
    if (existing) {
      throw new Error(
        existing.role === "customer"
          ? "A customer account already uses this email. Use “Promote customer” instead."
          : "A staff account with this email already exists.",
      );
    }
    const created = await dbCreateUser(data.name, data.email, await hashPassword(data.password));
    await db.update(users).set({ role: data.role }).where(eq(users.id, created.id));
    await writeAuditLog({
      userId: admin.id,
      action: "create",
      resource: "admin_users",
      resourceId: created.id,
      newValue: { email: created.email, role: data.role },
    });
    return { success: true, id: created.id };
  });

// ─── Promote an existing customer account ────────────────────────────────────

export const promoteCustomer = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.string().trim().email(), role: z.enum(STAFF_ROLES) }))
  .handler(async ({ data }) => {
    const admin = await requireManage();
    if (data.role === "super_admin" && admin.role !== "super_admin") {
      throw new Error("Only a super admin can grant super admin.");
    }
    const { dbGetUserByEmail } = await import("@/lib/db/repositories/users.repo");
    const { dbUpdateAdminUserRole } = await import("@/lib/db/repositories/admin-users.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    const user = await dbGetUserByEmail(data.email);
    if (!user) throw new Error("No account found with that email.");
    if (user.role !== "customer") throw new Error("That account is already a staff member.");
    await dbUpdateAdminUserRole(user.id, data.role);
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "admin_users",
      resourceId: user.id,
      oldValue: { role: "customer" },
      newValue: { role: data.role },
    });
    return { success: true };
  });

// ─── Update staff (role / active / remove staff access) ──────────────────────

export const updateStaff = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string(),
      role: z.enum([...STAFF_ROLES, "customer"]).optional(),
      isActive: z.boolean().optional(),
      name: z.string().trim().min(2).max(100).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await requireManage();
    const { dbGetAdminUser, dbUpdateAdminUserRole, dbSetAdminUserActive } =
      await import("@/lib/db/repositories/admin-users.repo");
    const { dbUpdateUser, dbDeleteAllRefreshTokensForUser } =
      await import("@/lib/db/repositories/users.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    const target = await dbGetAdminUser(data.id);
    if (!target) throw new Error("User not found.");

    const changesRole = data.role !== undefined && data.role !== target.role;
    const deactivates = data.isActive === false && target.isActive;

    if (target.id === admin.id && (changesRole || deactivates)) {
      throw new Error("You can't change your own role or deactivate your own account.");
    }
    if (
      (target.role === "super_admin" || data.role === "super_admin") &&
      changesRole &&
      admin.role !== "super_admin"
    ) {
      throw new Error("Only a super admin can change super admin access.");
    }
    if (
      target.role === "super_admin" &&
      (deactivates || (changesRole && data.role !== "super_admin")) &&
      (await activeSuperAdminCount(target.id)) === 0
    ) {
      throw new Error("This is the last active super admin — promote someone else first.");
    }

    if (data.name && data.name !== target.name) await dbUpdateUser(target.id, { name: data.name });
    if (changesRole) await dbUpdateAdminUserRole(target.id, data.role!);
    if (data.isActive !== undefined && data.isActive !== target.isActive) {
      await dbSetAdminUserActive(target.id, data.isActive);
    }
    // Force a fresh login so the new role/status takes effect immediately.
    if (changesRole || deactivates) await dbDeleteAllRefreshTokensForUser(target.id);

    const { invalidateAdminSessionCache } = await import("@/lib/admin/auth.server");
    invalidateAdminSessionCache(target.id);
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "admin_users",
      resourceId: target.id,
      oldValue: { role: target.role, isActive: target.isActive },
      newValue: { role: data.role ?? target.role, isActive: data.isActive ?? target.isActive },
    });
    return { success: true };
  });

export const resetStaffPassword = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), password: passwordSchema }))
  .handler(async ({ data }) => {
    const admin = await requireManage();
    const { dbGetAdminUser } = await import("@/lib/db/repositories/admin-users.repo");
    const { dbUpdatePasswordHash, dbDeleteAllRefreshTokensForUser } =
      await import("@/lib/db/repositories/users.repo");
    const { hashPassword } = await import("@/lib/auth");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    const target = await dbGetAdminUser(data.id);
    if (!target) throw new Error("User not found.");
    if (target.role === "super_admin" && admin.role !== "super_admin") {
      throw new Error("Only a super admin can reset a super admin's password.");
    }
    await dbUpdatePasswordHash(target.id, await hashPassword(data.password));
    await dbDeleteAllRefreshTokensForUser(target.id);
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "admin_users",
      resourceId: target.id,
      newValue: { action: "password_reset" },
    });
    return { success: true };
  });

/** Per-user override on top of the role: grant, deny, or clear (inherit from role). */
export const setStaffPermissionOverride = createServerFn({ method: "POST" })
  .validator(
    z.object({
      userId: z.string(),
      permission: z.string(),
      mode: z.enum(["inherit", "grant", "deny"]),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await requireManage();
    const { ALL_PERMISSIONS } = await import("@/lib/db/schema/roles");
    if (!(ALL_PERMISSIONS as readonly string[]).includes(data.permission)) {
      throw new Error("Unknown permission.");
    }
    if (data.userId === admin.id) throw new Error("You can't change your own permissions.");
    const { dbSetUserPermissionGrant, dbRemoveUserPermissionGrant } =
      await import("@/lib/db/repositories/admin-users.repo");
    if (data.mode === "inherit") await dbRemoveUserPermissionGrant(data.userId, data.permission);
    else await dbSetUserPermissionGrant(data.userId, data.permission, data.mode === "grant");
    const { invalidateAdminSessionCache } = await import("@/lib/admin/auth.server");
    invalidateAdminSessionCache(data.userId);
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "user_permission_grants",
      resourceId: data.userId,
      newValue: { permission: data.permission, mode: data.mode },
    });
    return { success: true };
  });

// ─── Roles matrix ─────────────────────────────────────────────────────────────

export const getRolesMatrix = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, "admin_users.view");
  const { ensureDefaultRoles } = await import("@/lib/admin/roles-bootstrap.server");
  await ensureDefaultRoles();
  const { db } = await import("@/lib/db/client");
  const { adminRoles, adminPermissions, ALL_PERMISSIONS } = await import("@/lib/db/schema/roles");
  const { users } = await import("@/lib/db/schema/users");
  const { isNull, sql } = await import("drizzle-orm");

  const [roles, perms, counts] = await Promise.all([
    db.select().from(adminRoles),
    db.select().from(adminPermissions),
    db
      .select({ role: users.role, n: sql<number>`count(*)::int` })
      .from(users)
      .where(isNull(users.deletedAt))
      .groupBy(users.role),
  ]);
  const order = new Map<string, number>(STAFF_ROLES.map((r, i) => [r, i]));
  return {
    canManage: admin.permissions.includes("admin_users.manage"),
    allPermissions: [...ALL_PERMISSIONS],
    roles: roles
      .sort((a, b) => (order.get(a.name) ?? 99) - (order.get(b.name) ?? 99))
      .map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        members: counts.find((c) => c.role === r.name)?.n ?? 0,
        permissions: perms.filter((p) => p.roleId === r.id).map((p) => p.permission),
      })),
  };
});

export const saveRolePermissions = createServerFn({ method: "POST" })
  .validator(
    z.object({
      roleId: z.string(),
      permissions: z.array(z.string()),
      description: z.string().max(200).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await requireManage();
    const { db } = await import("@/lib/db/client");
    const { adminRoles, adminPermissions, ALL_PERMISSIONS } = await import("@/lib/db/schema/roles");
    const { eq } = await import("drizzle-orm");
    const role = await db
      .select()
      .from(adminRoles)
      .where(eq(adminRoles.id, data.roleId))
      .then((r) => r[0]);
    if (!role) throw new Error("Role not found.");
    if (role.name === "super_admin") throw new Error("Super admin always has every permission.");

    const valid = new Set<string>(ALL_PERMISSIONS);
    const perms = [...new Set(data.permissions)].filter((p) => valid.has(p));
    // Only super admins can hand out staff-management rights.
    if (perms.includes("admin_users.manage") && admin.role !== "super_admin") {
      throw new Error("Only a super admin can grant “Manage admin users”.");
    }

    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.delete(adminPermissions).where(eq(adminPermissions.roleId, role.id));
      if (perms.length) {
        await tx.insert(adminPermissions).values(
          perms.map((permission) => ({
            id: `perm_${role.name}_${permission.replace(/\./g, "_")}`,
            roleId: role.id,
            permission,
            createdAt: now,
          })),
        );
      }
      if (data.description !== undefined) {
        await tx
          .update(adminRoles)
          .set({ description: data.description, updatedAt: now })
          .where(eq(adminRoles.id, role.id));
      }
    });

    const { invalidateAdminSessionCache } = await import("@/lib/admin/auth.server");
    invalidateAdminSessionCache(); // every holder of this role
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "admin_roles",
      resourceId: role.id,
      newValue: { permissions: perms },
    });
    return { success: true };
  });
