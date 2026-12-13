/**
 * PROMOTIONS SCHEMA — ADS Wholesaler
 * Tables: vouchers, voucher_product_restrictions,
 *         voucher_category_restrictions, voucher_user_restrictions, voucher_uses
 */

import { sql } from "drizzle-orm";
import {
  text,
  boolean,
  integer,
  doublePrecision,
  index,
  uniqueIndex,
  pgTable,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { orders } from "./commerce";
import { products, categories } from "./catalog";

// ─── vouchers ─────────────────────────────────────────────────────────────────

export const vouchers = pgTable(
  "vouchers",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    description: text("description"),
    type: text("type", {
      enum: ["percent", "fixed", "free_shipping"],
    }).notNull(),
    value: doublePrecision("value").notNull(), // % (0-100) or fixed amount
    minOrderAmount: doublePrecision("min_order_amount"),
    maxUses: integer("max_uses"), // null = unlimited
    usesCount: integer("uses_count").notNull().default(0),
    perUserLimit: integer("per_user_limit").notNull().default(1),
    validFrom: text("valid_from"),
    validUntil: text("valid_until"),
    isActive: boolean("is_active").notNull().default(true),
    appliesTo: text("applies_to", {
      enum: ["all", "products", "categories"],
    })
      .notNull()
      .default("all"),
    // Who may redeem: everyone, or only the users listed in voucher_user_restrictions
    audience: text("audience", { enum: ["all", "users"] })
      .notNull()
      .default("all"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_vouchers_code").on(t.code),
    index("idx_vouchers_active").on(t.isActive, t.deletedAt),
  ],
);

// ─── voucher_product_restrictions ─────────────────────────────────────────────

export const voucherProductRestrictions = pgTable(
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
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex("idx_voucher_product").on(t.voucherId, t.productId),
    index("idx_voucher_product_voucher").on(t.voucherId),
  ],
);

// ─── voucher_category_restrictions ───────────────────────────────────────────

export const voucherCategoryRestrictions = pgTable(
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
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex("idx_voucher_category").on(t.voucherId, t.categoryId),
    index("idx_voucher_category_voucher").on(t.voucherId),
  ],
);

// ─── voucher_user_restrictions ───────────────────────────────────────────────
// Customer accounts allowed to redeem a voucher when vouchers.audience = "users".

export const voucherUserRestrictions = pgTable(
  "voucher_user_restrictions",
  {
    id: text("id").primaryKey(),
    voucherId: text("voucher_id")
      .notNull()
      .references(() => vouchers.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex("idx_voucher_user").on(t.voucherId, t.userId),
    index("idx_voucher_user_voucher").on(t.voucherId),
    index("idx_voucher_user_user").on(t.userId),
  ],
);

// ─── voucher_uses ─────────────────────────────────────────────────────────────

export const voucherUses = pgTable(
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
    amount: doublePrecision("amount").notNull(),
    usedAt: text("used_at")
      .notNull()
      .default(sql`now()`),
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
export type VoucherUserRestriction = typeof voucherUserRestrictions.$inferSelect;
export type NewVoucherUserRestriction = typeof voucherUserRestrictions.$inferInsert;
export type VoucherUse = typeof voucherUses.$inferSelect;
export type NewVoucherUse = typeof voucherUses.$inferInsert;
