/**
 * AUTH LIBRARY — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Server-only auth utilities:
 *   • Password hashing with bcryptjs
 *   • JWT access + refresh token signing/verifying with jose
 *   • HTTP-only cookie helpers (SameSite=Strict, Secure)
 *   • Rate limiter (5 login attempts per IP per minute)
 *
 * User storage and refresh token storage have been moved to the DB layer:
 *   src/lib/db/repositories/users.repo.ts
 *
 * NEVER import this file in client components — it runs server-side only.
 */

import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";

// ─── Config ───────────────────────────────────────────────────────────────────

const ACCESS_SECRET = new TextEncoder().encode(
  process.env["JWT_ACCESS_SECRET"] ?? "lm-access-secret-change-in-production-32chars",
);
const REFRESH_SECRET = new TextEncoder().encode(
  process.env["JWT_REFRESH_SECRET"] ?? "lm-refresh-secret-change-in-production-32chars",
);

export const ACCESS_TTL = 15 * 60; // 15 minutes (seconds)
export const REFRESH_TTL = 7 * 24 * 60 * 60; // 7 days (seconds)
const BCRYPT_ROUNDS = 12;

// ─── Types ────────────────────────────────────────────────────────────────────

/** Role values — must stay in sync with users DB schema enum */
export type UserRole =
  | "customer"
  | "admin"
  | "editor"
  | "viewer"
  | "super_admin"
  | "catalog_manager"
  | "order_manager"
  | "content_manager"
  | "customer_support";

/** Full user record shape (matches DB users row, minus internal fields) */
export type User = {
  id: string;
  name: string;
  email: string;
  /** bcrypt hash — never send to client */
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  avatarUrl: string | null;
  phone: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  businessStatus?: "pending" | "approved" | "rejected";
  createdAt: string;
  updatedAt: string;
};

/** Safe user shape for client — no password hash */
export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  phone: string | null;
  gender: string | null;
  /** YYYY-MM-DD */
  dateOfBirth: string | null;
  /** Wholesale approval — prices and checkout need "approved" */
  businessStatus?: "pending" | "approved" | "rejected";
  createdAt: string;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

export type JWTPayload = {
  sub: string; // userId
  email: string;
  name: string;
  role: UserRole; // included for admin route guards
};

// ─── Password helpers ──────────────────────────────────────────────────────────

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// ─── JWT helpers ───────────────────────────────────────────────────────────────

export async function signAccessToken(payload: JWTPayload, ttlSeconds: number = ACCESS_TTL): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(ACCESS_SECRET);
}

export async function signRefreshToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TTL}s`)
    .sign(REFRESH_SECRET);
}

export async function verifyAccessToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, ACCESS_SECRET);
    return {
      sub: payload.sub as string,
      email: payload["email"] as string,
      name: payload["name"] as string,
      role: (payload["role"] as UserRole) ?? "customer",
    };
  } catch {
    return null;
  }
}

export async function verifyRefreshToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, REFRESH_SECRET);
    return payload.sub as string;
  } catch {
    return null;
  }
}

// ─── Cookie helpers ────────────────────────────────────────────────────────────

const IS_PROD = process.env["NODE_ENV"] === "production";

/** Build Set-Cookie header value for the access token */
export function accessCookie(token: string): string {
  return [
    `lm_access=${token}`,
    `Max-Age=${ACCESS_TTL}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    IS_PROD ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

/** Build Set-Cookie header value for the refresh token */
export function refreshCookie(token: string): string {
  return [
    `lm_refresh=${token}`,
    `Max-Age=${REFRESH_TTL}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    IS_PROD ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

/** Clear both auth cookies (logout) */
export function clearAuthCookies(): string[] {
  return [
    "lm_access=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict",
    "lm_refresh=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict",
  ];
}

/** Parse a cookie string into a key→value map */
export function parseCookies(cookieHeader: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k) out[k.trim()] = rest.join("=").trim();
  }
  return out;
}

// ─── Rate limiter (5 attempts per IP per minute) ──────────────────────────────
// In-memory store is acceptable for dev. For production, migrate to DB-backed
// rate limiting (store rate counters in store_settings or a dedicated table).

type RateEntry = { count: number; resetAt: number };
const rateStore = new Map<string, RateEntry>();

export function checkRateLimit(ip: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const window = 60_000; // 1 minute
  const max = 5;

  const entry = rateStore.get(ip);

  if (!entry || now > entry.resetAt) {
    rateStore.set(ip, { count: 1, resetAt: now + window });
    return { allowed: true, remaining: max - 1 };
  }

  if (entry.count >= max) {
    return { allowed: false, remaining: 0 };
  }

  entry.count++;
  return { allowed: true, remaining: max - entry.count };
}

// ─── toPublicUser helper ───────────────────────────────────────────────────────

/** Strip sensitive fields from a DB user row to produce a PublicUser. */
export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    gender: user.gender ?? null,
    dateOfBirth: user.dateOfBirth ?? null,
    businessStatus: user.businessStatus ?? "approved",
    createdAt: user.createdAt,
  };
}
