/**
 * USERS SCHEMA — ADS Wholesaler
 * Tables: users, refresh_tokens, admin_sessions, password_resets
 */

import { sql } from "drizzle-orm";
import { text, boolean, integer, index, uniqueIndex, pgTable } from "drizzle-orm/pg-core";

// ─── users ────────────────────────────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", {
      enum: [
        "customer",
        "admin",
        "editor",
        "viewer",
        "super_admin",
        "catalog_manager",
        "order_manager",
        "content_manager",
        "customer_support",
      ],
    })
      .notNull()
      .default("customer"),
    isActive: boolean("is_active").notNull().default(true),
    avatarUrl: text("avatar_url"),
    phone: text("phone"),
    gender: text("gender"), // "male" | "female" | "other" — free text, optional
    dateOfBirth: text("date_of_birth"), // YYYY-MM-DD
    /** B2B wholesale — business details given at registration */
    businessName: text("business_name"),
    businessType: text("business_type"),
    /** Texas sales-tax permit / resale certificate number (optional) */
    taxId: text("tax_id"),
    /** Wholesale approval: new accounts wait for staff before seeing prices or ordering */
    businessStatus: text("business_status", { enum: ["pending", "approved", "rejected"] })
      .notNull()
      .default("pending"),
    /** Resale certificate on file — no sales tax is charged on this customer's orders */
    taxExempt: boolean("tax_exempt").notNull().default(false),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_users_email").on(t.email),
    index("idx_users_role").on(t.role),
    index("idx_users_deleted").on(t.deletedAt),
  ],
);

// ─── refresh_tokens ───────────────────────────────────────────────────────────

export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    deviceInfo: text("device_info"),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex("idx_refresh_token_hash").on(t.tokenHash),
    index("idx_refresh_user").on(t.userId),
  ],
);

// ─── admin_sessions ───────────────────────────────────────────────────────────

export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    lastActive: text("last_active")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index("idx_admin_sessions_user").on(t.userId)],
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type RefreshToken = typeof refreshTokens.$inferSelect;
export type NewRefreshToken = typeof refreshTokens.$inferInsert;
export type AdminSession = typeof adminSessions.$inferSelect;
export type NewAdminSession = typeof adminSessions.$inferInsert;

// ─── password_resets ──────────────────────────────────────────────────────────
// "Forgot password" one-time codes. Only a hash of the 6-digit code is stored.

export const passwordResets = pgTable(
  "password_resets",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: text("expires_at").notNull(),
    usedAt: text("used_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index("idx_password_resets_user").on(t.userId)],
);
