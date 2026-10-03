/**
 * AUTH IMPLEMENTATION — LightMart (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 * Pure implementation functions — never import this from route files.
 * Only imported dynamically from auth-server.ts createServerFn handlers.
 */

import { getCookie, setCookie, deleteCookie, getRequestIP } from "@tanstack/react-start/server";
import bcrypt from "bcryptjs";

import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  checkRateLimit,
  toPublicUser,
  ACCESS_TTL,
  REFRESH_TTL,
} from "@/lib/auth";
import type { PublicUser } from "@/lib/auth";
import {
  dbGetUserByEmail,
  dbGetUserById,
  dbCreateUser,
  dbUpdateUser,
  dbUpdatePasswordHash,
  dbStoreRefreshToken,
  dbDeleteRefreshToken,
  dbDeleteAllRefreshTokensForUser,
} from "@/lib/db/repositories/users.repo";
import { writeAuditLog } from "@/lib/db/repositories/audit.repo";

// ─── Cookie config ────────────────────────────────────────────────────────────

const IS_PROD = process.env["NODE_ENV"] === "production";

const cookieBase = {
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/",
  secure: IS_PROD,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function issueTokens(userId: string, email: string, name: string, role: PublicUser["role"]) {
  const accessToken = await signAccessToken({ sub: userId, email, name, role });
  const refreshToken = await signRefreshToken(userId);

  const tokenHash = await bcrypt.hash(refreshToken, 10);
  const expiresAt = new Date(Date.now() + REFRESH_TTL * 1000).toISOString();
  await dbStoreRefreshToken(userId, tokenHash, expiresAt);

  setCookie("lm_access", accessToken, { ...cookieBase, maxAge: ACCESS_TTL });
  setCookie("lm_refresh", refreshToken, { ...cookieBase, maxAge: REFRESH_TTL });

  return { accessToken, refreshToken };
}

async function matchRefreshToken(rawToken: string, userId: string): Promise<boolean> {
  const { db } = await import("@/lib/db/client");
  const { refreshTokens } = await import("@/lib/db/schema/index");
  const { eq } = await import("drizzle-orm");

  const allTokens = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.userId, userId));

  for (const t of allTokens) {
    if (await bcrypt.compare(rawToken, t.tokenHash)) {
      await dbDeleteRefreshToken(t.tokenHash);
      return true;
    }
  }
  return false;
}

// ─── registerImpl ─────────────────────────────────────────────────────────────

export async function registerImpl(data: {
  name: string;
  email: string;
  password: string;
}): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const { name, email, password } = data;

  const existing = await dbGetUserByEmail(email);
  if (existing) {
    return { success: false, error: "An account with this email already exists." };
  }

  const passwordHash = await hashPassword(password);
  const user = await dbCreateUser(name, email, passwordHash, "customer");

  await issueTokens(user.id, user.email, user.name, user.role);

  await writeAuditLog({
    userId: user.id,
    action: "create",
    resource: "users",
    resourceId: user.id,
    newValue: { id: user.id, email: user.email, role: user.role },
  });

  return { success: true, user: toPublicUser(user) };
}

// ─── loginImpl ────────────────────────────────────────────────────────────────

export async function loginImpl(data: {
  email: string;
  password: string;
}): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const { email, password } = data;

  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    return {
      success: false,
      error: "Too many login attempts. Please wait 1 minute and try again.",
    };
  }

  const user = await dbGetUserByEmail(email);

  const dummyHash = "$2a$12$invalidhashplaceholderXXXXXXXXXXXXXXXXXXXX";
  const valid = user
    ? await verifyPassword(password, user.passwordHash)
    : await bcrypt.compare(password, dummyHash).then(() => false);

  if (!user || !valid) {
    await writeAuditLog({
      userId: null,
      action: "login_failed",
      resource: "auth",
      newValue: { email, ip },
      ipAddress: ip,
    });
    return { success: false, error: "Invalid email or password." };
  }

  if (!user.isActive) {
    return {
      success: false,
      error: "Your account has been deactivated. Please contact support.",
    };
  }

  await issueTokens(user.id, user.email, user.name, user.role);

  await writeAuditLog({
    userId: user.id,
    action: "login",
    resource: "auth",
    resourceId: user.id,
    ipAddress: ip,
  });

  return { success: true, user: toPublicUser(user) };
}

// ─── logoutImpl ───────────────────────────────────────────────────────────────

export async function logoutImpl(): Promise<{ success: true }> {
  const refreshToken = getCookie("lm_refresh");

  if (refreshToken) {
    const userId = await verifyRefreshToken(refreshToken);
    if (userId) {
      await matchRefreshToken(refreshToken, userId);
    }
  }

  const accessToken = getCookie("lm_access");
  if (accessToken) {
    const payload = await verifyAccessToken(accessToken);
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

// ─── getSessionImpl ───────────────────────────────────────────────────────────

export async function getSessionImpl(): Promise<{ user: PublicUser } | { user: null }> {
  const accessToken = getCookie("lm_access");
  if (!accessToken) return { user: null };

  const payload = await verifyAccessToken(accessToken);
  if (!payload) return { user: null };

  const user = await dbGetUserById(payload.sub);
  if (!user || !user.isActive) return { user: null };

  return { user: toPublicUser(user) };
}

// ─── refreshSessionImpl ───────────────────────────────────────────────────────

export async function refreshSessionImpl(): Promise<
  { success: true; user: PublicUser } | { success: false }
> {
  const refreshToken = getCookie("lm_refresh");
  if (!refreshToken) return { success: false };

  const userId = await verifyRefreshToken(refreshToken);
  if (!userId) return { success: false };

  const matched = await matchRefreshToken(refreshToken, userId);
  if (!matched) return { success: false };

  const user = await dbGetUserById(userId);
  if (!user || !user.isActive) return { success: false };

  await issueTokens(user.id, user.email, user.name, user.role);

  return { success: true, user: toPublicUser(user) };
}

// ─── updateProfileImpl ────────────────────────────────────────────────────────

export async function updateProfileImpl(data: {
  name: string;
  email: string;
}): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const accessToken = getCookie("lm_access");
  if (!accessToken) return { success: false, error: "Not authenticated." };

  const payload = await verifyAccessToken(accessToken);
  if (!payload) return { success: false, error: "Session expired." };

  const user = await dbGetUserById(payload.sub);
  if (!user) return { success: false, error: "User not found." };

  const existing = await dbGetUserByEmail(data.email);
  if (existing && existing.id !== user.id) {
    return { success: false, error: "Email is already in use." };
  }

  const updated = await dbUpdateUser(user.id, {
    name: data.name,
    email: data.email.toLowerCase(),
  });
  if (!updated) return { success: false, error: "Failed to update profile." };

  await writeAuditLog({
    userId: user.id,
    action: "update",
    resource: "users",
    resourceId: user.id,
    oldValue: { name: user.name, email: user.email },
    newValue: { name: data.name, email: data.email },
  });

  return { success: true, user: toPublicUser(updated) };
}

// ─── changePasswordImpl ───────────────────────────────────────────────────────

export async function changePasswordImpl(data: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  const accessToken = getCookie("lm_access");
  if (!accessToken) return { success: false, error: "Not authenticated." };

  const payload = await verifyAccessToken(accessToken);
  if (!payload) return { success: false, error: "Session expired." };

  const user = await dbGetUserById(payload.sub);
  if (!user) return { success: false, error: "User not found." };

  const currentValid = await verifyPassword(data.currentPassword, user.passwordHash);
  if (!currentValid) return { success: false, error: "Current password is incorrect." };

  const newHash = await hashPassword(data.newPassword);
  await dbUpdatePasswordHash(user.id, newHash);

  await writeAuditLog({
    userId: user.id,
    action: "update",
    resource: "auth",
    resourceId: user.id,
    newValue: { action: "password_changed" },
  });

  await dbDeleteAllRefreshTokensForUser(user.id);

  return { success: true };
}
