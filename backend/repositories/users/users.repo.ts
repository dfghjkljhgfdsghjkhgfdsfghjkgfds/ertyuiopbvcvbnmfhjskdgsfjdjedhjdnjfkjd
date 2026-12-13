/**
 * USERS REPOSITORY — ADS Wholesaler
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

/** Session checks look the user up on every request — keep it briefly in memory. */
export async function dbGetUserById(id: string) {
  const { cached, TTL } = await import("@/lib/server-cache");
  return cached(`user:${id}`, TTL.session, () => loadUserById(id));
}

async function loadUserById(id: string) {
  try {
    const row = await db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .then((rows) => rows[0]);
    return row ?? null;
  } catch (error) {
    console.error(
      "[dbGetUserById] Database query failed:",
      error instanceof Error ? error.message : error,
    );
    // Return null when database is unavailable (USE_DB=false)
    return null;
  }
}

export async function dbGetUserByEmail(email: string) {
  try {
    const row = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email.toLowerCase()), isNull(users.deletedAt)))
      .then((rows) => rows[0]);
    return row ?? null;
  } catch (error) {
    console.error(
      "[dbGetUserByEmail] Database query failed:",
      error instanceof Error ? error.message : error,
    );
    // Return null when database is unavailable (USE_DB=false)
    return null;
  }
}

export async function dbCreateUser(
  name: string,
  email: string,
  passwordHash: string,
  role: "customer" | "admin" | "editor" | "viewer" | "super_admin" = "customer",
) {
  try {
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
  } catch (error) {
    console.error(
      "[dbCreateUser] Database operation failed:",
      error instanceof Error ? error.message : error,
    );
    throw new Error("Unable to create user. Please check the server connection and try again.");
  }
}

export async function dbUpdateUser(
  id: string,
  patch: Partial<Pick<NewUser, "name" | "email" | "phone" | "avatarUrl" | "isActive" | "gender" | "dateOfBirth" | "businessName" | "businessType" | "taxId">>,
) {
  const { invalidateCache } = await import("@/lib/server-cache");
  invalidateCache(`user:${id}`);
  try {
    const now = new Date().toISOString();
    await db
      .update(users)
      .set({ ...patch, updatedAt: now })
      .where(eq(users.id, id));
    invalidateCache(`user:${id}`);
    return dbGetUserById(id);
  } catch (error) {
    console.error(
      "[dbUpdateUser] Database operation failed:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

export async function dbUpdatePasswordHash(id: string, passwordHash: string) {
  const { invalidateCache } = await import("@/lib/server-cache");
  invalidateCache(`user:${id}`);
  try {
    const now = new Date().toISOString();
    await db.update(users).set({ passwordHash, updatedAt: now }).where(eq(users.id, id));
  } catch (error) {
    console.error(
      "[dbUpdatePasswordHash] Database operation failed:",
      error instanceof Error ? error.message : error,
    );
    // Continue even if update fails (password change will fail on next login attempt)
  }
}

export async function dbSoftDeleteUser(id: string) {
  try {
    const now = new Date().toISOString();
    await db.update(users).set({ deletedAt: now, updatedAt: now }).where(eq(users.id, id));
  } catch (error) {
    console.error(
      "[dbSoftDeleteUser] Database operation failed:",
      error instanceof Error ? error.message : error,
    );
    // Continue even if delete fails
  }
}

// ─── Refresh token CRUD ───────────────────────────────────────────────────────

export async function dbStoreRefreshToken(
  userId: string,
  tokenHash: string,
  expiresAt: string,
  deviceInfo?: string,
) {
  try {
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
  } catch (error) {
    console.error(
      "[dbStoreRefreshToken] Database operation failed:",
      error instanceof Error ? error.message : error,
    );
    throw new Error("Unable to store refresh token");
  }
}

export async function dbGetRefreshTokenByHash(tokenHash: string) {
  try {
    const row = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .then((rows) => rows[0]);
    return row ?? null;
  } catch (error) {
    console.error(
      "[dbGetRefreshTokenByHash] Database query failed:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

export async function dbDeleteRefreshToken(tokenHash: string) {
  try {
    await db.delete(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash));
  } catch (error) {
    console.error(
      "[dbDeleteRefreshToken] Database operation failed:",
      error instanceof Error ? error.message : error,
    );
    // Continue even if delete fails
  }
}

export async function dbDeleteAllRefreshTokensForUser(userId: string) {
  try {
    await db.delete(refreshTokens).where(eq(refreshTokens.userId, userId));
  } catch (error) {
    console.error(
      "[dbDeleteAllRefreshTokensForUser] Database operation failed:",
      error instanceof Error ? error.message : error,
    );
    // Continue even if delete fails
  }
}

export async function dbPruneExpiredRefreshTokens() {
  try {
    const now = new Date().toISOString();
    // Delete tokens whose expiry is in the past.
    // SQLite text comparison of ISO 8601 strings works correctly.
    await db.delete(refreshTokens).where(sql`${refreshTokens.expiresAt} < ${now}`);
  } catch (error) {
    console.error(
      "[dbPruneExpiredRefreshTokens] Database operation failed:",
      error instanceof Error ? error.message : error,
    );
    // Continue even if cleanup fails
  }
}
