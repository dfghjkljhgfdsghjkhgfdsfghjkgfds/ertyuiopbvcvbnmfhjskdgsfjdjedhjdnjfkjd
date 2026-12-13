/**
 * ADMIN AUTH SERVER — ADS Wholesaler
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

import { getRequest, getRequestIP } from "@tanstack/react-start/server";
import { invalidateCache } from "@/lib/server-cache";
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
  try {
    // A database that skipped the seed has no roles — create the defaults first.
    const { ensureDefaultRoles } = await import("@/lib/admin/roles-bootstrap.server");
    await ensureDefaultRoles();
    // Role permissions (one joined query) and per-user overrides, in parallel.
    const [rolePerms, grants] = await Promise.all([
      db
        .select({ permission: adminPermissions.permission })
        .from(adminPermissions)
        .innerJoin(adminRoles, eq(adminPermissions.roleId, adminRoles.id))
        .where(eq(adminRoles.name, role)),
      db
        .select({
          permission: userPermissionGrants.permission,
          granted: userPermissionGrants.granted,
        })
        .from(userPermissionGrants)
        .where(eq(userPermissionGrants.userId, userId)),
    ]);

    const permSet = new Set<Permission>(rolePerms.map((r) => r.permission as Permission));
    for (const g of grants) {
      if (g.granted) permSet.add(g.permission as Permission);
      else permSet.delete(g.permission as Permission);
    }

    if (role === "super_admin") {
      ALL_PERMISSIONS.forEach((p) => permSet.add(p));
    }

    return Array.from(permSet);
  } catch (error) {
    console.error("Error resolving permissions:", error);
    // Return all permissions for super_admin if DB fails (fallback for dev)
    if (role === "super_admin") {
      return Array.from(ALL_PERMISSIONS);
    }
    return [];
  }
}

// ─── Session cache ────────────────────────────────────────────────────────────
// Every admin request needs the user + permissions. The DB is a remote pooler,
// so cache them briefly per process; staff/role changes clear the cache.

const SESSION_CACHE_MS = 30_000;
const sessionCache = new Map<string, { at: number; session: AdminSession }>();

/** Drop cached admin sessions (call after changing roles, permissions or staff). */
export function invalidateAdminSessionCache(userId?: string): void {
  if (userId) sessionCache.delete(userId);
  else sessionCache.clear();
}

// ─── getAdminSessionServer ────────────────────────────────────────────────────

export async function getAdminSessionServer(): Promise<AdminSession | null> {
  try {
    // Admin cookies are separate from storefront cookies; expired access
    // tokens are renewed from the refresh token (see session.server.ts).
    const { readSession } = await import("@/lib/session.server");
    const payload = await readSession("admin");
    if (!payload) return null;

    // Special handling for development admin user
    if (process.env["NODE_ENV"] === "development" && payload.sub === "dev_admin_001") {
      const cached = sessionCache.get(payload.sub);
      if (cached && Date.now() - cached.at < SESSION_CACHE_MS) return cached.session;

      const session: AdminSession = {
        id: "dev_admin_001",
        name: "Admin User",
        email: "admin@lightmart.com",
        role: "super_admin",
        avatarUrl: null,
        phone: null,
        createdAt: new Date().toISOString(),
        permissions: Array.from(ALL_PERMISSIONS),
      };
      sessionCache.set(payload.sub, { at: Date.now(), session });
      return session;
    }

    const cached = sessionCache.get(payload.sub);
    if (cached && Date.now() - cached.at < SESSION_CACHE_MS) return cached.session;

    try {
      const user = await dbGetUserById(payload.sub);
      // Role is re-checked from the DB so demoted staff lose access immediately.
      if (!user || !user.isActive || !isAdminRole(user.role)) {
        sessionCache.delete(payload.sub);
        return null;
      }

      const permissions = await resolvePermissions(user.id, user.role);
      const session: AdminSession = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        phone: user.phone,
        createdAt: user.createdAt,
        permissions,
      };
      sessionCache.set(user.id, { at: Date.now(), session });
      return session;
    } catch (dbError) {
      console.error("Database error in getAdminSessionServer:", dbError);
      // If DB fails, return null and user will be redirected to login
      return null;
    }
  } catch (error) {
    console.error("Session error:", error);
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
  // Admin writes are POST server functions: drop the storefront cache now and
  // again right after the write has had time to land, so the change shows up
  // immediately and a read racing the write can't re-cache old data.
  try {
    if (getRequest().method === "POST") {
      invalidateCache();
      setTimeout(() => invalidateCache(), 1500);
      setTimeout(() => invalidateCache(), 5000);
    }
  } catch {
    // no request context (scripts) — nothing to do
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

export { cookieBase } from "@/lib/session.server";

// ─── adminPinLoginImpl (TEMPORARY hardcoded PIN — dev only) ──────────────────

const TEMP_ADMIN_PIN = "9090";

export async function adminPinLoginImpl(data: {
  pin: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    return { success: false, error: "Too many attempts. Please wait 1 minute." };
  }
  if (process.env["NODE_ENV"] !== "development" || data.pin !== TEMP_ADMIN_PIN) {
    return { success: false, error: "Incorrect PIN." };
  }
  // Access-token cookie only: no DB refresh-token row, so this works offline.
  const { setCookie } = await import("@tanstack/react-start/server");
  const { signAccessToken, ACCESS_TTL } = await import("@/lib/auth");
  const { cookieBase } = await import("@/lib/session.server");
  const token = await signAccessToken({
    sub: "dev_admin_001",
    email: "admin@lightmart.com",
    name: "Admin User",
    role: "super_admin",
  });
  setCookie("lm_admin_access", token, { ...cookieBase, maxAge: ACCESS_TTL });
  return { success: true };
}

// ─── adminLoginImpl ───────────────────────────────────────────────────────────

export async function adminLoginImpl(data: {
  email: string;
  password: string;
}): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const { email, password } = data;
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";

  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    // Try to write audit log but don't block on failure
    writeAuditLog({
      userId: null,
      action: "login_failed",
      resource: "auth",
      newValue: { email, ip, reason: "rate_limited" },
      ipAddress: ip,
    }).catch((err) => console.error("Failed to write audit log:", err));
    
    return { success: false, error: "Too many login attempts. Please wait 1 minute." };
  }

  // ─── Development hardcoded admin (REMOVE IN PRODUCTION!) ───────────────────
  const DEVELOPMENT_ADMIN = {
    email: "admin@lightmart.com",
    password: "Admin@123456",
  };

  // If development admin credentials match, create a session
  if (
    process.env["NODE_ENV"] === "development" &&
    email === DEVELOPMENT_ADMIN.email &&
    password === DEVELOPMENT_ADMIN.password
  ) {
    const devUser = {
      id: "dev_admin_001",
      name: "Admin User",
      email: DEVELOPMENT_ADMIN.email,
      passwordHash: "$2a$12$dev",
      role: "super_admin" as const,
      isActive: true,
      avatarUrl: null,
      phone: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    };

    const { startSession } = await import("@/lib/session.server");
    await startSession("admin", devUser);

    // Try to write audit log but don't block on failure
    writeAuditLog({
      userId: devUser.id,
      action: "login",
      resource: "auth",
      resourceId: devUser.id,
      ipAddress: ip,
    }).catch((err) => console.error("Failed to write audit log:", err));

    return { success: true, user: toPublicUser(devUser) };
  }

  // ─── Try database user ───────────────────────────────────────────────────

  try {
    const user = await dbGetUserByEmail(email);
    const dummyHash = "$2a$12$invalidhashplaceholderXXXXXXXXXXXXXXXXXXXX";
    const valid = user
      ? await verifyPassword(password, user.passwordHash)
      : await bcrypt.compare(password, dummyHash).then(() => false);

    if (!user || !valid || !isAdminRole(user.role)) {
      writeAuditLog({
        userId: null,
        action: "login_failed",
        resource: "auth",
        newValue: { email, ip },
        ipAddress: ip,
      }).catch((err) => console.error("Failed to write audit log:", err));
      
      return { success: false, error: "Invalid credentials or insufficient permissions." };
    }

    if (!user.isActive) {
      return { success: false, error: "Your account has been deactivated." };
    }

    const { startSession } = await import("@/lib/session.server");
    await startSession("admin", user);

    writeAuditLog({
      userId: user.id,
      action: "login",
      resource: "auth",
      resourceId: user.id,
      ipAddress: ip,
    }).catch((err) => console.error("Failed to write audit log:", err));

    return { success: true, user: toPublicUser(user) };
  } catch (error) {
    console.error("Database error during login:", error);
    return { success: false, error: "Database connection failed. Please try again." };
  }
}

// ─── adminLogoutImpl ──────────────────────────────────────────────────────────

export async function adminLogoutImpl(): Promise<{ success: true }> {
  const { endSession } = await import("@/lib/session.server");
  const userId = await endSession("admin");
  if (userId) {
    await writeAuditLog({ userId, action: "logout", resource: "auth", resourceId: userId });
  }
  return { success: true };
}
