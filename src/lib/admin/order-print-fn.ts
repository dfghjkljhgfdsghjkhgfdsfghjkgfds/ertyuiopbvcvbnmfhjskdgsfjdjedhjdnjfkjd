/**
 * ORDER PRINT — data for the printable invoice and packing slip.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Order } from "@/lib/orders";

export type PrintableOrder = {
  order: Order;
  /** productId → pack size text, e.g. "Case of 12 × 32 oz" */
  packs: Record<string, string>;
  /** Business details of the buyer (when they have an account) */
  buyer: { businessName: string | null; taxId: string | null; taxExempt: boolean } | null;
  store: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    taxLabel: string;
    taxRegistration: string | null;
    currencyCode: string;
  };
};

export const getPrintableOrder = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }): Promise<PrintableOrder> => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "orders.view");

    const { getOrder, getServerStoreConfig } = await import("@/lib/orders");
    const [order, config] = await Promise.all([getOrder(data.id), getServerStoreConfig()]);
    if (!order) throw new Error("Order not found");

    const { db } = await import("@/lib/db/client");
    const { products } = await import("@/lib/db/schema/catalog");
    const { orders } = await import("@/lib/db/schema/commerce");
    const { users } = await import("@/lib/db/schema/users");
    const { eq, inArray } = await import("drizzle-orm");

    const packs: Record<string, string> = {};
    const ids = [...new Set(order.items.map((i) => i.productId))];
    if (ids.length) {
      const rows = await db
        .select({ id: products.id, pack: products.shortDescription })
        .from(products)
        .where(inArray(products.id, ids));
      for (const r of rows) if (r.pack) packs[r.id] = r.pack;
    }

    let buyer: PrintableOrder["buyer"] = null;
    const [o] = await db.select({ userId: orders.userId }).from(orders).where(eq(orders.id, data.id));
    if (o?.userId) {
      const [u] = await db
        .select({ businessName: users.businessName, taxId: users.taxId, taxExempt: users.taxExempt })
        .from(users)
        .where(eq(users.id, o.userId));
      if (u) buyer = { businessName: u.businessName, taxId: u.taxId, taxExempt: u.taxExempt };
    }

    return {
      order,
      packs,
      buyer,
      store: {
        name: config.name,
        email: config.contact.email,
        phone: config.contact.phone,
        address: config.contact.address,
        taxLabel: config.tax.label || "Sales tax",
        taxRegistration: config.tax.registrationNumber,
        currencyCode: order.currencyCode,
      },
    };
  });
