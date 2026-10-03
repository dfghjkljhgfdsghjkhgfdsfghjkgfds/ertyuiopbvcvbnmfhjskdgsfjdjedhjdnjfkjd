/**
 * COMMERCE SCHEMA — LightMart
 * Tables: orders, order_items, order_status_history, inventory_logs,
 *         customer_addresses
 */

import { sql } from "drizzle-orm";
import { text, integer, real, index, sqliteTable } from "drizzle-orm/sqlite-core";
import { users } from "./users";
import { products } from "./catalog";
import { productVariants } from "./catalog";

// ─── orders ───────────────────────────────────────────────────────────────────

export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey(), // format: "LM-YYYYMMDD-XXXXX"
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    status: text("status", {
      enum: [
        "pending",
        "payment_pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "refunded",
      ],
    })
      .notNull()
      .default("pending"),
    currencyCode: text("currency_code").notNull().default("NPR"),
    subtotal: real("subtotal").notNull(),
    shippingCost: real("shipping_cost").notNull().default(0),
    taxAmount: real("tax_amount").notNull().default(0),
    orderTotal: real("order_total").notNull(),
    discountTotal: real("discount_total").notNull().default(0),
    paymentMethod: text("payment_method").notNull(),
    shippingMethod: text("shipping_method"),
    notes: text("notes"),
    // Snapshot shipping address fields
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull(),
    address: text("address").notNull(),
    apartment: text("apartment"),
    city: text("city").notNull(),
    state: text("state").notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    index("idx_orders_user").on(t.userId),
    index("idx_orders_status").on(t.status),
    index("idx_orders_created").on(t.createdAt),
    index("idx_orders_deleted").on(t.deletedAt),
  ],
);

// ─── order_items ──────────────────────────────────────────────────────────────

export const orderItems = sqliteTable(
  "order_items",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    // Snapshots — product may be deleted later
    productId: text("product_id").notNull(),
    variantId: text("variant_id"),
    productName: text("product_name").notNull(),
    variantLabel: text("variant_label"),
    sku: text("sku"),
    unitPrice: real("unit_price").notNull(),
    compareAtPrice: real("compare_at_price"),
    quantity: integer("quantity").notNull(),
    lineTotal: real("line_total").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    index("idx_order_items_order").on(t.orderId),
    index("idx_order_items_product").on(t.productId),
  ],
);

// ─── order_status_history ─────────────────────────────────────────────────────

export const orderStatusHistory = sqliteTable(
  "order_status_history",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    oldStatus: text("old_status"),
    newStatus: text("new_status").notNull(),
    note: text("note"),
    changedBy: text("changed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    index("idx_status_history_order").on(t.orderId),
    index("idx_status_history_created").on(t.createdAt),
  ],
);

// ─── inventory_logs ───────────────────────────────────────────────────────────

export const inventoryLogs = sqliteTable(
  "inventory_logs",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    variantId: text("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
    changeQty: integer("change_qty").notNull(), // positive = restock, negative = sold/reserved
    reason: text("reason", {
      enum: ["sale", "restock", "adjustment", "return", "cancelled"],
    }).notNull(),
    reference: text("reference"), // order_id or "manual"
    beforeQty: integer("before_qty"),
    afterQty: integer("after_qty"),
    changedBy: text("changed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    index("idx_inventory_product").on(t.productId),
    index("idx_inventory_variant").on(t.variantId),
    index("idx_inventory_created").on(t.createdAt),
  ],
);

// ─── customer_addresses ───────────────────────────────────────────────────────

export const customerAddresses = sqliteTable(
  "customer_addresses",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: text("label"), // e.g. "Home", "Office"
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    address: text("address").notNull(),
    apartment: text("apartment"),
    city: text("city").notNull(),
    state: text("state").notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull().default("Nepal"),
    isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [index("idx_addresses_user").on(t.userId)],
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
export type OrderItem = typeof orderItems.$inferSelect;
export type NewOrderItem = typeof orderItems.$inferInsert;
export type OrderStatusHistory = typeof orderStatusHistory.$inferSelect;
export type NewOrderStatusHistory = typeof orderStatusHistory.$inferInsert;
export type InventoryLog = typeof inventoryLogs.$inferSelect;
export type NewInventoryLog = typeof inventoryLogs.$inferInsert;
export type CustomerAddress = typeof customerAddresses.$inferSelect;
export type NewCustomerAddress = typeof customerAddresses.$inferInsert;
