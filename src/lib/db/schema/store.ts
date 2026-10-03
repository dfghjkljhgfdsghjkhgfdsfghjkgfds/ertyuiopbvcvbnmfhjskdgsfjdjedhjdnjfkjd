/**
 * STORE SCHEMA — LightMart
 * Tables: store_settings, shipping_zones, shipping_methods, tax_rules,
 *         payment_method_configs, seo_settings, media_files, audit_logs,
 *         admin_notifications
 */

import { sql } from "drizzle-orm";
import { text, integer, real, index, uniqueIndex, sqliteTable } from "drizzle-orm/sqlite-core";
import { users } from "./users";

// ─── store_settings ───────────────────────────────────────────────────────────
// Key/value store for all configurable store settings.
// Keys are dotted paths: "store.name", "shipping.freeThreshold", etc.

export const storeSettings = sqliteTable(
  "store_settings",
  {
    key: text("key").primaryKey(),
    value: text("value").notNull(), // JSON value
    description: text("description"),
    updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [index("idx_store_settings_key").on(t.key)],
);

// ─── shipping_zones ───────────────────────────────────────────────────────────

export const shippingZones = sqliteTable("shipping_zones", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  countries: text("countries").notNull().default("[]"), // JSON array of country codes
  regions: text("regions"), // JSON array
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  deletedAt: text("deleted_at"),
});

// ─── shipping_methods ─────────────────────────────────────────────────────────

export const shippingMethods = sqliteTable(
  "shipping_methods",
  {
    id: text("id").primaryKey(),
    zoneId: text("zone_id")
      .notNull()
      .references(() => shippingZones.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type", {
      enum: ["flat_rate", "free", "weight_based"],
    }).notNull(),
    cost: real("cost").notNull().default(0),
    freeAbove: real("free_above"),
    minWeightKg: real("min_weight_kg"),
    maxWeightKg: real("max_weight_kg"),
    estimatedDays: text("estimated_days"), // e.g. "3-5 days"
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [index("idx_shipping_methods_zone").on(t.zoneId)],
);

// ─── tax_rules ────────────────────────────────────────────────────────────────

export const taxRules = sqliteTable("tax_rules", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  rate: real("rate").notNull(), // e.g. 0.13 for 13%
  countries: text("countries").notNull().default("[]"), // JSON array
  isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  deletedAt: text("deleted_at"),
});

// ─── payment_method_configs ───────────────────────────────────────────────────

export const paymentMethodConfigs = sqliteTable(
  "payment_method_configs",
  {
    id: text("id").primaryKey(),
    methodId: text("method_id").notNull(), // matches PaymentMethodId
    label: text("label").notNull(),
    isAvailable: integer("is_available", { mode: "boolean" }).notNull().default(false),
    // Store API key reference name only — never store key values here
    providerKey: text("provider_key"),
    // JSON config blob (provider-specific, no secrets)
    config: text("config").notNull().default("{}"),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [uniqueIndex("idx_payment_method_id").on(t.methodId)],
);

// ─── seo_settings ─────────────────────────────────────────────────────────────

export const seoSettings = sqliteTable(
  "seo_settings",
  {
    id: text("id").primaryKey(),
    entityType: text("entity_type").notNull(), // 'page' | 'product' | 'category'
    entityId: text("entity_id"), // null = site-wide default
    metaTitle: text("meta_title"),
    metaDescription: text("meta_description"),
    ogTitle: text("og_title"),
    ogDescription: text("og_description"),
    ogImageUrl: text("og_image_url"),
    canonicalUrl: text("canonical_url"),
    robots: text("robots").notNull().default("index,follow"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [index("idx_seo_entity").on(t.entityType, t.entityId)],
);

// ─── media_files ──────────────────────────────────────────────────────────────

export const mediaFiles = sqliteTable(
  "media_files",
  {
    id: text("id").primaryKey(),
    filename: text("filename").notNull(), // storage key / path
    originalName: text("original_name").notNull(), // original upload filename
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    url: text("url").notNull(), // public serving URL
    storageKey: text("storage_key").notNull(), // R2 object key or local path
    altText: text("alt_text"),
    uploadedBy: text("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    index("idx_media_uploaded_by").on(t.uploadedBy),
    index("idx_media_mime").on(t.mimeType),
    index("idx_media_deleted").on(t.deletedAt),
  ],
);

// ─── audit_logs ───────────────────────────────────────────────────────────────

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action", {
      enum: [
        "create",
        "update",
        "delete",
        "login",
        "logout",
        "login_failed",
        "status_change",
        "publish",
        "unpublish",
      ],
    }).notNull(),
    resource: text("resource").notNull(), // table / domain name
    resourceId: text("resource_id"),
    oldValue: text("old_value"), // JSON snapshot before change
    newValue: text("new_value"), // JSON snapshot after change
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    index("idx_audit_user").on(t.userId),
    index("idx_audit_resource").on(t.resource, t.resourceId),
    index("idx_audit_created").on(t.createdAt),
    index("idx_audit_action").on(t.action),
  ],
);

// ─── admin_notifications ─────────────────────────────────────────────────────

export const adminNotifications = sqliteTable(
  "admin_notifications",
  {
    id: text("id").primaryKey(),
    type: text("type", {
      enum: [
        "new_order",
        "low_stock",
        "new_review",
        "new_customer",
        "order_cancelled",
        "payment_failed",
      ],
    }).notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    // JSON metadata (e.g. { orderId: "LM-..." })
    metadata: text("metadata").notNull().default("{}"),
    isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
    readBy: text("read_by").references(() => users.id, { onDelete: "set null" }),
    readAt: text("read_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    index("idx_notifications_unread").on(t.isRead, t.createdAt),
    index("idx_notifications_type").on(t.type),
  ],
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type StoreSetting = typeof storeSettings.$inferSelect;
export type NewStoreSetting = typeof storeSettings.$inferInsert;
export type ShippingZone = typeof shippingZones.$inferSelect;
export type NewShippingZone = typeof shippingZones.$inferInsert;
export type ShippingMethod = typeof shippingMethods.$inferSelect;
export type NewShippingMethod = typeof shippingMethods.$inferInsert;
export type TaxRule = typeof taxRules.$inferSelect;
export type NewTaxRule = typeof taxRules.$inferInsert;
export type PaymentMethodConfig = typeof paymentMethodConfigs.$inferSelect;
export type NewPaymentMethodConfig = typeof paymentMethodConfigs.$inferInsert;
export type SeoSetting = typeof seoSettings.$inferSelect;
export type NewSeoSetting = typeof seoSettings.$inferInsert;
export type MediaFile = typeof mediaFiles.$inferSelect;
export type NewMediaFile = typeof mediaFiles.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
export type AdminNotification = typeof adminNotifications.$inferSelect;
export type NewAdminNotification = typeof adminNotifications.$inferInsert;
