/**
 * ADMIN SUBSCRIBERS — server functions for Admin → Subscribers.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Subscriber } from "@/lib/db/schema/aftersales";

export type { Subscriber };

async function staff() {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const a = await requireAdmin();
  await requirePermission(a, "customers.view");
  return a;
}
const lib = () => import("@/lib/subscribers.server");

export const adminListSubscribers = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ rows: Subscriber[]; active: number }> => {
    await staff();
    const l = await lib();
    const [rows, active] = await Promise.all([l.listSubscribers(), l.countActiveSubscribers()]);
    return { rows, active };
  },
);

export const adminSetSubscriberStatus = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80), status: z.enum(["active", "unsubscribed"]) }))
  .handler(async ({ data }) => {
    await staff();
    await (await lib()).setSubscriberStatus(data.id, data.status);
    return { ok: true };
  });

export const adminDeleteSubscriber = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    await staff();
    await (await lib()).deleteSubscriber(data.id);
    return { ok: true };
  });
