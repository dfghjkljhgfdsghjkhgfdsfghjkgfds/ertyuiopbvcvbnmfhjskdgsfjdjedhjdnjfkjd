/**
 * SUBSCRIBERS — server only. Import through subscribe-fn.ts / admin/subscribers-fn.ts.
 */

import { randomUUID } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import { getRequestIP } from "@tanstack/react-start/server";
import { db } from "@/lib/db/client";
import { subscribers, type Subscriber } from "@/lib/db/schema/aftersales";

const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();
function allow(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= 5) return false;
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

export async function saveSubscriber(email: string, source = "home_banner"): Promise<{ ok: boolean }> {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  if (!allow(ip)) return { ok: false };
  try {
    const clean = email.trim().toLowerCase();
    const [existing] = await db
      .select({ status: subscribers.status })
      .from(subscribers)
      .where(eq(subscribers.email, clean))
      .limit(1);
    await db
      .insert(subscribers)
      .values({ id: `sub_${randomUUID()}`, email: clean, source, ipAddress: ip })
      // Signing up again re-activates an unsubscribed email.
      .onConflictDoUpdate({ target: subscribers.email, set: { status: "active" } });
    // Thank-you email only for new (or returning) subscribers — never twice in a row.
    if (existing?.status !== "active") {
      const { sendSubscriberWelcome } = await import("./subscriber-email.server");
      void sendSubscriberWelcome(clean);
    }
    return { ok: true };
  } catch (error) {
    console.error("[subscribers] could not save:", error);
    return { ok: false };
  }
}

export async function listSubscribers(): Promise<Subscriber[]> {
  return db.select().from(subscribers).orderBy(desc(subscribers.createdAt)).limit(5000);
}

export async function countActiveSubscribers(): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(subscribers)
    .where(eq(subscribers.status, "active"));
  return r?.n ?? 0;
}

export async function setSubscriberStatus(id: string, status: Subscriber["status"]) {
  await db.update(subscribers).set({ status }).where(eq(subscribers.id, id));
}

export async function deleteSubscriber(id: string) {
  await db.delete(subscribers).where(eq(subscribers.id, id));
}
