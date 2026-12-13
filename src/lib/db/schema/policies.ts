/**
 * POLICIES SCHEMA — ADS Wholesaler
 * Tables: return_policies
 *
 * Return policies are admin-defined templates ("No Returns", "7 Days Return",
 * "30 Days Return"…). A product uses its own choice, else its category's
 * policy, else the store default (is_default = true).
 */

import { sql } from "drizzle-orm";
import { text, boolean, integer, index, pgTable } from "drizzle-orm/pg-core";

// ─── return_policies ──────────────────────────────────────────────────────────

export const returnPolicies = pgTable(
  "return_policies",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    /** 0 = not returnable */
    returnDays: integer("return_days").notNull().default(0),
    // Accepted reasons
    changeOfMind: boolean("change_of_mind").notNull().default(false),
    damaged: boolean("damaged").notNull().default(true),
    defective: boolean("defective").notNull().default(true),
    wrongItem: boolean("wrong_item").notNull().default(true),
    missingParts: boolean("missing_parts").notNull().default(true),
    // Conditions
    requiresUnused: boolean("requires_unused").notNull().default(true),
    requiresOriginalPackaging: boolean("requires_original_packaging").notNull().default(true),
    requiresTags: boolean("requires_tags").notNull().default(false),
    returnShippingPaidBy: text("return_shipping_paid_by", { enum: ["customer", "store"] })
      .notNull()
      .default("store"),
    description: text("description"),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [index("idx_return_policies_active").on(t.isActive, t.deletedAt)],
);

export type ReturnPolicy = typeof returnPolicies.$inferSelect;
export type NewReturnPolicy = typeof returnPolicies.$inferInsert;
