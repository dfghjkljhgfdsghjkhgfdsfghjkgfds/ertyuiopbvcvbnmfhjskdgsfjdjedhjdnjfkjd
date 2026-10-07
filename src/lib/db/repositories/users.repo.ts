<<<<<<< HEAD
// SHIM — canonical location moved to backend/repositories/users/users.repo.ts
export * from "@backend/repositories/users/users.repo";
=======
/**
 * USERS REPOSITORY — LightMart
 * DB-backed replacement for the in-memory userStore and refreshStore in auth.ts
 */

import { eq, isNull, and, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, refreshTokens } from "@/lib/db/schema/index";
import type { NewUser, NewRefreshToken } from "@/lib/db/schema/index";

// ─── ID generator ─────────────────────────────────────────────────────────────

export function generateUserId(): string {
  const ts = Date.now();
  const rnd = Math.random().toString(36).slice(2, 8);
  return `usr_${ts}_${rnd}`;
}

export function generateTokenId(): string {
  const ts = Date.now();
  const rnd = Math.random().toString(36).slice(2, 10);
  return `tok_${ts}_${rnd}`;
}

// ─── User CRUD ────────────────────────────────────────────────────────────────

export async function dbGetUserById(id: string) {
  const row = await db
    .select()
    .from(users)
    .where(and(eq(users.id, id), isNull(users.deletedAt)))
    .then(rows => rows[0]);
  return row ?? null;
}

export async function dbGetUserByEmail(email: string) {
  const row = await db
    .select()
    .from(users)
    .where(and(eq(users.email, email.toLowerCase()), isNull(users.deletedAt)))
    .then(rows => rows[0]);
  return row ?? null;
}

export async function dbCreateUser(
  name: string,
  email: string,
  passwordHash: string,
  role: "customer" | "admin" | "editor" | "viewer" | "super_admin" = "customer",
) {
  const now = new Date().toISOString();
  const id = generateUserId();
  const data: NewUser = {
    id,
    name,
    email: email.toLowerCase(),
    passwordHash,
    role,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(users).values(data);
  const created = await dbGetUserById(id);
  if (!created) throw new Error("Failed to create user");
  return created;
}

export async function dbUpdateUser(
  id: string,
  patch: Partial<Pick<NewUser, "name" | "email" | "phone" | "avatarUrl" | "isActive">>,
) {
  const now = new Date().toISOString();
  await db
    .update(users)
    .set({ ...patch, updatedAt: now })
    .where(eq(users.id, id));
  return dbGetUserById(id);
}

export async function dbUpdatePasswordHash(id: string, passwordHash: string) {
  const now = new Date().toISOString();
  await db.update(users).set({ passwordHash, updatedAt: now }).where(eq(users.id, id));
}

export async function dbSoftDeleteUser(id: string) {
  const now = new Date().toISOString();
  await db.update(users).set({ deletedAt: now, updatedAt: now }).where(eq(users.id, id));
}

// ─── Refresh token CRUD ───────────────────────────────────────────────────────

export async function dbStoreRefreshToken(
  userId: string,
  tokenHash: string,
  expiresAt: string,
  deviceInfo?: string,
) {
  const id = generateTokenId();
  const now = new Date().toISOString();
  const data: NewRefreshToken = {
    id,
    userId,
    tokenHash,
    expiresAt,
    deviceInfo: deviceInfo ?? null,
    createdAt: now,
  };
  await db.insert(refreshTokens).values(data);
  return id;
}

export async function dbGetRefreshTokenByHash(tokenHash: string) {
  const row = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, tokenHash))
    .then(rows => rows[0]);
  return row ?? null;
}

export async function dbDeleteRefreshToken(tokenHash: string) {
  await db.delete(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash));
}

export async function dbDeleteAllRefreshTokensForUser(userId: string) {
  await db.delete(refreshTokens).where(eq(refreshTokens.userId, userId));
}

export async function dbPruneExpiredRefreshTokens() {
  const now = new Date().toISOString();
  // Delete tokens whose expiry is in the past.
  // SQLite text comparison of ISO 8601 strings works correctly.
  await db.delete(refreshTokens).where(sql`${refreshTokens.expiresAt} < ${now}`);
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
