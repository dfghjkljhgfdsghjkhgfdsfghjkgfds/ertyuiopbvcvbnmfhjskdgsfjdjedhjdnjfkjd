/**
 * AUTH LIBRARY — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Server-only auth utilities:
 *   • Password hashing with bcryptjs
 *   • JWT access + refresh token signing/verifying with jose
 *   • HTTP-only cookie helpers (SameSite=Strict, Secure)
 *   • In-memory user store (replace with DB calls)
 *   • In-memory refresh token store (replace with DB)
 *   • Rate limiter (5 login attempts per IP per minute)
 *
 * NEVER import this file in client components — it runs server-side only.
 */

import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";

// ─── Config ───────────────────────────────────────────────────────────────────

const ACCESS_SECRET  = new TextEncoder().encode(
  process.env["JWT_ACCESS_SECRET"]  ?? "lm-access-secret-change-in-production-32chars",
);
const REFRESH_SECRET = new TextEncoder().encode(
  process.env["JWT_REFRESH_SECRET"] ?? "lm-refresh-secret-change-in-production-32chars",
);

const ACCESS_TTL  = 15 * 60;          // 15 minutes (seconds)
const REFRESH_TTL = 7 * 24 * 60 * 60; // 7 days (seconds)
const BCRYPT_ROUNDS = 12;

// ─── Types ────────────────────────────────────────────────────────────────────

export type User = {
  id:        string;
  name:      string;
  email:     string;
  /** bcrypt hash — never send to client */
  password:  string;
  createdAt: string;
};

export type PublicUser = Omit<User, "password">;

export type AuthTokens = {
  accessToken:  string;
  refreshToken: string;
};

export type JWTPayload = {
  sub:   string; // userId
  email: string;
  name:  string;
};

// ─── In-memory user store ─────────────────────────────────────────────────────
// Replace with real DB (e.g. Drizzle, Prisma) without changing the API.

const userStore = new Map<string, User>();

export function getUserByEmail(email: string): User | undefined {
  for (const u of userStore.values()) {
    if (u.email.toLowerCase() === email.toLowerCase()) return u;
  }
  return undefined;
}

export function getUserById(id: string): User | undefined {
  return userStore.get(id);
}

export function createUser(name: string, email: string, hashedPassword: string): User {
  const id   = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const user: User = {
    id,
    name,
    email: email.toLowerCase(),
    password: hashedPassword,
    createdAt: new Date().toISOString(),
  };
  userStore.set(id, user);
  return user;
}

// ─── In-memory refresh token store ───────────────────────────────────────────
// Stores single-use refresh tokens keyed by userId.
// Replace with DB table for multi-device support.

const refreshStore = new Map<string, string>(); // userId → hashedRefreshToken

export function storeRefreshToken(userId: string, token: string): void {
  refreshStore.set(userId, token);
}

export function consumeRefreshToken(userId: string, token: string): boolean {
  const stored = refreshStore.get(userId);
  if (!stored) return false;
  const valid = stored === token;
  if (valid) refreshStore.delete(userId); // single-use: delete after consumption
  return valid;
}

export function revokeRefreshToken(userId: string): void {
  refreshStore.delete(userId);
}

// ─── Password helpers ──────────────────────────────────────────────────────────

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// ─── JWT helpers ───────────────────────────────────────────────────────────────

export async function signAccessToken(payload: JWTPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL}s`)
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
      sub:   payload.sub as string,
      email: payload["email"] as string,
      name:  payload["name"]  as string,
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
  ].filter(Boolean).join("; ");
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
  ].filter(Boolean).join("; ");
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

type RateEntry = { count: number; resetAt: number };
const rateStore = new Map<string, RateEntry>();

export function checkRateLimit(ip: string): { allowed: boolean; remaining: number } {
  const now     = Date.now();
  const window  = 60_000; // 1 minute
  const max     = 5;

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
