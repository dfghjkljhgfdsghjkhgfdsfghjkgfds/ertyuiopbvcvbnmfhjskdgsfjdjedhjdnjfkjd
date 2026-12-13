/**
 * AUDIT LOG REPOSITORY — ADS Wholesaler
 * Write-only utility for recording sensitive admin mutations.
 * Every admin server function that mutates data calls writeAuditLog().
 */

import { db } from "@/lib/db/client";
import { auditLogs } from "@/lib/db/schema/index";
import type { NewAuditLog } from "@/lib/db/schema/index";

type AuditAction = NewAuditLog["action"];

type WriteAuditLogInput = {
  userId: string | null;
  action: AuditAction;
  resource: string;
  resourceId?: string | null;
  oldValue?: unknown;
  newValue?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function genAuditId(): string {
  const ts = Date.now().toString(36);
  const rnd = Math.random().toString(36).slice(2, 8);
  return `aud_${ts}_${rnd}`;
}

/**
 * Write an immutable audit log entry.
 * Never throws — audit failures should not block the primary operation.
 * Sensitive fields (password_hash) must be stripped from oldValue/newValue
 * before calling this function.
 */
export async function writeAuditLog(input: WriteAuditLogInput): Promise<void> {
  // Audited actions are writes — make sure cached reads pick them up.
  if (input.action !== "login" && input.action !== "logout" && input.action !== "login_failed") {
    const { invalidateCache } = await import("@/lib/server-cache");
    invalidateCache();
  }
  try {
    const now = new Date().toISOString();
    const entry: NewAuditLog = {
      id: genAuditId(),
      userId: input.userId,
      action: input.action,
      resource: input.resource,
      resourceId: input.resourceId ?? null,
      oldValue: input.oldValue !== undefined ? JSON.stringify(input.oldValue) : null,
      newValue: input.newValue !== undefined ? JSON.stringify(input.newValue) : null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      createdAt: now,
    };
    await db.insert(auditLogs).values(entry);
  } catch (err) {
    // Log but never rethrow — audit must not block business operations
    console.error("[audit] Failed to write audit log:", err);
  }
}
