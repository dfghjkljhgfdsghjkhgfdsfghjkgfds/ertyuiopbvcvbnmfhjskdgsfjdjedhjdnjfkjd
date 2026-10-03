/**
 * ADMIN AUTH SERVER — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Pure server-side implementation functions.
 * NEVER import this file directly from route files or client components.
 * Route files must import from:
 *   @/lib/admin/session    → getAdminSessionFn
 *   @/lib/admin/login-fn   → adminLogin
 *   @/lib/admin/logout-fn  → adminLogout
 *
 * Server functions in those files lazy-import THIS file, which keeps
 * @tanstack/react-start/server out of the client bundle.
 */

import { getCookie, getRequestIP, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

import {
  verifyAccessToken,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  checkRateLimit,
  toPublicUser,
  ACCESS_TTL,
  REFRESH_TTL,
} from "@/lib/auth";
import type { PublicUser } from "@/lib/auth";
import {
  dbGetUserById,
  dbGetUserByEmail,
  dbStoreRefreshToken,
} from "@/lib/db/repositories/users.repo";
import { writeAuditLog } from "@/lib/db/repositories/audit.repo";
import { db } from "@/lib/db/client";
import {
  adminPermissions,
  adminRoles,
  userPermissionGrants,
  ALL_PERMISSIONS,
} from "@/lib/db/schema/roles";
import type { Permission } from "@/lib/db/schema/roles";
import { isAdminRole, type AdminSession } from "./auth-types";

// ─── Permission resolution ────────────────────────────────────────────────────

async function resolvePermissions(userId: string, role: string): Promise<Permission[]> {
  const roleRow = await db
    .select({ id: adminRoles.id })
    .from(adminRoles)
    .where(eq(adminRoles.name, role))
    .get();

  const rolePerms: Permission[] = [];
  if (roleRow) {
    const rows = await db
      .select({ permission: adminPermissions.permission })
      .from(adminPermissions)
      .where(eq(adminPermissions.roleId, roleRow.id));
    for (const r of rows) rolePerms.push(r.permission as Permission);
  }

  const grants = await db
    .select({
      permission: userPermissionGrants.permission,
      granted: userPermissionGrants.granted,
    })
    .from(userPermissionGrants)
    .where(eq(userPermissionGrants.userId, userId));

  const permSet = new Set<Permission>(rolePerms);
  for (const g of grants) {
    if (g.granted) {
      permSet.add(g.permission as Permission);
    } else {
      permSet.delete(g.permission as Permission);
    }
  }

  if (role === "super_admin") {
    ALL_PERMISSIONS.forEach((p) => permSet.add(p));
  }

  return Array.from(permSet);
}

// ─── getAdminSessionServer ────────────────────────────────────────────────────

export async function getAdminSessionServer(): Promise<AdminSession | null> {
  try {
    const token = getCookie("lm_access");
    if (!token) return null;

    const payload = await verifyAccessToken(token);
    if (!payload) return null;
    if (!isAdminRole(payload.role)) return null;

    const user = await dbGetUserById(payload.sub);
    if (!user || !user.isActive) return null;

    const permissions = await resolvePermissions(user.id, user.role);

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
      createdAt: user.createdAt,
      permissions,
    };
  } catch {
    return null;
  }
}

// ─── Error class ──────────────────────────────────────────────────────────────

export class AdminAuthError extends Error {
  constructor(
    public readonly code: "UNAUTHENTICATED" | "FORBIDDEN",
    message: string,
  ) {
    super(message);
    this.name = "AdminAuthError";
  }
}

// ─── requireAdmin ─────────────────────────────────────────────────────────────

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSessionServer();
  if (!session) {
    throw new AdminAuthError("UNAUTHENTICATED", "Authentication required.");
  }
  return session;
}

// ─── requirePermission ────────────────────────────────────────────────────────

export async function requirePermission(
  admin: AdminSession,
  permission: Permission,
): Promise<void> {
  if (!admin.permissions.includes(permission)) {
    const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
    await writeAuditLog({
      userId: admin.id,
      action: "delete",
      resource: "auth",
      resourceId: admin.id,
      newValue: { attemptedPermission: permission, denied: true },
      ipAddress: ip,
    });
    throw new AdminAuthError("FORBIDDEN", `Missing permission: ${permission}`);
  }
}

// ─── hasPermission ────────────────────────────────────────────────────────────

export function hasPermission(admin: AdminSession, permission: Permission): boolean {
  return admin.permissions.includes(permission);
}

// ─── Cookie config (shared) ───────────────────────────────────────────────────

const IS_PROD = process.env["NODE_ENV"] === "production";
export const cookieBase = {
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/",
  secure: IS_PROD,
};

// ─── adminLoginImpl ───────────────────────────────────────────────────────────

export async function adminLoginImpl(data: {
  email: string;
  password: string;
}): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const { email, password } = data;
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";

  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    await writeAuditLog({
      userId: null,
      action: "login_failed",
      resource: "auth",
      newValue: { email, ip, reason: "rate_limited" },
      ipAddress: ip,
    });
    return { success: false, error: "Too many login attempts. Please wait 1 minute." };
  }

  const user = await dbGetUserByEmail(email);
  const dummyHash = "$2a$12$invalidhashplaceholderXXXXXXXXXXXXXXXXXXXX";
  const valid = user
    ? await verifyPassword(password, user.passwordHash)
    : await bcrypt.compare(password, dummyHash).then(() => false);

  if (!user || !valid || !isAdminRole(user.role)) {
    await writeAuditLog({
      userId: null,
      action: "login_failed",
      resource: "auth",
      newValue: { email, ip },
      ipAddress: ip,
    });
    return { success: false, error: "Invalid credentials or insufficient permissions." };
  }

  if (!user.isActive) {
    return { success: false, error: "Your account has been deactivated." };
  }

  const accessToken = await signAccessToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
  const refreshToken = await signRefreshToken(user.id);
  const tokenHash = await bcrypt.hash(refreshToken, 10);
  const expiresAt = new Date(Date.now() + REFRESH_TTL * 1000).toISOString();
  await dbStoreRefreshToken(user.id, tokenHash, expiresAt);

  setCookie("lm_access", accessToken, { ...cookieBase, maxAge: ACCESS_TTL });
  setCookie("lm_refresh", refreshToken, { ...cookieBase, maxAge: REFRESH_TTL });

  await writeAuditLog({
    userId: user.id,
    action: "login",
    resource: "auth",
    resourceId: user.id,
    ipAddress: ip,
  });

  return { success: true, user: toPublicUser(user) };
}

// ─── adminLogoutImpl ──────────────────────────────────────────────────────────

export async function adminLogoutImpl(): Promise<{ success: true }> {
  const token = getCookie("lm_access");
  if (token) {
    const payload = await verifyAccessToken(token);
    if (payload) {
      await writeAuditLog({
        userId: payload.sub,
        action: "logout",
        resource: "auth",
        resourceId: payload.sub,
      });
    }
  }
  deleteCookie("lm_access", cookieBase);
  deleteCookie("lm_refresh", cookieBase);
  return { success: true };
}
