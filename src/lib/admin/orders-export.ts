/**
 * ORDERS → EXCEL — ADS Wholesaler Admin
 * Builds a formatted .xlsx on the server (exceljs) for the current Orders
 * filter: an "Orders" sheet (one row per order, totals row) and an "Items"
 * sheet (one row per product line). Returned as base64 for the browser to save.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const exportOrdersXlsx = createServerFn({ method: "POST" })
  .validator(
    z.object({
      search: z.string().max(100).optional(),
      status: z.string().max(40).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "orders.view");
    const { buildOrdersXlsx } = await import("@/lib/admin/orders-export.server");
    return buildOrdersXlsx(data);
  });
