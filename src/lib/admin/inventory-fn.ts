/**
 * INVENTORY ADMIN SERVER FUNCTIONS — ADS Wholesaler
 * Stock overview, manual adjustments and the movement log.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function requireInv(permission: "inventory.view" | "inventory.update") {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, permission);
  return admin;
}

// ─── Stock overview ───────────────────────────────────────────────────────────

export type StockStatus = "in" | "low" | "out" | "untracked";

export type StockItem = {
  key: string;
  productId: string;
  variantId: string | null;
  name: string;
  variantLabel: string | null;
  sku: string | null;
  category: string | null;
  image: string | null;
  price: number;
  stockQty: number | null;
  tracked: boolean;
  isPublished: boolean;
  soldCount: number;
  status: StockStatus;
};

/** One row per simple product, one row per variant for products with variants. */
async function loadStockItems(opts: { search?: string | undefined; productId?: string }) {
  const { db } = await import("@/lib/db/client");
  const { products, productVariants, productImages, categories } =
    await import("@/lib/db/schema/catalog");
  const { and, asc, eq, isNull, or, ilike, inArray } = await import("drizzle-orm");
  const { getServerStoreConfig } = await import("@/lib/orders");
  const config = await getServerStoreConfig();
  const low = config.display.lowStockThreshold ?? 5;

  const conds = [isNull(products.deletedAt)];
  if (opts.productId) conds.push(eq(products.id, opts.productId));
  if (opts.search) {
    const q = `%${opts.search}%`;
    conds.push(or(ilike(products.name, q), ilike(products.sku, q), ilike(products.id, q))!);
  }
  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      price: products.price,
      stockQty: products.stockQty,
      trackInventory: products.trackInventory,
      isPublished: products.isPublished,
      soldCount: products.soldCount,
      category: categories.label,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conds));

  const ids = rows.map((r) => r.id);
  const [variants, images] = ids.length
    ? await Promise.all([
        db
          .select()
          .from(productVariants)
          .where(and(inArray(productVariants.productId, ids), isNull(productVariants.deletedAt)))
          .orderBy(asc(productVariants.sortOrder)),
        db
          .select({
            productId: productImages.productId,
            url: productImages.url,
            isPrimary: productImages.isPrimary,
          })
          .from(productImages)
          .where(inArray(productImages.productId, ids)),
      ])
    : [[], []];

  const statusOf = (tracked: boolean, qty: number | null): StockStatus =>
    !tracked || qty === null ? "untracked" : qty <= 0 ? "out" : qty <= low ? "low" : "in";

  const items: StockItem[] = [];
  for (const p of rows) {
    const image =
      images.find((i) => i.productId === p.id && i.isPrimary)?.url ??
      images.find((i) => i.productId === p.id)?.url ??
      null;
    const pv = variants.filter((v) => v.productId === p.id);
    if (pv.length === 0) {
      items.push({
        key: p.id,
        productId: p.id,
        variantId: null,
        name: p.name,
        variantLabel: null,
        sku: p.sku,
        category: p.category,
        image,
        price: p.price,
        stockQty: p.stockQty,
        tracked: p.trackInventory,
        isPublished: p.isPublished,
        soldCount: p.soldCount,
        status: statusOf(p.trackInventory, p.stockQty),
      });
    } else {
      for (const v of pv) {
        let label = "";
        let variantImage: string | null = null;
        try {
          variantImage = (JSON.parse(v.imageUrls) as string[])[0] ?? null;
        } catch {
          // no variant photo
        }
        try {
          label = Object.values(JSON.parse(v.attributes) as Record<string, string>).join(" / ");
        } catch {
          label = v.sku ?? v.id;
        }
        items.push({
          key: `${p.id}:${v.id}`,
          productId: p.id,
          variantId: v.id,
          name: p.name,
          variantLabel: label,
          sku: v.sku ?? p.sku,
          category: p.category,
          image: variantImage ?? image,
          price: v.price,
          stockQty: v.stockQty,
          tracked: p.trackInventory,
          isPublished: p.isPublished,
          soldCount: p.soldCount,
          status: statusOf(p.trackInventory, v.stockQty),
        });
      }
    }
  }
  return { items, low };
}

export const getStockOverview = createServerFn({ method: "GET" })
  .validator(
    z.object({
      search: z.string().max(100).optional(),
      filter: z.enum(["all", "low", "out", "untracked"]).default("all"),
      sort: z.enum(["stock_asc", "stock_desc", "name", "value"]).default("stock_asc"),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await requireInv("inventory.view");
    const { items, low } = await loadStockItems({ search: data.search });

    const summary = {
      skus: items.length,
      out: items.filter((i) => i.status === "out").length,
      low: items.filter((i) => i.status === "low").length,
      untracked: items.filter((i) => i.status === "untracked").length,
      units: items.reduce(
        (s, i) => s + (i.tracked && i.stockQty && i.stockQty > 0 ? i.stockQty : 0),
        0,
      ),
      value: items.reduce(
        (s, i) => s + (i.tracked && i.stockQty && i.stockQty > 0 ? i.stockQty * i.price : 0),
        0,
      ),
    };

    const filtered = data.filter === "all" ? items : items.filter((i) => i.status === data.filter);
    const qty = (i: StockItem) =>
      i.stockQty === null || !i.tracked ? Number.POSITIVE_INFINITY : i.stockQty;
    filtered.sort((a, b) => {
      switch (data.sort) {
        case "stock_desc":
          return qty(b) - qty(a);
        case "name":
          return a.name.localeCompare(b.name);
        case "value":
          return (b.stockQty ?? 0) * b.price - (a.stockQty ?? 0) * a.price;
        default:
          return qty(a) - qty(b) || a.name.localeCompare(b.name);
      }
    });

    return {
      items: filtered,
      summary,
      lowStockThreshold: low,
      canUpdate: admin.permissions.includes("inventory.update"),
    };
  });

/** One product with every variation — the full-page inventory view. */
export const getProductStock = createServerFn({ method: "GET" })
  .validator(z.object({ productId: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const admin = await requireInv("inventory.view");
    const { items, low } = await loadStockItems({ productId: data.productId });
    const first = items[0];
    if (!first) throw new Error("Product not found.");
    return {
      product: {
        id: first.productId,
        name: first.name,
        category: first.category,
        image: items.find((i) => !i.variantId)?.image ?? first.image,
        tracked: first.tracked,
        isPublished: first.isPublished,
        soldCount: first.soldCount,
        hasVariants: first.variantId !== null,
      },
      items,
      lowStockThreshold: low,
      canUpdate: admin.permissions.includes("inventory.update"),
    };
  });

// ─── Adjust stock ─────────────────────────────────────────────────────────────

export const adjustStock = createServerFn({ method: "POST" })
  .validator(
    z.object({
      productId: z.string(),
      variantId: z.string().nullable(),
      mode: z.enum(["add", "remove", "set"]),
      quantity: z.number().int().min(0).max(1_000_000),
      reason: z.enum(["restock", "adjustment", "return"]),
      note: z.string().trim().max(200).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await requireInv("inventory.update");
    const { db } = await import("@/lib/db/client");
    const { products, productVariants } = await import("@/lib/db/schema/catalog");
    const { inventoryLogs } = await import("@/lib/db/schema/commerce");
    const { eq, and } = await import("drizzle-orm");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    if (data.mode !== "set" && data.quantity === 0) throw new Error("Enter a quantity above 0.");

    const result = await db.transaction(async (tx) => {
      // Lock the row so concurrent orders/adjustments can't interleave.
      const current = data.variantId
        ? await tx
            .select({ qty: productVariants.stockQty })
            .from(productVariants)
            .where(
              and(
                eq(productVariants.id, data.variantId),
                eq(productVariants.productId, data.productId),
              ),
            )
            .for("update")
            .then((r) => r[0])
        : await tx
            .select({ qty: products.stockQty })
            .from(products)
            .where(eq(products.id, data.productId))
            .for("update")
            .then((r) => r[0]);
      if (!current) throw new Error("Product not found.");

      const before = current.qty ?? 0;
      const after =
        data.mode === "set"
          ? data.quantity
          : data.mode === "add"
            ? before + data.quantity
            : before - data.quantity;
      if (after < 0) throw new Error(`Only ${before} in stock — can't remove ${data.quantity}.`);
      const now = new Date().toISOString();

      if (data.variantId) {
        await tx
          .update(productVariants)
          .set({ stockQty: after, updatedAt: now })
          .where(eq(productVariants.id, data.variantId));
      } else {
        // Adjusting stock implies the product is stock-tracked.
        await tx
          .update(products)
          .set({ stockQty: after, trackInventory: true, updatedAt: now })
          .where(eq(products.id, data.productId));
      }
      await tx.insert(inventoryLogs).values({
        id: `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        productId: data.productId,
        variantId: data.variantId,
        changeQty: after - before,
        reason: data.reason,
        reference: data.note || "manual",
        beforeQty: current.qty,
        afterQty: after,
        changedBy: admin.id,
        createdAt: now,
      });
      return { before: current.qty, after };
    });

    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "inventory",
      resourceId: data.variantId ?? data.productId,
      oldValue: { stockQty: result.before },
      newValue: { stockQty: result.after, reason: data.reason, note: data.note },
    });
    return { success: true, ...result };
  });

export const setInventoryTracking = createServerFn({ method: "POST" })
  .validator(z.object({ productId: z.string(), track: z.boolean() }))
  .handler(async ({ data }) => {
    const admin = await requireInv("inventory.update");
    const { db } = await import("@/lib/db/client");
    const { products } = await import("@/lib/db/schema/catalog");
    const { eq } = await import("drizzle-orm");
    await db
      .update(products)
      .set({ trackInventory: data.track, updatedAt: new Date().toISOString() })
      .where(eq(products.id, data.productId));
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "inventory",
      resourceId: data.productId,
      newValue: { trackInventory: data.track },
    });
    return { success: true };
  });

// ─── Movement log ─────────────────────────────────────────────────────────────

export const listInventoryLogs = createServerFn({ method: "GET" })
  .validator(
    z.object({
      page: z.number().int().min(1).default(1),
      limit: z.number().int().min(1).max(100).default(25),
      search: z.string().max(100).optional(),
      reason: z
        .enum(["all", "sale", "restock", "adjustment", "return", "cancelled"])
        .default("all"),
    }),
  )
  .handler(async ({ data }) => {
    await requireInv("inventory.view");
    const { db } = await import("@/lib/db/client");
    const { inventoryLogs } = await import("@/lib/db/schema/commerce");
    const { products } = await import("@/lib/db/schema/catalog");
    const { users } = await import("@/lib/db/schema/users");
    const { eq, desc, sql, or, ilike, and } = await import("drizzle-orm");

    const conds = [];
    if (data.search) {
      const q = `%${data.search}%`;
      conds.push(
        or(ilike(products.name, q), ilike(products.sku, q), ilike(inventoryLogs.reference, q))!,
      );
    }
    if (data.reason !== "all") conds.push(eq(inventoryLogs.reason, data.reason));
    const where = conds.length ? and(...conds) : undefined;

    const [rows, countRow] = await Promise.all([
      db
        .select({
          id: inventoryLogs.id,
          productId: inventoryLogs.productId,
          changeQty: inventoryLogs.changeQty,
          reason: inventoryLogs.reason,
          reference: inventoryLogs.reference,
          beforeQty: inventoryLogs.beforeQty,
          afterQty: inventoryLogs.afterQty,
          createdAt: inventoryLogs.createdAt,
          productName: products.name,
          productSku: products.sku,
          changedBy: users.name,
        })
        .from(inventoryLogs)
        .leftJoin(products, eq(inventoryLogs.productId, products.id))
        .leftJoin(users, eq(inventoryLogs.changedBy, users.id))
        .where(where)
        .orderBy(desc(inventoryLogs.createdAt))
        .limit(data.limit)
        .offset((data.page - 1) * data.limit),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(inventoryLogs)
        .leftJoin(products, eq(inventoryLogs.productId, products.id))
        .where(where)
        .then((r) => r[0]),
    ]);
    return { rows, total: countRow?.n ?? 0 };
  });
