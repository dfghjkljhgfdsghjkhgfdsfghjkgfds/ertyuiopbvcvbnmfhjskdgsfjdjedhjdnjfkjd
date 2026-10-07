/**
 * CATALOG SCHEMA — LightMart
 * Tables: categories, subcategories, brands, products, product_images,
 *         product_attributes, attribute_options, product_variants,
 *         product_specifications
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

// ─── categories ───────────────────────────────────────────────────────────────

export const categories = pgTable(
  "categories",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    label: text("label").notNull(),
    icon: text("icon").notNull(), // CategoryIconKey
    imageUrl: text("image_url"),
    highlight: boolean("highlight").notNull().default(false),
    navOrder: integer("nav_order").notNull().default(50),
    isActive: boolean("is_active").notNull().default(true),
    // SEO & content fields
    description: text("description"),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    seoKeywords: text("seo_keywords"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_categories_slug").on(t.slug),
    index("idx_categories_active").on(t.isActive, t.deletedAt),
    index("idx_categories_nav_order").on(t.navOrder),
  ],
);

// ─── subcategories ────────────────────────────────────────────────────────────

export const subcategories = pgTable(
  "subcategories",
  {
    id: text("id").primaryKey(),
    parentId: text("parent_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    label: text("label").notNull(),
    imageUrl: text("image_url"),
    navOrder: integer("nav_order").notNull().default(50),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_subcategories_parent_slug").on(t.parentId, t.slug),
    index("idx_subcategories_parent").on(t.parentId),
  ],
);

// ─── brands ───────────────────────────────────────────────────────────────────

export const brands = pgTable(
  "brands",
  {
    id: text("id").primaryKey(), // URL-safe slug
    name: text("name").notNull(),
    slug: text("slug"), // separate URL slug (defaults to id if null)
    logoUrl: text("logo_url"),
    tagline: text("tagline"),
    description: text("description"),
    websiteUrl: text("website_url"),
    shopUrl: text("shop_url").notNull(),
    featured: boolean("featured").notNull().default(false),
    productCount: integer("product_count"),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    // SEO fields
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_brands_id").on(t.id),
    index("idx_brands_featured").on(t.featured, t.isActive),
  ],
);

// ─── products ─────────────────────────────────────────────────────────────────

export const products = pgTable(
  "products",
  {
    id: text("id").primaryKey(), // URL-safe slug used in /product/:id
    name: text("name").notNull(),
    shortDescription: text("short_description").notNull().default(""),
    longDescription: text("long_description").notNull().default(""),
    brandId: text("brand_id").references(() => brands.id, { onDelete: "set null" }),
    sku: text("sku"),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    subcategoryId: text("subcategory_id").references(() => subcategories.id, {
      onDelete: "set null",
    }),
    // Pricing
    price: doublePrecision("price").notNull(),
    compareAtPrice: doublePrecision("compare_at_price"),
    discountPercent: doublePrecision("discount_percent"),
    // Inventory
    stockQty: integer("stock_qty"),
    trackInventory: boolean("track_inventory").notNull().default(true),
    // Social proof
    rating: doublePrecision("rating").notNull().default(0),
    ratingsCount: integer("ratings_count").notNull().default(0),
    soldCount: integer("sold_count").notNull().default(0),
    // Display
    badgeLabel: text("badge_label"),
    badgeTone: text("badge_tone", { enum: ["sale", "new", "off", "hot"] }),
    isPublished: boolean("is_published").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    // Shipping
    weightKg: doublePrecision("weight_kg"),
    freeShipping: boolean("free_shipping").notNull().default(false),
    // Tags (JSON array of strings)
    tags: text("tags").notNull().default("[]"),
    // SEO
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    seoKeywords: text("seo_keywords"),
    // Timestamps
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    deletedAt: text("deleted_at"),
  },
  (t) => [
    uniqueIndex("idx_products_id").on(t.id),
    index("idx_products_sku").on(t.sku),
    index("idx_products_category").on(t.categoryId),
    index("idx_products_brand").on(t.brandId),
    index("idx_products_published").on(t.isPublished, t.deletedAt),
    index("idx_products_featured").on(t.isFeatured, t.isPublished),
    index("idx_products_sold_count").on(t.soldCount),
    index("idx_products_price").on(t.price),
    index("idx_products_rating").on(t.rating),
    index("idx_products_created").on(t.createdAt),
  ],
);

// ─── product_images ───────────────────────────────────────────────────────────

export const productImages = pgTable(
  "product_images",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    alt: text("alt").notNull().default(""),
    isPrimary: boolean("is_primary").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index("idx_product_images_product").on(t.productId),
    index("idx_product_images_primary").on(t.productId, t.isPrimary),
  ],
);

// ─── product_attributes ───────────────────────────────────────────────────────

export const productAttributes = pgTable(
  "product_attributes",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(), // URL-safe e.g. "wattage"
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index("idx_attributes_product").on(t.productId),
    uniqueIndex("idx_attributes_product_slug").on(t.productId, t.slug),
  ],
);

// ─── attribute_options ────────────────────────────────────────────────────────

export const attributeOptions = pgTable(
  "attribute_options",
  {
    id: text("id").primaryKey(),
    attributeId: text("attribute_id")
      .notNull()
      .references(() => productAttributes.id, { onDelete: "cascade" }),
    value: text("value").notNull(),
    label: text("label").notNull(),
    swatch: text("swatch"), // hex colour
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index("idx_attr_options_attribute").on(t.attributeId)],
);

// ─── product_variants ─────────────────────────────────────────────────────────

export const productVariants = pgTable(
  "product_variants",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sku: text("sku"),
    price: doublePrecision("price").notNull(),
    compareAtPrice: doublePrecision("compare_at_price"),
    stockQty: integer("stock_qty"),
    // JSON: { [attributeSlug]: selectedValue }
    attributes: text("attributes").notNull().default("{}"),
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
    index("idx_variants_product").on(t.productId),
    uniqueIndex("idx_variants_sku").on(t.sku),
  ],
);

// ─── product_specifications ──────────────────────────────────────────────────
// Key-value spec rows grouped by group_name (e.g. "Electrical", "Physical")

export const productSpecifications = pgTable(
  "product_specifications",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    groupName: text("group_name").notNull().default("General"),
    label: text("label").notNull(),
    value: text("value").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index("idx_specs_product").on(t.productId)],
);

// ─── Inferred types ───────────────────────────────────────────────────────────

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Subcategory = typeof subcategories.$inferSelect;
export type NewSubcategory = typeof subcategories.$inferInsert;
export type Brand = typeof brands.$inferSelect;
export type NewBrand = typeof brands.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type ProductImage = typeof productImages.$inferSelect;
export type NewProductImage = typeof productImages.$inferInsert;
export type ProductAttribute = typeof productAttributes.$inferSelect;
export type NewProductAttribute = typeof productAttributes.$inferInsert;
export type AttributeOption = typeof attributeOptions.$inferSelect;
export type NewAttributeOption = typeof attributeOptions.$inferInsert;
export type ProductVariant = typeof productVariants.$inferSelect;
export type NewProductVariant = typeof productVariants.$inferInsert;
export type ProductSpecification = typeof productSpecifications.$inferSelect;
export type NewProductSpecification = typeof productSpecifications.$inferInsert;
