/**
 * SESSION COOKIES — ADS Wholesaler (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 * Customers and admin staff have separate cookie pairs, so signing in to the
 * storefront never logs you out of the admin panel (and vice versa).
 *
 *   customer: lm_access / lm_refresh
 *   admin:    lm_admin_access / lm_admin_refresh
 *
 * Access tokens are short-lived (15 min). readSession() transparently issues a
 * new one from the 7-day refresh token, provided that refresh token is still
 * on record (logout and password changes delete it).
 */

import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import {
  ACCESS_TTL,
  REFRESH_TTL,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  type JWTPayload,
} from "@/lib/auth";

export type SessionKind = "customer" | "admin";

const NAMES: Record<SessionKind, { access: string; refresh: string }> = {
  customer: { access: "lm_access", refresh: "lm_refresh" },
  admin: { access: "lm_admin_access", refresh: "lm_admin_refresh" },
};

const IS_PROD = process.env["NODE_ENV"] === "production";

export const cookieBase = {
  httpOnly: true,
  // "lax" keeps the session when arriving from an external link (e.g. an email);
  // server functions are POST-only and CSRF-protected, so "strict" isn't needed.
  sameSite: "lax" as const,
  path: "/",
  secure: IS_PROD,
};

/** Issue a fresh access + refresh token pair and store the refresh token hash. */
export async function startSession(
  kind: SessionKind,
  user: { id: string; email: string; name: string; role: JWTPayload["role"] },
): Promise<void> {
  const accessToken = await signAccessToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
  const refreshToken = await signRefreshToken(user.id);
  if (process.env["USE_DB"] !== "false") {
    const { dbStoreRefreshToken } = await import("@/lib/db/repositories/users.repo");
    const expiresAt = new Date(Date.now() + REFRESH_TTL * 1000).toISOString();
    await dbStoreRefreshToken(user.id, await bcrypt.hash(refreshToken, 10), expiresAt);
  }
  setCookie(NAMES[kind].access, accessToken, { ...cookieBase, maxAge: ACCESS_TTL });
  setCookie(NAMES[kind].refresh, refreshToken, { ...cookieBase, maxAge: REFRESH_TTL });
}

/** Find the stored row for a raw refresh token (bcrypt hashes can't be looked up directly). */
async function findRefreshRow(userId: string, raw: string) {
  const { db } = await import("@/lib/db/client");
  const { refreshTokens } = await import("@/lib/db/schema/users");
  const rows = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));
  const now = new Date().toISOString();
  for (const row of rows) {
    if (row.expiresAt < now) continue;
    if (await bcrypt.compare(raw, row.tokenHash)) return row;
  }
  return null;
}

/**
 * Current session for `kind`, refreshing an expired access token when the
 * refresh token is still valid. Returns null when signed out.
 */
export async function readSession(kind: SessionKind): Promise<JWTPayload | null> {
  const names = NAMES[kind];
  const access = getCookie(names.access);
  if (access) {
    const payload = await verifyAccessToken(access);
    if (payload) return payload;
  }

  const refresh = getCookie(names.refresh);
  if (!refresh) return null;
  const userId = await verifyRefreshToken(refresh);
  if (!userId) return null;
  if (process.env["USE_DB"] === "false") {
    const { getLocalUserById } = await import("@/lib/auth-local.server");
    const user = getLocalUserById(userId);
    if (!user || !user.isActive) return null;
    const payload: JWTPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
    setCookie(names.access, await signAccessToken(payload), { ...cookieBase, maxAge: ACCESS_TTL });
    return payload;
  }
  if (!(await findRefreshRow(userId, refresh))) return null;

  const { dbGetUserById } = await import("@/lib/db/repositories/users.repo");
  const user = await dbGetUserById(userId);
  if (!user || !user.isActive) return null;

  const payload: JWTPayload = { sub: user.id, email: user.email, name: user.name, role: user.role };
  setCookie(names.access, await signAccessToken(payload), { ...cookieBase, maxAge: ACCESS_TTL });
  return payload;
}

/** Sign out: revoke the refresh token and clear both cookies. */
export async function endSession(kind: SessionKind): Promise<string | null> {
  const names = NAMES[kind];
  const refresh = getCookie(names.refresh);
  let userId: string | null = null;
  if (refresh) {
    userId = await verifyRefreshToken(refresh);
    if (userId && process.env["USE_DB"] !== "false") {
      const row = await findRefreshRow(userId, refresh);
      if (row) {
        const { dbDeleteRefreshToken } = await import("@/lib/db/repositories/users.repo");
        await dbDeleteRefreshToken(row.tokenHash);
      }
    }
  }
  if (!userId) {
    const access = getCookie(names.access);
    userId = access ? ((await verifyAccessToken(access))?.sub ?? null) : null;
  }
  deleteCookie(names.access, cookieBase);
  deleteCookie(names.refresh, cookieBase);
  return userId;
}
