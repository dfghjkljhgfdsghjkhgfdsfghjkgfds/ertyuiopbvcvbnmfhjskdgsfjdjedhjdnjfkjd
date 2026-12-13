/**
 * COMMERCE SCHEMA — ADS Wholesaler
 * Tables: orders, order_items, order_status_history, inventory_logs,
 *         customer_addresses
 */

import { sql } from "drizzle-orm";
import {
  text,
  boolean,
  integer,
  doublePrecision,
  index,
  jsonb,
  pgTable,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { products, productVariants } from "./catalog";
import { locationAreas, locationDistricts, locationProvinces } from "./shipping";

// ─── orders ───────────────────────────────────────────────────────────────────

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(), // format: "FC-YYYYMMDD-XXXXX"
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    status: text("status", {
      enum: [
        "pending",
        "payment_pending",
        "confirmed",
        "processing",
        "shipped",
        "out_for_delivery",
        "delivered",
        "cancelled",
        "refunded",
      ],
    })
      .notNull()
      .default("pending"),
    currencyCode: text("currency_code").notNull().default("NPR"),
    subtotal: doublePrecision("subtotal").notNull(),
    shippingCost: doublePrecision("shipping_cost").notNull().default(0),
    taxAmount: doublePrecision("tax_amount").notNull().default(0),
    orderTotal: doublePrecision("order_total").notNull(),
    discountTotal: doublePrecision("discount_total").notNull().default(0),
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
    postalCode: text("postal_code").notNull().default(""),
    country: text("country").notNull(),
    // Structured destination snapshot (names are kept even if reference data changes)
    provinceId: text("province_id"),
    districtId: text("district_id"),
    areaId: text("area_id"),
    district: text("district"),
    ward: text("ward"),
    landmark: text("landmark"),
    // Delivery snapshot at purchase time
    deliveryZoneId: text("delivery_zone_id"),
    deliveryZoneName: text("delivery_zone_name"),
    deliveryMinDays: integer("delivery_min_days"),
    deliveryMaxDays: integer("delivery_max_days"),
    deliveryEstimateFrom: text("delivery_estimate_from"),
    deliveryEstimateTo: text("delivery_estimate_to"),
    deliveryLabel: text("delivery_label"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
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

export const orderItems = pgTable(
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
    unitPrice: doublePrecision("unit_price").notNull(),
    compareAtPrice: doublePrecision("compare_at_price"),
    quantity: integer("quantity").notNull(),
    lineTotal: doublePrecision("line_total").notNull(),
    /** JSON { [option name]: value } at purchase time */
    variantOptions: text("variant_options"),
    /** Delivery charge attributed to this line */
    shippingAmount: doublePrecision("shipping_amount").notNull().default(0),
    /** JSON snapshot of return / warranty / guarantee / expiry terms at purchase */
    policySnapshot: text("policy_snapshot"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index("idx_order_items_order").on(t.orderId),
    index("idx_order_items_product").on(t.productId),
  ],
);

// ─── order_status_history ─────────────────────────────────────────────────────

export const orderStatusHistory = pgTable(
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
      .default(sql`now()`),
  },
  (t) => [
    index("idx_status_history_order").on(t.orderId),
    index("idx_status_history_created").on(t.createdAt),
  ],
);

// ─── inventory_logs ───────────────────────────────────────────────────────────

export const inventoryLogs = pgTable(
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
      .default(sql`now()`),
  },
  (t) => [
    index("idx_inventory_product").on(t.productId),
    index("idx_inventory_variant").on(t.variantId),
    index("idx_inventory_created").on(t.createdAt),
  ],
);

// ─── customer_addresses ───────────────────────────────────────────────────────

export const customerAddresses = pgTable(
  "customer_addresses",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: text("label"), // e.g. "Home", "Office"
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    address: text("address").notNull(),
    apartment: text("apartment"),
    city: text("city").notNull(), // municipality / area name
    state: text("state").notNull(), // province name
    postalCode: text("postal_code").notNull().default(""),
    provinceId: text("province_id").references(() => locationProvinces.id, {
      onDelete: "set null",
    }),
    districtId: text("district_id").references(() => locationDistricts.id, {
      onDelete: "set null",
    }),
    areaId: text("area_id").references(() => locationAreas.id, { onDelete: "set null" }),
    district: text("district"),
    ward: text("ward"),
    landmark: text("landmark"),
    country: text("country").notNull().default("Nepal"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [index("idx_addresses_user").on(t.userId)],
);

// ─── Address columns added by migration 0013 ─────────────────────────────────
// Separate table objects (same tables) so existing select() queries keep
// working before the migration runs — see locationAreaMeta in shipping.ts.

/** Frozen address on an order: names + official codes at purchase time */
export type OrderAddressSnapshot = {
  country: "Nepal";
  province: { id: string; name: string; code: string | null };
  district: { id: string; name: string; code: string | null };
  localLevel: { id: string; name: string; code: string | null; type: string | null } | null;
  ward: number | null;
  locality: { id: string | null; name: string; custom: boolean } | null;
  address: string;
  landmark: string | null;
  recipient: { name: string; phone: string };
};

export const orderAddressExt = pgTable("orders", {
  id: text("id").primaryKey(),
  localityId: text("locality_id"),
  locality: text("locality"),
  addressSnapshot: jsonb("address_snapshot").$type<OrderAddressSnapshot>(),
});

export const customerAddressExt = pgTable("customer_addresses", {
  id: text("id").primaryKey(),
  localityId: text("locality_id"),
  locality: text("locality"),
});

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
