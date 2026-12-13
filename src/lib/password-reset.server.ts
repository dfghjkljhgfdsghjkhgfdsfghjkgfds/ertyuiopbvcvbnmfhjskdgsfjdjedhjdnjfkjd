/**
 * FORGOT PASSWORD — email OTP (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 *   1. requestPasswordReset(email)  → 6-digit code emailed (Gmail SMTP)
 *   2. checkPasswordResetCode(...)  → confirms the code (counts wrong tries)
 *   3. completePasswordReset(...)   → new password; code is used up, every
 *                                     other session is signed out
 *
 * Only a hash of the code is stored. Codes last 10 minutes, allow 5 wrong
 * tries, and an email can request at most 3 codes per 15 minutes. Whether an
 * email has an account is never revealed.
 */

import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { passwordResets } from "@/lib/db/schema/users";
import {
  dbDeleteAllRefreshTokensForUser,
  dbGetUserByEmail,
  dbUpdatePasswordHash,
} from "@/lib/db/repositories/users.repo";
import { writeAuditLog } from "@/lib/db/repositories/audit.repo";
import { checkRateLimit, hashPassword, toPublicUser, type PublicUser } from "@/lib/auth";
import { getMailTransporter, mailFrom } from "@/lib/mailer.server";

const CODE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_WINDOW = 3;
const WINDOW_MS = 15 * 60_000;

type Result = { ok: true } | { ok: false; error: string };

function hashCode(userId: string, code: string): string {
  const pepper = process.env["JWT_ACCESS_SECRET"] ?? "lightmart";
  return createHash("sha256").update(`${userId}:${code}:${pepper}`).digest("hex");
}

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

async function ip(): Promise<string> {
  try {
    const { getRequestIP } = await import("@tanstack/react-start/server");
    return getRequestIP({ xForwardedFor: true }) ?? "unknown";
  } catch {
    return "unknown";
  }
}

async function storeName(): Promise<string> {
  try {
    const { getServerStoreConfig } = await import("@/lib/orders");
    return (await getServerStoreConfig()).name;
  } catch {
    return "ADS Wholesaler";
  }
}

// ─── 1. Send a code ───────────────────────────────────────────────────────────

export async function requestPasswordReset(emailRaw: string): Promise<Result> {
  const email = emailRaw.trim().toLowerCase();
  if (!checkRateLimit(`reset:${await ip()}`).allowed) {
    return { ok: false, error: "Too many requests. Please wait a minute and try again." };
  }
  const transporter = getMailTransporter();
  if (!transporter) {
    return { ok: false, error: "Password reset by email isn't available right now." };
  }

  const user = await dbGetUserByEmail(email);
  // Unknown or deactivated account: answer exactly like a success (no account probing)
  if (!user || !user.isActive || user.deletedAt) return { ok: true };

  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const [recent] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(passwordResets)
    .where(and(eq(passwordResets.userId, user.id), gt(passwordResets.createdAt, since)));
  if ((recent?.n ?? 0) >= MAX_CODES_PER_WINDOW) {
    return {
      ok: false,
      error:
        "We've already sent several codes. Please check your inbox or try again in 15 minutes.",
    };
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const now = new Date();
  // A new code replaces any earlier unused one
  await db
    .update(passwordResets)
    .set({ usedAt: now.toISOString() })
    .where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt)));
  await db.insert(passwordResets).values({
    id: `pr_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    userId: user.id,
    codeHash: hashCode(user.id, code),
    expiresAt: new Date(now.getTime() + CODE_TTL_MS).toISOString(),
    createdAt: now.toISOString(),
  });

  const store = await storeName();
  try {
    await transporter.sendMail({
      from: mailFrom(store),
      to: user.email,
      subject: `${code} is your ${store} password reset code`,
      text: `Your ${store} password reset code is ${code}. It expires in 10 minutes. If you didn't ask for this, ignore this email — your password stays the same.`,
      html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;color:#222">
        <div style="background:#2563eb;color:#fff;padding:14px 20px;font-size:18px;font-weight:bold">${store}</div>
        <div style="padding:22px 20px;border:1px solid #eee;border-top:0">
          <p style="margin:0 0 6px;font-size:15px">Hi ${user.name.replace(/[<>&"]/g, "")},</p>
          <p style="margin:0 0 16px;font-size:14px;color:#555">Use this code to reset your password:</p>
          <div style="font-size:34px;letter-spacing:10px;font-weight:bold;text-align:center;background:#f3f6ff;border-radius:10px;padding:14px 0;color:#1e3a8a">${code}</div>
          <p style="margin:16px 0 0;font-size:13px;color:#777">The code expires in 10 minutes. If you didn't ask to reset your password, you can ignore this email — your password won't change.</p>
        </div>
      </div>`,
    });
  } catch (err) {
    console.error("[password-reset] email failed", err);
    return { ok: false, error: "We couldn't send the email. Please try again in a moment." };
  }

  await writeAuditLog({
    userId: user.id,
    action: "update",
    resource: "auth",
    resourceId: user.id,
    newValue: { action: "password_reset_requested" },
  });
  return { ok: true };
}

// ─── 2. Check a code ──────────────────────────────────────────────────────────

async function findValidCode(email: string, code: string) {
  const user = await dbGetUserByEmail(email.trim().toLowerCase());
  const generic = "That code is wrong or has expired. Request a new code.";
  if (!user || !user.isActive) return { error: generic } as const;

  const [row] = await db
    .select()
    .from(passwordResets)
    .where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt)))
    .orderBy(desc(passwordResets.createdAt))
    .limit(1);
  if (!row || row.expiresAt < new Date().toISOString()) return { error: generic } as const;
  if (row.attempts >= MAX_ATTEMPTS) {
    return { error: "Too many wrong tries. Request a new code." } as const;
  }
  if (!sameHash(row.codeHash, hashCode(user.id, code.trim()))) {
    await db
      .update(passwordResets)
      .set({ attempts: row.attempts + 1 })
      .where(eq(passwordResets.id, row.id));
    const left = MAX_ATTEMPTS - row.attempts - 1;
    return {
      error:
        left > 0
          ? `Wrong code. ${left} ${left === 1 ? "try" : "tries"} left.`
          : "Too many wrong tries. Request a new code.",
    } as const;
  }
  return { user, row } as const;
}

export async function checkPasswordResetCode(email: string, code: string): Promise<Result> {
  const found = await findValidCode(email, code);
  return "error" in found ? { ok: false, error: found.error } : { ok: true };
}

// ─── 3. Set the new password ──────────────────────────────────────────────────

export async function completePasswordReset(
  email: string,
  code: string,
  newPassword: string,
): Promise<{ ok: true; user: PublicUser } | { ok: false; error: string }> {
  const found = await findValidCode(email, code);
  if ("error" in found) return { ok: false, error: found.error };
  const { user, row } = found;

  // Use the code up first so it can't be replayed
  const used = await db
    .update(passwordResets)
    .set({ usedAt: new Date().toISOString() })
    .where(and(eq(passwordResets.id, row.id), isNull(passwordResets.usedAt)))
    .returning({ id: passwordResets.id });
  if (used.length === 0)
    return { ok: false, error: "That code was already used. Request a new code." };

  await dbUpdatePasswordHash(user.id, await hashPassword(newPassword));
  await dbDeleteAllRefreshTokensForUser(user.id);
  await writeAuditLog({
    userId: user.id,
    action: "update",
    resource: "auth",
    resourceId: user.id,
    newValue: { action: "password_reset" },
  });
  return { ok: true, user: toPublicUser(user) };
}
