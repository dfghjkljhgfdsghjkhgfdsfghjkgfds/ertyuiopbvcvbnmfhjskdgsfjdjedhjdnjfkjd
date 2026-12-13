/**
 * PERMANENT PRODUCT DELETE — ADS Wholesaler Admin
 * ─────────────────────────────────────────────────────────────────────────────
 * Removes products for good (photos, variants, specifications, reviews, stock
 * log and homepage-section pins go with them). Past orders are NOT affected:
 * order lines keep their own copy of name / SKU / price.
 *
 * Needs the "products.delete" permission AND the delete code, which is checked
 * here on the server only (never shipped to the browser).
 *   Code: env ADMIN_DELETE_CODE (default set in product-delete.server.ts).
 * 5 wrong codes lock deleting for 10 minutes (per admin, per server instance).
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const deleteProductsPermanently = createServerFn({ method: "POST" })
  .validator(
    z.object({
      ids: z.array(z.string().min(1).max(200)).min(1).max(500),
      code: z.string().max(40),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.delete");

    const { checkDeleteCode, permanentlyDeleteProducts } =
      await import("@/lib/admin/product-delete.server");
    checkDeleteCode(admin.id, data.code); // throws on a wrong code / lockout

    const deleted = await permanentlyDeleteProducts(data.ids, admin.id);
    const { invalidateCache } = await import("@/lib/server-cache");
    invalidateCache();
    return { deleted };
  });
