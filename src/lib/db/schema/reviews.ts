/**
 * REVIEWS SCHEMA — LightMart
 * Tables: reviews
 */

import { sql } from "drizzle-orm";
import { text, integer, index, sqliteTable } from "drizzle-orm/sqlite-core";
import { products } from "./catalog";
import { users } from "./users";

// ─── reviews ──────────────────────────────────────────────────────────────────

export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    reviewerName: text("reviewer_name").notNull(),
    reviewerEmail: text("reviewer_email"),
    rating: integer("rating").notNull(), // 1–5
    title: text("title"),
    body: text("body"),
    status: text("status", {
      enum: ["pending", "approved", "rejected"],
    })
      .notNull()
      .default("pending"),
    isVerifiedPurchase: integer("is_verified_purchase", { mode: "boolean" })
      .notNull()
      .default(false),
    helpfulCount: integer("helpful_count").notNull().default(0),
    adminNote: text("admin_note"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    index("idx_reviews_product").on(t.productId),
    index("idx_reviews_user").on(t.userId),
    index("idx_reviews_status").on(t.status, t.deletedAt),
    index("idx_reviews_created").on(t.createdAt),
  ],
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type Review = typeof reviews.$inferSelect;
export type NewReview = typeof reviews.$inferInsert;
