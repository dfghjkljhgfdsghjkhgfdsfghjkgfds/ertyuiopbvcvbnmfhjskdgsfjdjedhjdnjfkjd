/**
 * AUTH IMPLEMENTATION — ADS Wholesaler (SERVER ONLY)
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

// ─── Session helpers ──────────────────────────────────────────────────────────
// Cookie handling lives in session.server.ts (customer cookies: lm_access / lm_refresh).

async function issueTokens(userId: string, email: string, name: string, role: PublicUser["role"]) {
  const { startSession } = await import("@/lib/session.server");
  await startSession("customer", { id: userId, email, name, role });
}

// ─── registerImpl ─────────────────────────────────────────────────────────────

export async function registerImpl(data: {
  name: string;
  email: string;
  phone?: string | undefined;
  businessName?: string | undefined;
  businessType?: string | undefined;
  taxId?: string | undefined;
  password: string;
}): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const { name, email, password } = data;
  const ip = getRequestIP({ xForwardedFor: true }) ?? null;

  const existing = await dbGetUserByEmail(email);
  if (existing) {
    return { success: false, error: "An account with this email already exists." };
  }

  const passwordHash = await hashPassword(password);
  let user = await dbCreateUser(name, email, passwordHash, "customer");
  user =
    (await dbUpdateUser(user.id, {
      ...(data.phone ? { phone: data.phone } : {}),
      businessName: data.businessName ?? null,
      businessType: data.businessType || null,
      taxId: data.taxId || null,
    })) ?? user;

  await issueTokens(user.id, user.email, user.name, user.role);

  await writeAuditLog({
    userId: user.id,
    action: "create",
    resource: "users",
    resourceId: user.id,
    newValue: { id: user.id, email: user.email, role: user.role, signup: true },
    ipAddress: ip,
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
  const { endSession } = await import("@/lib/session.server");
  const userId = await endSession("customer");
  if (userId) {
    await writeAuditLog({ userId, action: "logout", resource: "auth", resourceId: userId });
  }
  return { success: true };
}

// ─── getSessionImpl ───────────────────────────────────────────────────────────

export async function getSessionImpl(): Promise<{ user: PublicUser } | { user: null }> {
  const { readSession } = await import("@/lib/session.server");
  const payload = await readSession("customer");
  if (!payload) return { user: null };

  const user = await dbGetUserById(payload.sub);
  if (!user || !user.isActive) return { user: null };

  return { user: toPublicUser(user) };
}

/** Signed-in customer's id (refresh-aware) — for server functions like checkout. */
export async function getCustomerIdImpl(): Promise<string | null> {
  const session = await getSessionImpl();
  return session.user?.id ?? null;
}

// ─── refreshSessionImpl ───────────────────────────────────────────────────────

export async function refreshSessionImpl(): Promise<
  { success: true; user: PublicUser } | { success: false }
> {
  const session = await getSessionImpl();
  return session.user ? { success: true, user: session.user } : { success: false };
}

// ─── updateProfileImpl ────────────────────────────────────────────────────────

export type ProfileUpdate = {
  name: string;
  email: string;
  phone?: string | null | undefined;
  gender?: string | null | undefined;
  dateOfBirth?: string | null | undefined;
};

export async function updateProfileImpl(data: ProfileUpdate): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const { readSession } = await import("@/lib/session.server");
  const payload = await readSession("customer");
  if (!payload) return { success: false, error: "Please sign in again." };

  const user = await dbGetUserById(payload.sub);
  if (!user) return { success: false, error: "User not found." };

  const existing = await dbGetUserByEmail(data.email);
  if (existing && existing.id !== user.id) {
    return { success: false, error: "Email is already in use." };
  }

  const updated = await dbUpdateUser(user.id, {
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    ...(data.phone !== undefined && { phone: data.phone || null }),
    ...(data.gender !== undefined && { gender: data.gender || null }),
    ...(data.dateOfBirth !== undefined && { dateOfBirth: data.dateOfBirth || null }),
  });
  if (!updated) return { success: false, error: "Failed to update profile." };

  await writeAuditLog({
    userId: user.id,
    action: "update",
    resource: "users",
    resourceId: user.id,
    oldValue: { name: user.name, email: user.email, phone: user.phone },
    newValue: { name: data.name, email: data.email, phone: data.phone },
  });

  return { success: true, user: toPublicUser(updated) };
}

// ─── updateAvatarImpl ─────────────────────────────────────────────────────────

const MAX_AVATAR_BYTES = 3 * 1024 * 1024;

/** Upload (base64 data URL) or remove (null) the signed-in customer's photo. */
export async function updateAvatarImpl(
  base64: string | null,
): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const { readSession } = await import("@/lib/session.server");
  const payload = await readSession("customer");
  if (!payload) return { success: false, error: "Please sign in again." };

  const user = await dbGetUserById(payload.sub);
  if (!user) return { success: false, error: "User not found." };

  let avatarUrl: string | null = null;
  if (base64) {
    const { sniffImage } = await import("@/lib/review-photos.server");
    const raw = base64.includes(",") ? base64.slice(base64.indexOf(",") + 1) : base64;
    const buffer = Buffer.from(raw, "base64");
    if (buffer.byteLength === 0) return { success: false, error: "The photo is empty." };
    if (buffer.byteLength > MAX_AVATAR_BYTES) {
      return { success: false, error: "Photo must be smaller than 3 MB." };
    }
    const kind = sniffImage(buffer);
    if (!kind) return { success: false, error: "Photo must be a JPG, PNG or WEBP image." };

    const { uploadImageToCloudinary } = await import("@/lib/cloudinary");
    const folder = `${process.env["CLOUDINARY_UPLOAD_FOLDER"] || "lightmart"}/avatars`;
    const result = await uploadImageToCloudinary(buffer, `${user.id}.${kind.ext}`, folder);
    if (!result.success || !result.url) {
      return { success: false, error: "Could not upload the photo. Please try again." };
    }
    avatarUrl = result.url;
  }

  const updated = await dbUpdateUser(user.id, { avatarUrl });
  if (!updated) return { success: false, error: "Failed to update photo." };
  return { success: true, user: toPublicUser(updated) };
}

// ─── changePasswordImpl ───────────────────────────────────────────────────────

export async function changePasswordImpl(data: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  const { readSession } = await import("@/lib/session.server");
  const payload = await readSession("customer");
  if (!payload) return { success: false, error: "Please sign in again." };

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
