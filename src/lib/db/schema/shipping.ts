/**
 * SHIPPING & LOCATION SCHEMA — LightMart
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

// ─── Inferred types ───────────────────────────────────────────────────────────

export type LocationProvince = typeof locationProvinces.$inferSelect;
export type LocationDistrict = typeof locationDistricts.$inferSelect;
export type LocationArea = typeof locationAreas.$inferSelect;
export type DeliveryZone = typeof deliveryZones.$inferSelect;
export type NewDeliveryZone = typeof deliveryZones.$inferInsert;
export type DeliveryZoneLocation = typeof deliveryZoneLocations.$inferSelect;
export type ProductZoneRule = typeof productZoneRules.$inferSelect;
