/**
 * AFTER-SALES SCHEMA — ADS Wholesaler
 * Tables: order_requests (cancellations + returns), chat_threads, chat_messages
 */

import { sql } from "drizzle-orm";
import { text, integer, doublePrecision, index, pgTable } from "drizzle-orm/pg-core";
import { users } from "./users";
import { orders } from "./commerce";

// ─── order_requests ───────────────────────────────────────────────────────────
// One row per cancellation or return request.
//   cancel: requested → completed (auto, before shipping) | rejected
//   return: requested → approved → received → refunded | rejected
//   Either can be withdrawn by the customer while still "requested" → withdrawn.

export const orderRequests = pgTable(
  "order_requests",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type", { enum: ["cancel", "return"] }).notNull(),
    status: text("status", {
      enum: ["requested", "approved", "received", "refunded", "completed", "rejected", "withdrawn"],
    })
      .notNull()
      .default("requested"),
    reason: text("reason").notNull(),
    details: text("details"),
    /** Returns: what the customer asked for */
    resolution: text("resolution", { enum: ["refund", "exchange"] }),
    /** JSON [{ orderItemId, productName, quantity, unitPrice }] */
    items: text("items").notNull(),
    /** JSON string[] of photo URLs (returns) */
    photos: text("photos"),
    refundAmount: doublePrecision("refund_amount").notNull().default(0),
    /** "cod_none" | "bank" | "esewa" | "khalti" | "store_credit" — free text */
    refundMethod: text("refund_method"),
    adminNote: text("admin_note"),
    handledBy: text("handled_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    resolvedAt: text("resolved_at"),
  },
  (t) => [
    index("idx_order_requests_order").on(t.orderId),
    index("idx_order_requests_user").on(t.userId),
    index("idx_order_requests_status").on(t.type, t.status),
  ],
);

// ─── chat_threads ─────────────────────────────────────────────────────────────

export const chatThreads = pgTable(
  "chat_threads",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orderId: text("order_id"),
    productId: text("product_id"),
    subject: text("subject"),
    status: text("status", { enum: ["open", "closed"] })
      .notNull()
      .default("open"),
    lastMessage: text("last_message"),
    lastMessageAt: text("last_message_at")
      .notNull()
      .default(sql`now()`),
    customerUnread: integer("customer_unread").notNull().default(0),
    adminUnread: integer("admin_unread").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index("idx_chat_threads_user").on(t.userId),
    index("idx_chat_threads_last").on(t.lastMessageAt),
  ],
);

// ─── chat_messages ────────────────────────────────────────────────────────────

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => chatThreads.id, { onDelete: "cascade" }),
    sender: text("sender", { enum: ["customer", "seller"] }).notNull(),
    senderId: text("sender_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index("idx_chat_messages_thread").on(t.threadId, t.createdAt)],
);

export type OrderRequest = typeof orderRequests.$inferSelect;
export type ChatThread = typeof chatThreads.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
