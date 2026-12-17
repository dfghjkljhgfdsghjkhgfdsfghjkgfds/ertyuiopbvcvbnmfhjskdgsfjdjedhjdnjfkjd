/**
 * ADMIN CONTACT FORMS — server functions for Admin → Contact Forms.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ContactInquiry } from "@/lib/db/schema/aftersales";

export type { ContactInquiry };

const STATUS = z.enum(["new", "read", "replied", "archived"]);

async function staff() {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const a = await requireAdmin();
  await requirePermission(a, "customers.view");
  return a;
}

const lib = () => import("@/lib/contact.server");

export const adminListInquiries = createServerFn({ method: "GET" })
  .validator(z.object({ status: z.union([STATUS, z.literal("open")]).optional() }))
  .handler(async ({ data }): Promise<{ rows: ContactInquiry[]; newCount: number }> => {
    await staff();
    const l = await lib();
    const [rows, newCount] = await Promise.all([l.listInquiries(data.status), l.countNewInquiries()]);
    return { rows, newCount };
  });

export const adminNewInquiryCount = createServerFn({ method: "GET" }).handler(async () => {
  await staff();
  return (await lib()).countNewInquiries();
});

export const adminSetInquiryStatus = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80), status: STATUS }))
  .handler(async ({ data }) => {
    await staff();
    await (await lib()).setInquiryStatus(data.id, data.status);
    return { success: true };
  });

export const adminDeleteInquiry = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const a = await staff();
    await (await lib()).deleteInquiry(data.id);
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({ userId: a.id, action: "delete", resource: "contact_inquiry", resourceId: data.id });
    return { success: true };
  });
