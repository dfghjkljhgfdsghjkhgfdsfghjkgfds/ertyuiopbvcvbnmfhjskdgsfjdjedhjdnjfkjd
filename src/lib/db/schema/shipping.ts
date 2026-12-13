/**
 * SHIPPING & LOCATION SCHEMA — ADS Wholesaler
 * Tables: location_provinces, location_districts, location_areas,
 *         delivery_zones, delivery_zone_locations, product_zone_rules
 *
 * Locations are reference data (Nepal: province → district → municipality /
 * area). Delivery zones group locations; each zone has a default delivery
 * window and standard charge. Products may override both per zone.
 */

import { sql } from "drizzle-orm";
import {
  text,
  boolean,
  integer,
  doublePrecision,
  index,
  jsonb,
  uniqueIndex,
  pgTable,
} from "drizzle-orm/pg-core";
import { products } from "./catalog";

// ─── location_provinces ───────────────────────────────────────────────────────

export const locationProvinces = pgTable(
  "location_provinces",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    code: text("code"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [uniqueIndex("idx_provinces_name").on(t.name)],
);

// ─── location_districts ───────────────────────────────────────────────────────

export const locationDistricts = pgTable(
  "location_districts",
  {
    id: text("id").primaryKey(),
    provinceId: text("province_id")
      .notNull()
      .references(() => locationProvinces.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [
    index("idx_districts_province").on(t.provinceId),
    uniqueIndex("idx_districts_province_name").on(t.provinceId, t.name),
  ],
);

// ─── location_areas (municipality / city / area) ─────────────────────────────

export const locationAreas = pgTable(
  "location_areas",
  {
    id: text("id").primaryKey(),
    districtId: text("district_id")
      .notNull()
      .references(() => locationDistricts.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type", {
      enum: ["metropolitan", "sub_metropolitan", "municipality", "rural_municipality", "area"],
    })
      .notNull()
      .default("municipality"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index("idx_areas_district").on(t.districtId),
    uniqueIndex("idx_areas_district_name").on(t.districtId, t.name),
  ],
);

// ─── delivery_zones ───────────────────────────────────────────────────────────

export const deliveryZones = pgTable(
  "delivery_zones",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    code: text("code").notNull(),
    description: text("description"),
    /** Higher wins when two zones match a destination equally specifically */
    priority: integer("priority").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    /** Catch-all zone used when no other zone matches the destination */
    isFallback: boolean("is_fallback").notNull().default(false),
    /** Transit time (days after dispatch) */
    minDays: integer("min_days").notNull(),
    maxDays: integer("max_days").notNull(),
    /** Standard delivery charge for this zone */
    standardCharge: doublePrecision("standard_charge").notNull().default(0),
    /** Orders at or above this amount ship free to this zone (null = use store setting) */
    freeShippingAbove: doublePrecision("free_shipping_above"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_delivery_zones_code").on(t.code),
    index("idx_delivery_zones_active").on(t.isActive, t.deletedAt),
  ],
);

// ─── delivery_zone_locations ──────────────────────────────────────────────────
// One row per covered location. Exactly one of province/district/area is set;
// the most specific match wins (area > district > province).

export const deliveryZoneLocations = pgTable(
  "delivery_zone_locations",
  {
    id: text("id").primaryKey(),
    zoneId: text("zone_id")
      .notNull()
      .references(() => deliveryZones.id, { onDelete: "cascade" }),
    provinceId: text("province_id").references(() => locationProvinces.id, {
      onDelete: "cascade",
    }),
    districtId: text("district_id").references(() => locationDistricts.id, {
      onDelete: "cascade",
    }),
    areaId: text("area_id").references(() => locationAreas.id, { onDelete: "cascade" }),
  },
  (t) => [
    index("idx_zone_locations_zone").on(t.zoneId),
    index("idx_zone_locations_province").on(t.provinceId),
    index("idx_zone_locations_district").on(t.districtId),
    index("idx_zone_locations_area").on(t.areaId),
  ],
);

// ─── product_zone_rules ───────────────────────────────────────────────────────
// Per-product overrides for a zone: availability, delivery window, charge.

export const productZoneRules = pgTable(
  "product_zone_rules",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    zoneId: text("zone_id")
      .notNull()
      .references(() => deliveryZones.id, { onDelete: "cascade" }),
    isAvailable: boolean("is_available").notNull().default(true),
    /** Custom transit days (used when the product's delivery_mode = custom) */
    minDays: integer("min_days"),
    maxDays: integer("max_days"),
    /** Custom charge (used when the product's shipping_charge_type = custom) */
    charge: doublePrecision("charge"),
  },
  (t) => [
    uniqueIndex("idx_product_zone_rules_unique").on(t.productId, t.zoneId),
    index("idx_product_zone_rules_zone").on(t.zoneId),
  ],
);

// ─── Nepal address system (migration 0013) ───────────────────────────────────
// Columns added by 0013 to existing tables are declared on separate table
// objects so the long-standing queries (select() on locations / zone rules)
// keep working on a database that has not been migrated yet. Use these only
// after `addressSchemaReady()` (backend/repositories/locations) returns true.

/** Nepali name on provinces */
export const locationProvinceMeta = pgTable("location_provinces", {
  id: text("id").primaryKey(),
  nameNe: text("name_ne"),
});

/** Official code / Nepali name on districts */
export const locationDistrictMeta = pgTable("location_districts", {
  id: text("id").primaryKey(),
  code: text("code"),
  nameNe: text("name_ne"),
});

/** Official data on local levels (municipalities / rural municipalities) */
export const locationAreaMeta = pgTable("location_areas", {
  id: text("id").primaryKey(),
  districtId: text("district_id").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  isActive: boolean("is_active").notNull(),
  sortOrder: integer("sort_order").notNull(),
  code: text("code"),
  nameNe: text("name_ne"),
  aliases: text("aliases").array().notNull(),
  /** null = ward list unknown */
  wardCount: integer("ward_count"),
  /** official | secondary | manual */
  source: text("source").notNull(),
  /** verified | unverified */
  verification: text("verification").notNull(),
  updatedAt: text("updated_at"),
});

/** Ward / locality columns on zone rules */
export const deliveryZoneLocationExt = pgTable("delivery_zone_locations", {
  id: text("id").primaryKey(),
  zoneId: text("zone_id").notNull(),
  wardNumber: integer("ward_number"),
  localityId: text("locality_id"),
});

// ─── location_wards ───────────────────────────────────────────────────────────

export const locationWards = pgTable(
  "location_wards",
  {
    id: text("id").primaryKey(),
    areaId: text("area_id")
      .notNull()
      .references(() => locationAreas.id, { onDelete: "restrict" }),
    number: integer("number").notNull(),
    code: text("code"),
    isActive: boolean("is_active").notNull().default(true),
    source: text("source").notNull().default("manual"),
    verification: text("verification").notNull().default("unverified"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex("idx_wards_area_number").on(t.areaId, t.number)],
);

// ─── location_localities (tole / village / neighbourhood) ────────────────────

export const LOCALITY_TYPES = [
  "neighbourhood",
  "suburb",
  "village",
  "hamlet",
  "locality",
  "town",
  "city",
  "tole",
  "settlement",
  "other",
] as const;
export type LocalityType = (typeof LOCALITY_TYPES)[number];

export const locationLocalities = pgTable(
  "location_localities",
  {
    id: text("id").primaryKey(),
    provinceId: text("province_id")
      .notNull()
      .references(() => locationProvinces.id, { onDelete: "restrict" }),
    districtId: text("district_id")
      .notNull()
      .references(() => locationDistricts.id, { onDelete: "restrict" }),
    areaId: text("area_id").references(() => locationAreas.id, { onDelete: "restrict" }),
    wardNumber: integer("ward_number"),
    name: text("name").notNull(),
    nameNe: text("name_ne"),
    aliases: text("aliases")
      .array()
      .notNull()
      .default(sql`'{}'`),
    searchText: text("search_text").notNull().default(""),
    type: text("type").notNull().default("locality"),
    source: text("source").notNull().default("admin"),
    sourceRef: text("source_ref"),
    /** verified | source (as published, not field-checked) | unverified */
    verification: text("verification").notNull().default("source"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    isActive: boolean("is_active").notNull().default(true),
    mergedIntoId: text("merged_into_id"),
    lastVerifiedAt: text("last_verified_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index("idx_localities_district").on(t.districtId),
    index("idx_localities_area_ward").on(t.areaId, t.wardNumber),
  ],
);

// ─── location_suggestions (customer-typed localities awaiting review) ────────

export const locationSuggestions = pgTable(
  "location_suggestions",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    districtId: text("district_id")
      .notNull()
      .references(() => locationDistricts.id, { onDelete: "cascade" }),
    areaId: text("area_id").references(() => locationAreas.id, { onDelete: "set null" }),
    wardNumber: integer("ward_number"),
    timesSeen: integer("times_seen").notNull().default(1),
    lastUserId: text("last_user_id"),
    lastOrderId: text("last_order_id"),
    /** pending | approved | rejected | merged */
    status: text("status").notNull().default("pending"),
    localityId: text("locality_id"),
    reviewedBy: text("reviewed_by"),
    reviewedAt: text("reviewed_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index("idx_suggestions_status").on(t.status, t.updatedAt)],
);

// ─── location_import_batches ─────────────────────────────────────────────────

export const locationImportBatches = pgTable("location_import_batches", {
  id: text("id").primaryKey(),
  adminId: text("admin_id"),
  /** local_levels | localities */
  level: text("level").notNull(),
  format: text("format").notNull(),
  fileName: text("file_name"),
  sourceName: text("source_name"),
  sourceUrl: text("source_url"),
  license: text("license"),
  datasetVersion: text("dataset_version"),
  status: text("status").notNull(),
  createdCount: integer("created_count").notNull().default(0),
  updatedCount: integer("updated_count").notNull().default(0),
  unchangedCount: integer("unchanged_count").notNull().default(0),
  errorCount: integer("error_count").notNull().default(0),
  errors: jsonb("errors"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`now()`),
});

// ─── Inferred types ───────────────────────────────────────────────────────────

export type LocationProvince = typeof locationProvinces.$inferSelect;
export type LocationDistrict = typeof locationDistricts.$inferSelect;
export type LocationArea = typeof locationAreas.$inferSelect;
export type DeliveryZone = typeof deliveryZones.$inferSelect;
export type NewDeliveryZone = typeof deliveryZones.$inferInsert;
export type DeliveryZoneLocation = typeof deliveryZoneLocations.$inferSelect;
export type ProductZoneRule = typeof productZoneRules.$inferSelect;
export type LocationWard = typeof locationWards.$inferSelect;
export type LocationLocality = typeof locationLocalities.$inferSelect;
export type LocationSuggestion = typeof locationSuggestions.$inferSelect;
export type LocationImportBatch = typeof locationImportBatches.$inferSelect;
