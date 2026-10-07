<<<<<<< HEAD
// SHIM — canonical location moved to backend/repositories/dashboard/dashboard.repo.ts
export * from "@backend/repositories/dashboard/dashboard.repo";
=======
/**
 * DASHBOARD REPOSITORY — LightMart
 * Real DB queries for admin dashboard KPIs, charts, and tables.
 * All queries operate on real data — no hardcoded or fake numbers.
 */

import { sql, and, gte, lte, eq, isNull, desc, ne } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { orders, orderItems, inventoryLogs } from "@/lib/db/schema/commerce";
import { products } from "@/lib/db/schema/catalog";
import { users } from "@/lib/db/schema/users";
import { reviews } from "@/lib/db/schema/reviews";
import { vouchers } from "@/lib/db/schema/promotions";

// ─── Date helpers ─────────────────────────────────────────────────────────────

export type DateRange = { from: string; to: string };

export function todayRange(): DateRange {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function yesterdayRange(): DateRange {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  d.setHours(0, 0, 0, 0);
  const end = new Date(d);
  end.setHours(23, 59, 59, 999);
  return { from: d.toISOString(), to: end.toISOString() };
}

export function last7DaysRange(): DateRange {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 6);
  start.setHours(0, 0, 0, 0);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function last30DaysRange(): DateRange {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 29);
  start.setHours(0, 0, 0, 0);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function thisMonthRange(): DateRange {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: start.toISOString(), to: now.toISOString() };
}

// ─── Sales KPIs ───────────────────────────────────────────────────────────────

export async function dbGetSalesKPIs(range: DateRange) {
  const COMPLETED = ["confirmed", "processing", "shipped", "delivered"];

  const [totalRow, rangeRow] = await Promise.all([
    // All-time completed sales
    db
      .select({ total: sql<number>`COALESCE(SUM(order_total), 0)` })
      .from(orders)
      .where(
        and(
          isNull(orders.deletedAt),
          sql`${orders.status} IN (${sql.join(
            COMPLETED.map((s) => sql`${s}`),
            sql`, `,
          )})`,
        ),
      )
      .then(rows => rows[0]),

    // Range sales
    db
      .select({ total: sql<number>`COALESCE(SUM(order_total), 0)` })
      .from(orders)
      .where(
        and(
          isNull(orders.deletedAt),
          gte(orders.createdAt, range.from),
          lte(orders.createdAt, range.to),
          sql`${orders.status} IN (${sql.join(
            COMPLETED.map((s) => sql`${s}`),
            sql`, `,
          )})`,
        ),
      )
      .then(rows => rows[0]),
  ]);

  return {
    totalSales: totalRow?.total ?? 0,
    rangeSales: rangeRow?.total ?? 0,
  };
}

// ─── Order KPIs ───────────────────────────────────────────────────────────────

export async function dbGetOrderKPIs(range: DateRange) {
  const statusCounts = await db
    .select({
      status: orders.status,
      count: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(and(isNull(orders.deletedAt)))
    .groupBy(orders.status);

  const rangeTotal = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(orders)
    .where(
      and(
        isNull(orders.deletedAt),
        gte(orders.createdAt, range.from),
        lte(orders.createdAt, range.to),
      ),
    )
    .then(rows => rows[0]);

  const byStatus: Record<string, number> = {};
  let total = 0;
  for (const row of statusCounts) {
    byStatus[row.status] = row.count;
    total += row.count;
  }

  return {
    total,
    rangeTotal: rangeTotal?.count ?? 0,
    pending: byStatus["pending"] ?? 0,
    paymentPending: byStatus["payment_pending"] ?? 0,
    confirmed: byStatus["confirmed"] ?? 0,
    processing: byStatus["processing"] ?? 0,
    shipped: byStatus["shipped"] ?? 0,
    delivered: byStatus["delivered"] ?? 0,
    cancelled: byStatus["cancelled"] ?? 0,
    refunded: byStatus["refunded"] ?? 0,
  };
}

// ─── Customer KPIs ────────────────────────────────────────────────────────────

export async function dbGetCustomerKPIs(range: DateRange) {
  const [totalRow, newRow] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.role, "customer"), isNull(users.deletedAt)))
      .then(rows => rows[0]),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(
        and(
          eq(users.role, "customer"),
          isNull(users.deletedAt),
          gte(users.createdAt, range.from),
          lte(users.createdAt, range.to),
        ),
      )
      .then(rows => rows[0]),
  ]);

  return {
    total: totalRow?.count ?? 0,
    new: newRow?.count ?? 0,
  };
}

// ─── Product KPIs ─────────────────────────────────────────────────────────────

export async function dbGetProductKPIs(lowStockThreshold: number) {
  const [totalRow, publishedRow, lowStockRow, outOfStockRow] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(isNull(products.deletedAt))
      .then(rows => rows[0]),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(and(eq(products.isPublished, true), isNull(products.deletedAt)))
      .then(rows => rows[0]),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(
        and(
          isNull(products.deletedAt),
          eq(products.trackInventory, true),
          sql`${products.stockQty} > 0 AND ${products.stockQty} <= ${lowStockThreshold}`,
        ),
      )
      .then(rows => rows[0]),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(
        and(
          isNull(products.deletedAt),
          eq(products.trackInventory, true),
          sql`(${products.stockQty} IS NULL OR ${products.stockQty} <= 0)`,
        ),
      )
      .then(rows => rows[0]),
  ]);

  return {
    total: totalRow?.count ?? 0,
    published: publishedRow?.count ?? 0,
    lowStock: lowStockRow?.count ?? 0,
    outOfStock: outOfStockRow?.count ?? 0,
  };
}

// ─── Review KPIs ──────────────────────────────────────────────────────────────

export async function dbGetReviewKPIs() {
  const rows = await db
    .select({ status: reviews.status, count: sql<number>`count(*)::int` })
    .from(reviews)
    .where(isNull(reviews.deletedAt))
    .groupBy(reviews.status);

  const byStatus: Record<string, number> = {};
  for (const r of rows) byStatus[r.status] = r.count;

  return {
    total: Object.values(byStatus).reduce((a, b) => a + b, 0),
    pending: byStatus["pending"] ?? 0,
    approved: byStatus["approved"] ?? 0,
    rejected: byStatus["rejected"] ?? 0,
  };
}

// ─── Promo KPIs ───────────────────────────────────────────────────────────────

export async function dbGetPromoKPIs() {
  const now = new Date().toISOString();
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(vouchers)
    .where(
      and(
        eq(vouchers.isActive, true),
        isNull(vouchers.deletedAt),
        sql`(${vouchers.validUntil} IS NULL OR ${vouchers.validUntil} >= ${now})`,
      ),
    )
    .then(rows => rows[0]);
  return { activePromos: rows?.count ?? 0 };
}

// ─── Sales over time (for chart) ──────────────────────────────────────────────

export async function dbGetSalesOverTime(
  range: DateRange,
  groupBy: "day" | "month" = "day",
): Promise<{ date: string; sales: number; orders: number }[]> {
  const COMPLETED = ["confirmed", "processing", "shipped", "delivered"];

  // PostgreSQL date grouping using to_char
  const dateFmt =
    groupBy === "day"
      ? sql`to_char(${orders.createdAt}::timestamptz, 'YYYY-MM-DD')`
      : sql`to_char(${orders.createdAt}::timestamptz, 'YYYY-MM')`;

  const rows = await db
    .select({
      date: dateFmt,
      sales: sql<number>`COALESCE(SUM(${orders.orderTotal}), 0)`,
      count: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(
      and(
        isNull(orders.deletedAt),
        gte(orders.createdAt, range.from),
        lte(orders.createdAt, range.to),
        sql`${orders.status} IN (${sql.join(
          COMPLETED.map((s) => sql`${s}`),
          sql`, `,
        )})`,
      ),
    )
    .groupBy(dateFmt)
    .orderBy(dateFmt);

  return rows.map((r) => ({
    date: String(r.date ?? ""),
    sales: r.sales,
    orders: r.count,
  }));
}

// ─── Order status distribution ────────────────────────────────────────────────

export async function dbGetOrderStatusDistribution() {
  const rows = await db
    .select({ status: orders.status, count: sql<number>`count(*)::int` })
    .from(orders)
    .where(isNull(orders.deletedAt))
    .groupBy(orders.status);
  return rows;
}

// ─── Top selling products ─────────────────────────────────────────────────────

export async function dbGetTopSellingProducts(limit = 5) {
  const rows = await db
    .select({
      productId: orderItems.productId,
      productName: orderItems.productName,
      totalQty: sql<number>`SUM(${orderItems.quantity})::int`,
      totalRevenue: sql<number>`SUM(${orderItems.lineTotal})`,
    })
    .from(orderItems)
    .groupBy(orderItems.productId, orderItems.productName)
    .orderBy(desc(sql`SUM(${orderItems.quantity})`))
    .limit(limit);
  return rows;
}

// ─── Recent orders ────────────────────────────────────────────────────────────

export async function dbGetRecentOrders(limit = 10) {
  return db
    .select()
    .from(orders)
    .where(isNull(orders.deletedAt))
    .orderBy(desc(orders.createdAt))
    .limit(limit);
}

// ─── Low stock products ───────────────────────────────────────────────────────

export async function dbGetLowStockProducts(threshold: number, limit = 10) {
  return db
    .select({
      id: products.id,
      name: products.name,
      stockQty: products.stockQty,
      categoryId: products.categoryId,
    })
    .from(products)
    .where(
      and(
        isNull(products.deletedAt),
        eq(products.isPublished, true),
        eq(products.trackInventory, true),
        sql`${products.stockQty} IS NOT NULL AND ${products.stockQty} >= 0 AND ${products.stockQty} <= ${threshold}`,
      ),
    )
    .orderBy(products.stockQty)
    .limit(limit);
}

// ─── Recent customers ─────────────────────────────────────────────────────────

export async function dbGetRecentCustomers(limit = 10) {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(and(eq(users.role, "customer"), isNull(users.deletedAt)))
    .orderBy(desc(users.createdAt))
    .limit(limit);
}

// ─── Pending reviews ──────────────────────────────────────────────────────────

export async function dbGetPendingReviews(limit = 10) {
  return db
    .select()
    .from(reviews)
    .where(and(eq(reviews.status, "pending"), isNull(reviews.deletedAt)))
    .orderBy(desc(reviews.createdAt))
    .limit(limit);
}

// ─── Full dashboard data bundle ───────────────────────────────────────────────

export type DashboardData = {
  salesKPIs: Awaited<ReturnType<typeof dbGetSalesKPIs>>;
  orderKPIs: Awaited<ReturnType<typeof dbGetOrderKPIs>>;
  customerKPIs: Awaited<ReturnType<typeof dbGetCustomerKPIs>>;
  productKPIs: Awaited<ReturnType<typeof dbGetProductKPIs>>;
  reviewKPIs: Awaited<ReturnType<typeof dbGetReviewKPIs>>;
  promoKPIs: Awaited<ReturnType<typeof dbGetPromoKPIs>>;
  salesOverTime: Awaited<ReturnType<typeof dbGetSalesOverTime>>;
  orderStatusDistribution: Awaited<ReturnType<typeof dbGetOrderStatusDistribution>>;
  topProducts: Awaited<ReturnType<typeof dbGetTopSellingProducts>>;
  recentOrders: Awaited<ReturnType<typeof dbGetRecentOrders>>;
  lowStockProducts: Awaited<ReturnType<typeof dbGetLowStockProducts>>;
  recentCustomers: Awaited<ReturnType<typeof dbGetRecentCustomers>>;
  pendingReviews: Awaited<ReturnType<typeof dbGetPendingReviews>>;
};

export async function dbGetDashboardData(
  range: DateRange,
  lowStockThreshold = 5,
): Promise<DashboardData> {
  // Run all queries concurrently — failures in individual queries are isolated
  const [
    salesKPIs,
    orderKPIs,
    customerKPIs,
    productKPIs,
    reviewKPIs,
    promoKPIs,
    salesOverTime,
    orderStatusDistribution,
    topProducts,
    recentOrders,
    lowStockProducts,
    recentCustomers,
    pendingReviews,
  ] = await Promise.all([
    dbGetSalesKPIs(range).catch(() => ({ totalSales: 0, rangeSales: 0 })),
    dbGetOrderKPIs(range).catch(() => ({
      total: 0,
      rangeTotal: 0,
      pending: 0,
      paymentPending: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      refunded: 0,
    })),
    dbGetCustomerKPIs(range).catch(() => ({ total: 0, new: 0 })),
    dbGetProductKPIs(lowStockThreshold).catch(() => ({
      total: 0,
      published: 0,
      lowStock: 0,
      outOfStock: 0,
    })),
    dbGetReviewKPIs().catch(() => ({ total: 0, pending: 0, approved: 0, rejected: 0 })),
    dbGetPromoKPIs().catch(() => ({ activePromos: 0 })),
    dbGetSalesOverTime(range).catch(() => []),
    dbGetOrderStatusDistribution().catch(() => []),
    dbGetTopSellingProducts().catch(() => []),
    dbGetRecentOrders().catch(() => []),
    dbGetLowStockProducts(lowStockThreshold).catch(() => []),
    dbGetRecentCustomers().catch(() => []),
    dbGetPendingReviews().catch(() => []),
  ]);

  return {
    salesKPIs,
    orderKPIs,
    customerKPIs,
    productKPIs,
    reviewKPIs,
    promoKPIs,
    salesOverTime,
    orderStatusDistribution,
    topProducts,
    recentOrders,
    lowStockProducts,
    recentCustomers,
    pendingReviews,
  };
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
