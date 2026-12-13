/**
 * ORDERS REPOSITORY — ADS Wholesaler
 * DB-backed replacement for in-memory orderStore and inventoryDeltas in orders.ts.
 */

import { eq, desc, isNull, and, sql, inArray } from "drizzle-orm";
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
  return `FC-${ymd}-${random}`;
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Thrown inside the order transaction when stock ran out after validation. */
export class OutOfStockError extends Error {
  constructor(
    public readonly productId: string,
    productName: string,
  ) {
    super(`"${productName}" just went out of stock. Please review your cart.`);
    this.name = "OutOfStockError";
  }
}

// ─── Order CRUD ───────────────────────────────────────────────────────────────

export async function dbCreateOrder(
  order: Omit<NewOrder, "id"> & {
    items: (Omit<NewOrderItem, "id" | "orderId"> & { allowBackorder?: boolean })[];
  },
): Promise<OrderWithItems> {
  const orderId = generateOrderId();
  const now = new Date().toISOString();

  // Every statement is a network round trip, so rows are inserted in batches
  // and the created order is built from RETURNING instead of being re-read.
  return db.transaction(async (tx) => {
    // 1. Insert order row
    const { items: _items, ...orderRow } = order;
    const [createdOrder] = await tx
      .insert(orders)
      .values({
        ...orderRow,
        id: orderId,
        createdAt: now,
        updatedAt: now,
      } as NewOrder)
      .returning();

    // 2. Insert order items (one statement)
    const createdItems = await tx
      .insert(orderItems)
      .values(
        order.items.map(
          ({ allowBackorder: _bo, ...item }) =>
            ({
              ...item,
              id: genId("oi"),
              orderId,
              createdAt: now,
            }) as NewOrderItem,
        ),
      )
      .returning();

    // 3. Decrement inventory in the same transaction. The WHERE guard stops two
    //    concurrent orders from overselling the last units; untracked stock (NULL)
    //    always passes.
    const logEntries: NewInventoryLog[] = [];
    for (const item of order.items) {
      let beforeQty: number | null = null;
      if (item.variantId) {
        const rows = await tx
          .update(productVariants)
          .set({
            stockQty: sql`CASE WHEN ${productVariants.stockQty} IS NOT NULL THEN ${productVariants.stockQty} - ${item.quantity} ELSE NULL END`,
            updatedAt: now,
          })
          .where(
            and(
              eq(productVariants.id, item.variantId),
              item.allowBackorder
                ? sql`true`
                : sql`(${productVariants.stockQty} IS NULL OR ${productVariants.stockQty} >= ${item.quantity})`,
            ),
          )
          .returning({ stockQty: productVariants.stockQty });
        if (rows.length === 0) throw new OutOfStockError(item.productId, item.productName);
        beforeQty = rows[0]!.stockQty === null ? null : rows[0]!.stockQty + item.quantity;
        await tx
          .update(products)
          .set({ soldCount: sql`${products.soldCount} + ${item.quantity}`, updatedAt: now })
          .where(eq(products.id, item.productId));
      } else {
        const rows = await tx
          .update(products)
          .set({
            stockQty: sql`CASE WHEN ${products.stockQty} IS NOT NULL AND ${products.trackInventory} THEN ${products.stockQty} - ${item.quantity} ELSE ${products.stockQty} END`,
            soldCount: sql`${products.soldCount} + ${item.quantity}`,
            updatedAt: now,
          })
          .where(
            and(
              eq(products.id, item.productId),
              item.allowBackorder
                ? sql`true`
                : sql`(${products.stockQty} IS NULL OR NOT ${products.trackInventory} OR ${products.stockQty} >= ${item.quantity})`,
            ),
          )
          .returning({ stockQty: products.stockQty, track: products.trackInventory });
        if (rows.length === 0) throw new OutOfStockError(item.productId, item.productName);
        const r = rows[0]!;
        beforeQty = r.stockQty === null || !r.track ? null : r.stockQty + item.quantity;
      }

      // 4. Collect inventory log (written in one statement below)
      logEntries.push({
        id: genId("inv"),
        productId: item.productId,
        variantId: item.variantId ?? null,
        changeQty: -item.quantity,
        reason: "sale",
        reference: orderId,
        beforeQty,
        afterQty: beforeQty === null ? null : beforeQty - item.quantity,
        createdAt: now,
      });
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
    await Promise.all([
      tx.insert(orderStatusHistory).values(historyEntry),
      logEntries.length > 0 ? tx.insert(inventoryLogs).values(logEntries) : null,
    ]);

    if (!createdOrder) throw new Error(`Failed to create order ${orderId}`);
    return { ...createdOrder, items: createdItems };
  });
}

export async function dbGetOrder(id: string): Promise<OrderWithItems | null> {
  const order = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, id), isNull(orders.deletedAt)))
    .then((rows) => rows[0]);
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
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(where),
  ]);

  // One query for all items instead of one per order.
  const allItems =
    rows.length > 0
      ? await db
          .select()
          .from(orderItems)
          .where(
            inArray(
              orderItems.orderId,
              rows.map((o) => o.id),
            ),
          )
      : [];
  const withItems = rows.map((o) => ({
    ...o,
    items: allItems.filter((i) => i.orderId === o.id),
  }));

  return { rows: withItems, total: countRows[0]?.count ?? 0 };
}

const RESTOCKING_STATUSES = new Set<Order["status"]>(["cancelled", "refunded"]);

/**
 * Change an order's status and record history. Moving an order into
 * cancelled/refunded puts its items back in stock (once); moving it back out
 * takes them again, so stock always matches the order's live state.
 */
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
    .then((rows) => rows[0]);
  if (!current) throw new Error(`Order ${orderId} not found`);
  const oldStatus = current.status;
  if (oldStatus === newStatus) return;

  const wasRestocked = RESTOCKING_STATUSES.has(oldStatus);
  const willRestock = RESTOCKING_STATUSES.has(newStatus);
  const stockDirection = !wasRestocked && willRestock ? 1 : wasRestocked && !willRestock ? -1 : 0;

  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({ status: newStatus, updatedAt: now })
      .where(eq(orders.id, orderId));

    if (stockDirection !== 0) {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      for (const item of items) {
        const delta = stockDirection * item.quantity;
        let before: number | null = null;
        if (item.variantId) {
          const rows = await tx
            .update(productVariants)
            .set({
              stockQty: sql`CASE WHEN ${productVariants.stockQty} IS NOT NULL THEN ${productVariants.stockQty} + ${delta} ELSE NULL END`,
              updatedAt: now,
            })
            .where(eq(productVariants.id, item.variantId))
            .returning({ stockQty: productVariants.stockQty });
          before = rows[0]?.stockQty == null ? null : rows[0].stockQty - delta;
        } else {
          const rows = await tx
            .update(products)
            .set({
              stockQty: sql`CASE WHEN ${products.stockQty} IS NOT NULL AND ${products.trackInventory} THEN ${products.stockQty} + ${delta} ELSE ${products.stockQty} END`,
              updatedAt: now,
            })
            .where(eq(products.id, item.productId))
            .returning({ stockQty: products.stockQty, track: products.trackInventory });
          const r = rows[0];
          before = !r || r.stockQty == null || !r.track ? null : r.stockQty - delta;
        }
        await tx
          .update(products)
          .set({ soldCount: sql`GREATEST(${products.soldCount} - ${delta}, 0)` })
          .where(eq(products.id, item.productId));
        // Product may have been deleted since the order — log only if it exists.
        const exists = await tx
          .select({ id: products.id })
          .from(products)
          .where(eq(products.id, item.productId))
          .then((r) => r.length > 0);
        if (exists) {
          await tx.insert(inventoryLogs).values({
            id: genId("inv"),
            productId: item.productId,
            variantId: item.variantId ?? null,
            changeQty: delta,
            reason: delta > 0 ? (newStatus === "refunded" ? "return" : "cancelled") : "sale",
            reference: orderId,
            beforeQty: before,
            afterQty: before === null ? null : before + delta,
            changedBy,
            createdAt: now,
          });
        }
      }
    }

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
