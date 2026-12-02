/**
 * PRODUCT JSON — admin server functions (Admin → Products → Import / Export JSON)
 * The browser sends products in small batches (see ProductJsonDialog), so a
 * file with hundreds of products never hits the 4.5 MB request limit.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const importProductsJson = createServerFn({ method: "POST" })
  .validator(
    z.object({
      products: z.array(z.unknown()).min(1).max(50),
      baseIndex: z.number().int().min(0).default(0),
      options: z.object({
        mode: z.enum(["upsert", "create", "update"]).default("upsert"),
        publish: z.enum(["json", "draft", "publish"]).default("json"),
        createMissing: z.boolean().default(false),
        dryRun: z.boolean().default(false),
      }),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(
      admin,
      data.options.mode === "update" ? "products.update" : "products.create",
    );
    if (data.options.mode === "upsert") await requirePermission(admin, "products.update");
    if (data.options.publish === "publish") await requirePermission(admin, "products.publish");
    const { importProducts } = await import("@/lib/admin/product-json.server");
    const results = await importProducts(data.products, data.options, admin, data.baseIndex);
    if (
      !data.options.dryRun &&
      results.some((r) => r.action === "created" || r.action === "updated")
    ) {
      const { invalidateCache } = await import("@/lib/server-cache");
      invalidateCache();
    }
    return results;
  });

export const exportProductsJson = createServerFn({ method: "POST" })
  .validator(z.object({ ids: z.array(z.string()).max(5000).nullable() }))
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.view");
    const { exportProducts } = await import("@/lib/admin/product-json.server");
    const products = await exportProducts(data.ids);
    return {
      format: "batterymandu-products",
      version: 1,
      exportedAt: new Date().toISOString(),
      mode: "upsert",
      products,
    };
  });
