/**
 * CATALOG SCHEMA — ADS Wholesaler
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
import { returnPolicies } from "./policies";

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
    /** Return policy for products in this category (null = store default) */
    returnPolicyId: text("return_policy_id").references(() => returnPolicies.id, {
      onDelete: "set null",
    }),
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
    /** Keep selling when stock reaches 0 (pre-order / back-order) */
    allowBackorder: boolean("allow_backorder").notNull().default(false),
    /** "Only N left" threshold for this product (null = store setting) */
    lowStockThreshold: integer("low_stock_threshold"),
    // Social proof
    rating: doublePrecision("rating").notNull().default(0),
    ratingsCount: integer("ratings_count").notNull().default(0),
    soldCount: integer("sold_count").notNull().default(0),
    // Display
    badgeLabel: text("badge_label"),
    badgeTone: text("badge_tone", { enum: ["sale", "new", "off", "hot", "custom"] }),
    /** Background colour of a "custom" badge (#hex) */
    badgeColor: text("badge_color"),
    isPublished: boolean("is_published").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    // Shipping
    /** Weight of one unit (kg) — used for shipping */
    weightKg: doublePrecision("weight_kg"),
    /** Weight of the whole product / pack (kg), shown to customers */
    packageWeightKg: doublePrecision("package_weight_kg"),
    /** Mirrors shipping_charge_type = "free" (kept for older readers) */
    freeShipping: boolean("free_shipping").notNull().default(false),
    /** standard = zone's standard charge · custom = product_zone_rules.charge · free */
    shippingChargeType: text("shipping_charge_type", { enum: ["standard", "custom", "free"] })
      .notNull()
      .default("standard"),
    /** default = zone delivery times · custom = product_zone_rules min/max days */
    deliveryMode: text("delivery_mode", { enum: ["default", "custom"] })
      .notNull()
      .default("default"),
    /** Days to pack & dispatch (null = store setting) */
    processingDays: integer("processing_days"),
    // Returns: inherit (category → store default) · policy (return_policy_id) · custom
    returnMode: text("return_mode", { enum: ["inherit", "policy", "custom"] })
      .notNull()
      .default("inherit"),
    returnPolicyId: text("return_policy_id").references(() => returnPolicies.id, {
      onDelete: "set null",
    }),
    returnCustomDays: integer("return_custom_days"),
    returnCustomNote: text("return_custom_note"),
    /** What the customer can get for a return */
    returnResolution: text("return_resolution", { enum: ["refund", "exchange", "both"] })
      .notNull()
      .default("both"),
    // Warranty (separate from returns)
    warrantyType: text("warranty_type", { enum: ["none", "seller", "brand", "custom"] })
      .notNull()
      .default("none"),
    warrantyDuration: integer("warranty_duration"),
    warrantyUnit: text("warranty_unit", { enum: ["days", "months", "years"] }),
    warrantyTerms: text("warranty_terms"),
    // Guarantee
    guaranteeType: text("guarantee_type", { enum: ["none", "available", "custom"] })
      .notNull()
      .default("none"),
    guaranteeDuration: integer("guarantee_duration"),
    guaranteeUnit: text("guarantee_unit", { enum: ["days", "months", "years"] }),
    guaranteeTerms: text("guarantee_terms"),
    // Expiry (consumables) — not the same as warranty
    expiryMode: text("expiry_mode", { enum: ["none", "fixed", "shelf_life"] })
      .notNull()
      .default("none"),
    expiryDate: text("expiry_date"),
    shelfLifeValue: integer("shelf_life_value"),
    shelfLifeUnit: text("shelf_life_unit", { enum: ["days", "months", "years"] }),
    showExpiry: boolean("show_expiry").notNull().default(true),
    // Tags (JSON array of strings)
    tags: text("tags").notNull().default("[]"),
    // Product videos — JSON array of YouTube watch URLs
    videoUrls: text("video_urls").notNull().default("[]"),
    // Product page gallery order — JSON array of "image:<url>" / "video:<youtube id>"
    mediaOrder: text("media_order").notNull().default("[]"),
    // SEO
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    seoKeywords: text("seo_keywords"),
    // Show each value of this option (e.g. "colour") as its own card in listings
    splitVariantsBy: text("split_variants_by"),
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
    index("idx_products_return_policy").on(t.returnPolicyId),
  ],
);

/** Extra category placements for products. The product's categoryId remains its primary category. */
export const productCategories = pgTable(
  "product_categories",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex("idx_product_categories_unique").on(t.productId, t.categoryId),
    index("idx_product_categories_product").on(t.productId),
    index("idx_product_categories_category").on(t.categoryId),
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
    /** JSON string[] — gallery shown when this value is selected (e.g. a colour) */
    imageUrls: text("image_urls").notNull().default("[]"),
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
    lowStockThreshold: integer("low_stock_threshold"),
    barcode: text("barcode"),
    weightKg: doublePrecision("weight_kg"),
    /** JSON string[] — images for this exact combination */
    imageUrls: text("image_urls").notNull().default("[]"),
    /** Disabled combinations stay on record but can't be bought */
    isActive: boolean("is_active").notNull().default(true),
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
  (t) => [index("idx_variants_product").on(t.productId), uniqueIndex("idx_variants_sku").on(t.sku)],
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
export type ProductCategory = typeof productCategories.$inferSelect;
export type NewProductCategory = typeof productCategories.$inferInsert;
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
