/**
 * REVIEWS SCHEMA — ADS Wholesaler
 * Tables: reviews
 */

import { sql } from "drizzle-orm";
import { text, boolean, integer, index, pgTable } from "drizzle-orm/pg-core";
import { products } from "./catalog";
import { users } from "./users";

// ─── reviews ──────────────────────────────────────────────────────────────────

export const reviews = pgTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    reviewerName: text("reviewer_name").notNull(),
    /** Legacy: no longer collected. Kept so historical rows stay intact. */
    reviewerEmail: text("reviewer_email"),
    rating: integer("rating").notNull(), // 1–5
    title: text("title"),
    body: text("body"),
    status: text("status", {
      enum: ["pending", "approved", "rejected"],
    })
      .notNull()
      .default("pending"),
    isVerifiedPurchase: boolean("is_verified_purchase").notNull().default(false),
    helpfulCount: integer("helpful_count").notNull().default(0),
    /** Pinned reviews are shown first on the product page (admin-controlled) */
    isPinned: boolean("is_pinned").notNull().default(false),
    pinnedAt: text("pinned_at"),
    adminNote: text("admin_note"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    index("idx_reviews_product").on(t.productId),
    index("idx_reviews_user").on(t.userId),
    index("idx_reviews_status").on(t.status, t.deletedAt),
    index("idx_reviews_created").on(t.createdAt),
  ],
);

// ─── review_images ────────────────────────────────────────────────────────────

export const reviewImages = pgTable(
  "review_images",
  {
    id: text("id").primaryKey(),
    reviewId: text("review_id")
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    storageKey: text("storage_key").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index("idx_review_images_review").on(t.reviewId)],
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type Review = typeof reviews.$inferSelect;
export type NewReview = typeof reviews.$inferInsert;
export type ReviewImage = typeof reviewImages.$inferSelect;
