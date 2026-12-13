/**
 * ADMIN AFTER-SALES SERVER FUNCTIONS — ADS Wholesaler
 * Cancellations / returns handling and the seller chat inbox.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { AdminRequest, ChatMessageView, ChatThreadView } from "@/lib/aftersales.server";

export type { AdminRequest, ChatMessageView, ChatThreadView };

async function admin(permission: Parameters<typeof import("@/lib/admin/auth.server").requirePermission>[1]) {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const a = await requireAdmin();
  await requirePermission(a, permission);
  return a;
}

const lib = () => import("@/lib/aftersales.server");

// ─── Returns & cancellations ──────────────────────────────────────────────────

export const adminListOrderRequests = createServerFn({ method: "GET" })
  .validator(
    z.object({
      type: z.enum(["cancel", "return"]).optional(),
      status: z.string().max(20).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await admin("orders.view");
    const l = await lib();
    const rows = await l.adminListRequests(data);
    return rows.map((r) => ({ ...r, next: l.allowedRequestTransitions(r.type, r.status) }));
  });

export const adminUpdateOrderRequest = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().min(1).max(80),
      status: z.enum(["approved", "received", "refunded", "rejected"]),
      note: z.string().trim().max(500).nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const a = await admin(data.status === "refunded" ? "orders.refund" : "orders.update");
    const res = await (await lib()).adminUpdateRequest(a.id, data);
    if (res.ok) {
      const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
      await writeAuditLog({
        userId: a.id,
        action: "status_change",
        resource: "orders",
        resourceId: data.id,
        newValue: { request: data.id, status: data.status, note: data.note },
      });
    }
    return res;
  });

// ─── Chat inbox ───────────────────────────────────────────────────────────────

export const adminListChats = createServerFn({ method: "GET" })
  .validator(z.object({ search: z.string().max(100).optional() }))
  .handler(async ({ data }): Promise<{ threads: ChatThreadView[]; unread: number }> => {
    await admin("customers.view");
    const l = await lib();
    const threads = await l.adminListThreads(data.search?.trim() || undefined);
    return { threads, unread: threads.reduce((s, t) => s + t.unread, 0) };
  });

export const adminGetChat = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    await admin("customers.view");
    return (await lib()).adminGetThread(data.id);
  });

export const adminSendChat = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80), body: z.string().trim().min(1).max(2000) }))
  .handler(async ({ data }) => {
    const a = await admin("customers.view");
    return (await lib()).adminSendMessage(a.id, data.id, data.body);
  });

export const adminSetChatStatus = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80), status: z.enum(["open", "closed"]) }))
  .handler(async ({ data }) => {
    await admin("customers.view");
    await (await lib()).adminSetThreadStatus(data.id, data.status);
    return { success: true };
  });

export const adminChatUnread = createServerFn({ method: "GET" }).handler(async () => {
  await admin("customers.view");
  return (await lib()).adminUnreadCount();
});
