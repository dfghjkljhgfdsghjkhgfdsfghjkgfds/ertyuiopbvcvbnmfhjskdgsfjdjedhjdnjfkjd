/**
 * CONTACT INQUIRIES — server only. Import through contact-fn.ts / admin/inquiries-fn.ts.
 */

import { randomUUID } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import { getRequestIP } from "@tanstack/react-start/server";
import { db } from "@/lib/db/client";
import { contactInquiries, type ContactInquiry } from "@/lib/db/schema/aftersales";

export type InquiryStatus = ContactInquiry["status"];

// ─── Spam guard: at most 5 messages per IP every 10 minutes (per server) ─────

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function allow(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

// ─── Public ──────────────────────────────────────────────────────────────────

export async function saveContactInquiry(data: {
  name: string;
  email: string;
  phone?: string | undefined;
  business?: string | undefined;
  subject: string;
  message: string;
  website?: string | undefined;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  // Bots fill the hidden field — pretend it worked and store nothing.
  if (data.website) return { ok: true };

  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  if (!allow(ip)) {
    return { ok: false, error: "Too many messages. Please wait a few minutes and try again." };
  }

  let userId: string | null = null;
  try {
    const { readSession } = await import("@/lib/session.server");
    userId = (await readSession("customer"))?.sub ?? null;
  } catch {
    userId = null;
  }

  try {
    await db.insert(contactInquiries).values({
      id: `inq_${randomUUID()}`,
      userId,
      name: data.name,
      email: data.email.toLowerCase(),
      phone: data.phone || null,
      business: data.business || null,
      subject: data.subject,
      message: data.message,
      ipAddress: ip,
    });
    void alertStore(data); // never blocks or fails the visitor
    return { ok: true };
  } catch (error) {
    console.error("[contact] could not save inquiry:", error);
    return { ok: false, error: "Could not send your message. Please try again or call us." };
  }
}

/** Email the store inbox about a new contact message (skipped when SMTP isn't set). */
async function alertStore(d: { name: string; email: string; phone?: string | undefined; business?: string | undefined; subject: string; message: string }) {
  try {
    const { getMailTransporter, mailFrom } = await import("@/lib/mailer.server");
    const t = getMailTransporter();
    if (!t) return;
    const { getServerStoreConfig } = await import("@/lib/orders");
    const { name } = await getServerStoreConfig();
    const lines = [
      `Name: ${d.name}`,
      d.business ? `Business: ${d.business}` : null,
      `Email: ${d.email}`,
      d.phone ? `Phone: ${d.phone}` : null,
      `Subject: ${d.subject}`,
      "",
      d.message,
      "",
      "See all messages in Admin → Contact Forms.",
    ].filter((l) => l !== null);
    await t.sendMail({
      from: mailFrom(name),
      to: process.env["ORDER_NOTIFY_EMAIL"] || process.env["SMTP_USER"]!,
      replyTo: d.email,
      subject: `New contact message: ${d.subject} — ${d.name}`,
      text: lines.join("\n"),
    });
  } catch (error) {
    console.error("[contact] alert email failed:", error);
  }
}

// ─── Admin ───────────────────────────────────────────────────────────────────

export async function listInquiries(status?: InquiryStatus | "open"): Promise<ContactInquiry[]> {
  const q = db.select().from(contactInquiries).orderBy(desc(contactInquiries.createdAt)).limit(500);
  if (status === "open") {
    return q.where(sql`${contactInquiries.status} <> 'archived'`);
  }
  return status ? q.where(eq(contactInquiries.status, status)) : q;
}

export async function countNewInquiries(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(contactInquiries)
    .where(eq(contactInquiries.status, "new"));
  return row?.n ?? 0;
}

export async function setInquiryStatus(id: string, status: InquiryStatus): Promise<void> {
  await db.update(contactInquiries).set({ status }).where(eq(contactInquiries.id, id));
}

export async function deleteInquiry(id: string): Promise<void> {
  await db.delete(contactInquiries).where(eq(contactInquiries.id, id));
}
