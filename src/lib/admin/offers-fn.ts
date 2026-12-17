/**
 * ADMIN PRODUCT OFFERS — server functions for Admin → Offers.
 * A product is "on offer" when its compare-at (regular) price is higher than its
 * selling price. Those products appear on the store's Offers page and Hot Deals.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type OfferRow = {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  image: string | null;
  price: number;
  compareAtPrice: number | null;
  isPublished: boolean;
  /** Regular price: compare-at when on offer, otherwise the selling price. */
  regularPrice: number;
  onOffer: boolean;
};

async function staff(permission: "products.view" | "products.update") {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const a = await requireAdmin();
  await requirePermission(a, permission);
  return a;
}

export const adminListOfferProducts = createServerFn({ method: "GET" }).handler(
  async (): Promise<OfferRow[]> => {
    await staff("products.view");
    const { db } = await import("@/lib/db/client");
    const { products, productImages, categories } = await import("@/lib/db/schema/catalog");
    const { asc, desc, eq, isNull, inArray } = await import("drizzle-orm");

    const rows = await db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        price: products.price,
        compareAtPrice: products.compareAtPrice,
        isPublished: products.isPublished,
        category: categories.label,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(isNull(products.deletedAt))
      .orderBy(asc(products.name));

    const ids = rows.map((r) => r.id);
    const imgs = ids.length
      ? await db
          .select({ productId: productImages.productId, url: productImages.url })
          .from(productImages)
          .where(inArray(productImages.productId, ids))
          .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder))
      : [];
    const firstImage = new Map<string, string>();
    for (const i of imgs) if (!firstImage.has(i.productId)) firstImage.set(i.productId, i.url);

    return rows.map((r) => {
      const onOffer = r.compareAtPrice != null && r.compareAtPrice > r.price;
      return {
        ...r,
        image: firstImage.get(r.id) ?? null,
        regularPrice: onOffer ? r.compareAtPrice! : r.price,
        onOffer,
      };
    });
  },
);

const money = z.number().finite().positive().max(1_000_000);

/** Put a product on offer: it sells at offerPrice, with the regular price shown crossed out. */
export const adminSetOffer = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(200), offerPrice: money }))
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const admin = await staff("products.update");
    const { db } = await import("@/lib/db/client");
    const { products } = await import("@/lib/db/schema/catalog");
    const { eq } = await import("drizzle-orm");

    const [p] = await db
      .select({ price: products.price, compareAtPrice: products.compareAtPrice })
      .from(products)
      .where(eq(products.id, data.id));
    if (!p) return { ok: false, error: "Product not found." };

    const regular = p.compareAtPrice != null && p.compareAtPrice > p.price ? p.compareAtPrice : p.price;
    const offer = Math.round(data.offerPrice * 100) / 100;
    if (offer >= regular) {
      return { ok: false, error: `Offer price must be lower than the regular price ($${regular.toFixed(2)}).` };
    }
    const discountPercent = Math.round(((regular - offer) / regular) * 100);

    await db
      .update(products)
      .set({ price: offer, compareAtPrice: regular, discountPercent, updatedAt: new Date().toISOString() })
      .where(eq(products.id, data.id));

    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "product_offer",
      resourceId: data.id,
      oldValue: { price: p.price, compareAtPrice: p.compareAtPrice },
      newValue: { price: offer, compareAtPrice: regular },
    });
    return { ok: true };
  });

/** End an offer: the product goes back to its regular price. */
export const adminRemoveOffer = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(200) }))
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const admin = await staff("products.update");
    const { db } = await import("@/lib/db/client");
    const { products } = await import("@/lib/db/schema/catalog");
    const { eq } = await import("drizzle-orm");

    const [p] = await db
      .select({ price: products.price, compareAtPrice: products.compareAtPrice })
      .from(products)
      .where(eq(products.id, data.id));
    if (!p) return { ok: false, error: "Product not found." };
    if (p.compareAtPrice == null || p.compareAtPrice <= p.price) return { ok: true };

    await db
      .update(products)
      .set({
        price: p.compareAtPrice,
        compareAtPrice: null,
        discountPercent: null,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(products.id, data.id));

    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "product_offer",
      resourceId: data.id,
      oldValue: { price: p.price, compareAtPrice: p.compareAtPrice },
      newValue: { price: p.compareAtPrice, compareAtPrice: null },
    });
    return { ok: true };
  });
