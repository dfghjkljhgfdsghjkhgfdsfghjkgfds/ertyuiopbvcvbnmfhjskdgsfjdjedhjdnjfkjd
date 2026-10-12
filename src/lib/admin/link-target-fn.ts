/**
 * LINK TARGET SEARCH — admin "where should this link go?" pickers.
 * Small product lookup so banners can link straight to a product page.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const searchLinkProducts = createServerFn({ method: "GET" })
  .validator(
    z.object({
      q: z.string().trim().max(100).default(""),
      ids: z.array(z.string()).max(5).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("@/lib/admin/auth.server");
    await requireAdmin();
    const { db } = await import("@/lib/db/client");
    const { products } = await import("@/lib/db/schema/catalog");
    const { and, desc, ilike, inArray, isNull, or } = await import("drizzle-orm");

    const conds = [isNull(products.deletedAt)];
    if (data.ids?.length) conds.push(inArray(products.id, data.ids));
    else if (data.q) {
      const like = `%${data.q}%`;
      conds.push(
        or(ilike(products.name, like), ilike(products.id, like), ilike(products.sku, like))!,
      );
    }
    return db
      .select({ id: products.id, name: products.name, isPublished: products.isPublished })
      .from(products)
      .where(and(...conds))
      .orderBy(desc(products.createdAt))
      .limit(12);
  });
