/**
 * PROMOTIONS SCHEMA — LightMart
 * Tables: vouchers, voucher_product_restrictions,
 *         voucher_category_restrictions, voucher_uses
 */

import { sql } from "drizzle-orm";
import { text, integer, real, index, uniqueIndex, sqliteTable } from "drizzle-orm/sqlite-core";
import { users } from "./users";
import { orders } from "./commerce";
import { products, categories } from "./catalog";

// ─── vouchers ─────────────────────────────────────────────────────────────────

export const vouchers = sqliteTable(
  "vouchers",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    description: text("description"),
    type: text("type", {
      enum: ["percent", "fixed", "free_shipping"],
    }).notNull(),
    value: real("value").notNull(), // % (0-100) or fixed amount
    minOrderAmount: real("min_order_amount"),
    maxUses: integer("max_uses"), // null = unlimited
    usesCount: integer("uses_count").notNull().default(0),
    perUserLimit: integer("per_user_limit").notNull().default(1),
    validFrom: text("valid_from"),
    validUntil: text("valid_until"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    appliesTo: text("applies_to", {
      enum: ["all", "products", "categories"],
    })
      .notNull()
      .default("all"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_vouchers_code").on(t.code),
    index("idx_vouchers_active").on(t.isActive, t.deletedAt),
  ],
);

// ─── voucher_product_restrictions ─────────────────────────────────────────────

export const voucherProductRestrictions = sqliteTable(
  "voucher_product_restrictions",
  {
    id: text("id").primaryKey(),
    voucherId: text("voucher_id")
      .notNull()
      .references(() => vouchers.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    uniqueIndex("idx_voucher_product").on(t.voucherId, t.productId),
    index("idx_voucher_product_voucher").on(t.voucherId),
  ],
);

// ─── voucher_category_restrictions ───────────────────────────────────────────

export const voucherCategoryRestrictions = sqliteTable(
  "voucher_category_restrictions",
  {
    id: text("id").primaryKey(),
    voucherId: text("voucher_id")
      .notNull()
      .references(() => vouchers.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    uniqueIndex("idx_voucher_category").on(t.voucherId, t.categoryId),
    index("idx_voucher_category_voucher").on(t.voucherId),
  ],
);

// ─── voucher_uses ─────────────────────────────────────────────────────────────

export const voucherUses = sqliteTable(
  "voucher_uses",
  {
    id: text("id").primaryKey(),
    voucherId: text("voucher_id")
      .notNull()
      .references(() => vouchers.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    amount: real("amount").notNull(),
    usedAt: text("used_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    index("idx_voucher_uses_voucher").on(t.voucherId),
    index("idx_voucher_uses_user").on(t.userId),
    index("idx_voucher_uses_order").on(t.orderId),
  ],
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type Voucher = typeof vouchers.$inferSelect;
export type NewVoucher = typeof vouchers.$inferInsert;
export type VoucherProductRestriction = typeof voucherProductRestrictions.$inferSelect;
export type NewVoucherProductRestriction = typeof voucherProductRestrictions.$inferInsert;
export type VoucherCategoryRestriction = typeof voucherCategoryRestrictions.$inferSelect;
export type NewVoucherCategoryRestriction = typeof voucherCategoryRestrictions.$inferInsert;
export type VoucherUse = typeof voucherUses.$inferSelect;
export type NewVoucherUse = typeof voucherUses.$inferInsert;
