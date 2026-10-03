/**
 * ORDERS REPOSITORY — LightMart
 * DB-backed replacement for in-memory orderStore and inventoryDeltas in orders.ts.
 */

import { eq, desc, isNull, and, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  orders,
  orderItems,
  orderStatusHistory,
  inventoryLogs,
  products,
  productVariants,
} from "@/lib/db/schema/index";
import type {
  Order,
  NewOrder,
  OrderItem,
  NewOrderItem,
  NewOrderStatusHistory,
  NewInventoryLog,
} from "@/lib/db/schema/index";

// ─── Types ────────────────────────────────────────────────────────────────────

export type OrderWithItems = Order & { items: OrderItem[] };

// ─── ID generator ─────────────────────────────────────────────────────────────

export function generateOrderId(): string {
  const date = new Date();
  const ymd = date.toISOString().slice(0, 10).replace(/-/g, "");
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `LM-${ymd}-${random}`;
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ─── Order CRUD ───────────────────────────────────────────────────────────────

export async function dbCreateOrder(
  order: Omit<NewOrder, "id"> & { items: Omit<NewOrderItem, "id" | "orderId">[] },
): Promise<OrderWithItems> {
  const orderId = generateOrderId();
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    // 1. Insert order row
    await tx.insert(orders).values({
      ...order,
      id: orderId,
      createdAt: now,
      updatedAt: now,
    } as NewOrder);

    // 2. Insert order items
    for (const item of order.items) {
      await tx.insert(orderItems).values({
        ...item,
        id: genId("oi"),
        orderId,
        createdAt: now,
      } as NewOrderItem);
    }

    // 3. Decrement inventory in the same transaction
    for (const item of order.items) {
      if (item.variantId) {
        // Variant stock
        await tx
          .update(productVariants)
          .set({
            stockQty: sql`CASE WHEN stock_qty IS NOT NULL THEN stock_qty - ${item.quantity} ELSE NULL END`,
            updatedAt: now,
          })
          .where(eq(productVariants.id, item.variantId));
      } else {
        // Product-level stock
        await tx
          .update(products)
          .set({
            stockQty: sql`CASE WHEN stock_qty IS NOT NULL THEN stock_qty - ${item.quantity} ELSE NULL END`,
            soldCount: sql`sold_count + ${item.quantity}`,
            updatedAt: now,
          })
          .where(eq(products.id, item.productId));
      }

      // 4. Write inventory log
      const logEntry: NewInventoryLog = {
        id: genId("inv"),
        productId: item.productId,
        variantId: item.variantId ?? null,
        changeQty: -item.quantity,
        reason: "sale",
        reference: orderId,
        createdAt: now,
      };
      await tx.insert(inventoryLogs).values(logEntry);
    }

    // 5. Write initial status history
    const historyEntry: NewOrderStatusHistory = {
      id: genId("osh"),
      orderId,
      oldStatus: null,
      newStatus: order.status ?? "pending",
      note: "Order placed",
      createdAt: now,
    };
    await tx.insert(orderStatusHistory).values(historyEntry);
  });

  const created = await dbGetOrder(orderId);
  if (!created) throw new Error(`Failed to retrieve created order ${orderId}`);
  return created;
}

export async function dbGetOrder(id: string): Promise<OrderWithItems | null> {
  const order = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, id), isNull(orders.deletedAt)))
    .get();
  if (!order) return null;

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));

  return { ...order, items };
}

export async function dbListOrders(opts: {
  page: number;
  limit: number;
  userId?: string;
  status?: string;
}): Promise<{ rows: OrderWithItems[]; total: number }> {
  const { page, limit, userId, status } = opts;
  const offset = (page - 1) * limit;

  const conditions = [isNull(orders.deletedAt)];
  if (userId) conditions.push(eq(orders.userId, userId));
  if (status) conditions.push(eq(orders.status, status as Order["status"]));
  const where = and(...conditions);

  const [rows, countRows] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(where),
  ]);

  const withItems = await Promise.all(
    rows.map(async (o) => {
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id));
      return { ...o, items };
    }),
  );

  return { rows: withItems, total: countRows[0]?.count ?? 0 };
}

export async function dbUpdateOrderStatus(
  orderId: string,
  newStatus: Order["status"],
  changedBy: string | null,
  note?: string,
): Promise<void> {
  const now = new Date().toISOString();

  const current = await db
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .get();
  const oldStatus = current?.status ?? null;

  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({ status: newStatus, updatedAt: now })
      .where(eq(orders.id, orderId));

    await tx.insert(orderStatusHistory).values({
      id: genId("osh"),
      orderId,
      oldStatus,
      newStatus,
      note: note ?? null,
      changedBy,
      createdAt: now,
    });
  });
}

export async function dbGetOrderStatusHistory(orderId: string) {
  return db
    .select()
    .from(orderStatusHistory)
    .where(eq(orderStatusHistory.orderId, orderId))
    .orderBy(desc(orderStatusHistory.createdAt));
}

// ─── Inventory log (manual adjustments) ──────────────────────────────────────

export async function dbLogInventoryAdjustment(opts: {
  productId: string;
  variantId?: string | null;
  changeQty: number;
  reason: NewInventoryLog["reason"];
  reference?: string;
  beforeQty?: number;
  afterQty?: number;
  changedBy?: string | null;
}): Promise<void> {
  const now = new Date().toISOString();
  await db.insert(inventoryLogs).values({
    id: genId("inv"),
    productId: opts.productId,
    variantId: opts.variantId ?? null,
    changeQty: opts.changeQty,
    reason: opts.reason,
    reference: opts.reference ?? null,
    beforeQty: opts.beforeQty ?? null,
    afterQty: opts.afterQty ?? null,
    changedBy: opts.changedBy ?? null,
    createdAt: now,
  });
}
