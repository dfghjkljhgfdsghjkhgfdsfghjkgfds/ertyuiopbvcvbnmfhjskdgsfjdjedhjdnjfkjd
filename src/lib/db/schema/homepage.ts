/**
 * HOMEPAGE SCHEMA — LightMart
 * Tables: hero_banners, promo_banners, featured_sections,
 *         featured_section_products, category_spotlights
 */

import { sql } from "drizzle-orm";
import { text, integer, index, sqliteTable } from "drizzle-orm/sqlite-core";
import { categories } from "./catalog";

// ─── hero_banners ─────────────────────────────────────────────────────────────

export const heroBanners = sqliteTable(
  "hero_banners",
  {
    id: text("id").primaryKey(),
    eyebrow: text("eyebrow"),
    heading: text("heading").notNull(),
    subtext: text("subtext").notNull(),
    ctaLabel: text("cta_label").notNull(),
    ctaHref: text("cta_href").notNull(),
    // JSON: { label: string; href: string } | null
    secondaryCta: text("secondary_cta"),
    imageUrl: text("image_url").notNull(),
    imageAlt: text("image_alt").notNull().default(""),
    bgColorClass: text("bg_color_class").notNull().default("bg-primary"),
    textColorClass: text("text_color_class").notNull().default("text-primary-foreground"),
    accentClass: text("accent_class"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    startsAt: text("starts_at"),
    endsAt: text("ends_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    index("idx_hero_banners_active").on(t.isActive, t.sortOrder),
    index("idx_hero_banners_deleted").on(t.deletedAt),
  ],
);

// ─── promo_banners ────────────────────────────────────────────────────────────

export const promoBanners = sqliteTable(
  "promo_banners",
  {
    id: text("id").primaryKey(),
    label: text("label").notNull(),
    description: text("description").notNull(),
    icon: text("icon", {
      enum: ["shield", "wrench", "zap", "truck", "refresh", "headset", "star"],
    }).notNull(),
    href: text("href"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [index("idx_promo_banners_active").on(t.isActive, t.sortOrder)],
);

// ─── featured_sections ────────────────────────────────────────────────────────

export const featuredSections = sqliteTable(
  "featured_sections",
  {
    id: text("id").primaryKey(),
    heading: text("heading").notNull(),
    subtitle: text("subtitle"),
    strategy: text("strategy", {
      enum: ["manual", "category", "newest", "best-selling", "on-sale", "top-rated"],
    }).notNull(),
    // JSON array of product IDs (used when strategy = "manual")
    productIds: text("product_ids"),
    categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
    limitCount: integer("limit_count").notNull().default(8),
    viewAllHref: text("view_all_href").notNull(),
    badgeLabel: text("badge_label"),
    badgeColor: text("badge_color", { enum: ["sale", "new", "hot", "off"] }),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    index("idx_featured_sections_active").on(t.isActive, t.sortOrder),
    index("idx_featured_sections_category").on(t.categoryId),
  ],
);

// ─── category_spotlights ──────────────────────────────────────────────────────

export const categorySpotlights = sqliteTable(
  "category_spotlights",
  {
    id: text("id").primaryKey(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    imageUrl: text("image_url"),
    productCount: integer("product_count"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    index("idx_spotlights_active").on(t.isActive, t.sortOrder),
    index("idx_spotlights_category").on(t.categoryId),
  ],
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type HeroBanner = typeof heroBanners.$inferSelect;
export type NewHeroBanner = typeof heroBanners.$inferInsert;
export type PromoBanner = typeof promoBanners.$inferSelect;
export type NewPromoBanner = typeof promoBanners.$inferInsert;
export type FeaturedSection = typeof featuredSections.$inferSelect;
export type NewFeaturedSection = typeof featuredSections.$inferInsert;
export type CategorySpotlight = typeof categorySpotlights.$inferSelect;
export type NewCategorySpotlight = typeof categorySpotlights.$inferInsert;
