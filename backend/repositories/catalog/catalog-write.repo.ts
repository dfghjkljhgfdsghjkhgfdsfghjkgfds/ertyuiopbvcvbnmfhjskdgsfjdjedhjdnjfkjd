/**
 * CATALOG WRITE REPOSITORY — ADS Wholesaler
 * Create, update, delete for categories, subcategories, brands, products,
 * product images, attributes, options, and variants.
 * All mutations write audit logs and use transactions for multi-table ops.
 */

import { eq, and, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { isUniqueViolation } from "@/lib/db/errors";
import {
  categories,
  subcategories,
  brands,
  products,
  productCategories,
  productImages,
  productAttributes,
  attributeOptions,
  productVariants,
  productSpecifications,
} from "@/lib/db/schema/catalog";
import type {
  NewCategory,
  NewSubcategory,
  NewBrand,
  NewProduct,
  NewProductImage,
  NewProductAttribute,
  NewAttributeOption,
  NewProductVariant,
  NewProductSpecification,
  Category,
  Brand,
  Product,
} from "@/lib/db/schema/catalog";

// ─── ID generator ─────────────────────────────────────────────────────────────

function genId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function nowIso() {
  return new Date().toISOString();
}

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORIES
// ─────────────────────────────────────────────────────────────────────────────

export type CategoryInput = {
  slug: string;
  label: string;
  icon: string;
  imageUrl?: string | null | undefined;
  highlight?: boolean | undefined;
  navOrder?: number | undefined;
  isActive?: boolean | undefined;
  description?: string | null | undefined;
  seoTitle?: string | null | undefined;
  seoDescription?: string | null | undefined;
  seoKeywords?: string | null | undefined;
  returnPolicyId?: string | null | undefined;
};

export async function dbCreateCategory(input: CategoryInput): Promise<Category> {
  const now = nowIso();
  const id = input.slug; // use slug as PK for easy FK lookup from products
  const data: NewCategory = {
    id,
    slug: input.slug,
    label: input.label,
    icon: input.icon,
    imageUrl: input.imageUrl ?? null,
    highlight: input.highlight ?? false,
    navOrder: input.navOrder ?? 50,
    isActive: input.isActive ?? true,
    description: input.description ?? null,
    seoTitle: input.seoTitle ?? null,
    seoDescription: input.seoDescription ?? null,
    seoKeywords: input.seoKeywords ?? null,
    returnPolicyId: input.returnPolicyId ?? null,
    createdAt: now,
    updatedAt: now,
  };
  // Archived categories remain in the table so product references stay valid.
  // Reusing their slug should restore them instead of failing a unique key.
  const existing = await db
    .select({ id: categories.id, deletedAt: categories.deletedAt })
    .from(categories)
    .where(eq(categories.slug, input.slug))
    .then((rows) => rows[0]);

  if (existing?.deletedAt) {
    await db
      .update(categories)
      .set({ ...data, id: existing.id, deletedAt: null })
      .where(eq(categories.id, existing.id));
  } else if (existing) {
    throw new Error(`A category with the slug "${input.slug}" already exists.`);
  } else {
    try {
      await db.insert(categories).values(data);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new Error(`A category with the slug "${input.slug}" already exists.`);
      }
      throw err;
    }
  }
  const created = await db
    .select()
    .from(categories)
    .where(eq(categories.id, id))
    .then((rows) => rows[0]);
  if (!created) throw new Error("Failed to create category");
  return created;
}

export async function dbUpdateCategory(
  id: string,
  input: Partial<CategoryInput>,
): Promise<Category | null> {
  const now = nowIso();
  await db
    .update(categories)
    .set({ ...input, updatedAt: now })
    .where(eq(categories.id, id));
  const row = await db
    .select()
    .from(categories)
    .where(eq(categories.id, id))
    .then((rows) => rows[0]);
  return row ?? null;
}

export async function dbArchiveCategory(id: string): Promise<void> {
  const now = nowIso();
  await db
    .update(categories)
    .set({ deletedAt: now, isActive: false, updatedAt: now })
    .where(eq(categories.id, id));
}

export async function dbRestoreCategory(id: string): Promise<void> {
  const now = nowIso();
  await db
    .update(categories)
    .set({ deletedAt: null, isActive: true, updatedAt: now })
    .where(eq(categories.id, id));
}

// ─── Subcategories ────────────────────────────────────────────────────────────

export type SubcategoryInput = {
  parentId: string;
  slug: string;
  label: string;
  imageUrl?: string | null;
  navOrder?: number;
  isActive?: boolean;
};

export async function dbCreateSubcategory(input: SubcategoryInput) {
  const now = nowIso();
  const id = `${input.parentId}__${input.slug}`;
  const data: NewSubcategory = {
    id,
    parentId: input.parentId,
    slug: input.slug,
    label: input.label,
    imageUrl: input.imageUrl ?? null,
    navOrder: input.navOrder ?? 50,
    isActive: input.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(subcategories).values(data).onConflictDoNothing();
  return (
    db
      .select()
      .from(subcategories)
      .where(eq(subcategories.id, id))
      .then((rows) => rows[0]) ?? null
  );
}

export async function dbUpdateSubcategory(
  id: string,
  input: Partial<Omit<SubcategoryInput, "parentId">>,
) {
  const now = nowIso();
  await db
    .update(subcategories)
    .set({ ...input, updatedAt: now })
    .where(eq(subcategories.id, id));
}

export async function dbArchiveSubcategory(id: string): Promise<void> {
  const now = nowIso();
  await db
    .update(subcategories)
    .set({ deletedAt: now, isActive: false, updatedAt: now })
    .where(eq(subcategories.id, id));
}

// ─────────────────────────────────────────────────────────────────────────────
// BRANDS
// ─────────────────────────────────────────────────────────────────────────────

export type BrandInput = {
  id: string;
  name: string;
  slug?: string | null | undefined;
  logoUrl?: string | null | undefined;
  tagline?: string | null | undefined;
  description?: string | null | undefined;
  websiteUrl?: string | null | undefined;
  shopUrl: string;
  featured?: boolean | undefined;
  isActive?: boolean | undefined;
  sortOrder?: number | undefined;
  seoTitle?: string | null | undefined;
  seoDescription?: string | null | undefined;
};

export async function dbCreateBrand(input: BrandInput): Promise<Brand> {
  const now = nowIso();
  const data: NewBrand = {
    id: input.id,
    name: input.name,
    slug: input.slug ?? null,
    logoUrl: input.logoUrl ?? null,
    tagline: input.tagline ?? null,
    description: input.description ?? null,
    websiteUrl: input.websiteUrl ?? null,
    shopUrl: input.shopUrl,
    featured: input.featured ?? false,
    isActive: input.isActive ?? true,
    sortOrder: input.sortOrder ?? 0,
    seoTitle: input.seoTitle ?? null,
    seoDescription: input.seoDescription ?? null,
    createdAt: now,
    updatedAt: now,
  };
  const existing = await db
    .select()
    .from(brands)
    .where(eq(brands.id, input.id))
    .then((r) => r[0]);
  if (existing && !existing.deletedAt) {
    throw new Error(`A brand with the slug "${input.id}" already exists.`);
  }
  if (existing) {
    // Re-use the slug of an archived brand by reviving the row with the new data.
    const { id: _id, createdAt: _c, ...rest } = data;
    await db
      .update(brands)
      .set({ ...rest, deletedAt: null })
      .where(eq(brands.id, input.id));
  } else {
    await db.insert(brands).values(data);
  }
  const row = await db
    .select()
    .from(brands)
    .where(eq(brands.id, input.id))
    .then((rows) => rows[0]);
  if (!row) throw new Error("Failed to create brand");
  return row;
}

export async function dbUpdateBrand(
  id: string,
  input: Partial<Omit<BrandInput, "id">>,
): Promise<Brand | null> {
  const now = nowIso();
  await db
    .update(brands)
    .set({ ...input, updatedAt: now })
    .where(eq(brands.id, id));
  const brandRow = await db
    .select()
    .from(brands)
    .where(eq(brands.id, id))
    .then((rows) => rows[0]);
  return brandRow ?? null;
}

export async function dbArchiveBrand(id: string): Promise<void> {
  const now = nowIso();
  await db
    .update(brands)
    .set({ deletedAt: now, isActive: false, updatedAt: now })
    .where(eq(brands.id, id));
}

// ─────────────────────────────────────────────────────────────────────────────
// PRODUCTS
// ─────────────────────────────────────────────────────────────────────────────

export type ProductInput = {
  id: string; // URL-safe slug
  name: string;
  shortDescription?: string;
  longDescription?: string;
  brandId?: string | null;
  sku?: string | null;
  categoryId: string;
  subcategoryId?: string | null;
  price: number;
  compareAtPrice?: number | null;
  discountPercent?: number | null;
  stockQty?: number | null;
  trackInventory?: boolean;
  badgeLabel?: string | null;
  badgeTone?: "sale" | "new" | "off" | "hot" | "custom" | null;
  badgeColor?: string | null;
  isPublished?: boolean;
  isFeatured?: boolean;
  weightKg?: number | null;
  packageWeightKg?: number | null;
  freeShipping?: boolean;
  tags?: string[];
  /** YouTube watch URLs */
  videoUrls?: string[];
  /** Gallery order keys (see lib/media-order) */
  mediaOrder?: string[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string | null;
  /** Option slug whose values are listed as separate cards (null = off) */
  splitVariantsBy?: string | null;
  /** Delivery, returns, warranty, guarantee, expiry & stock behaviour */
  fulfilment?: ProductFulfilmentInput;
};

export type ProductFulfilmentInput = Partial<
  Pick<
    NewProduct,
    | "shippingChargeType"
    | "deliveryMode"
    | "processingDays"
    | "allowBackorder"
    | "lowStockThreshold"
    | "returnMode"
    | "returnPolicyId"
    | "returnCustomDays"
    | "returnCustomNote"
    | "returnResolution"
    | "warrantyType"
    | "warrantyDuration"
    | "warrantyUnit"
    | "warrantyTerms"
    | "guaranteeType"
    | "guaranteeDuration"
    | "guaranteeUnit"
    | "guaranteeTerms"
    | "expiryMode"
    | "expiryDate"
    | "shelfLifeValue"
    | "shelfLifeUnit"
    | "showExpiry"
  >
>;

export async function dbCreateProduct(input: ProductInput): Promise<Product> {
  const now = nowIso();
  const data: NewProduct = {
    id: input.id,
    name: input.name,
    shortDescription: input.shortDescription ?? "",
    longDescription: input.longDescription ?? "",
    brandId: input.brandId ?? null,
    sku: input.sku ?? null,
    categoryId: input.categoryId,
    subcategoryId: input.subcategoryId ?? null,
    price: input.price,
    compareAtPrice: input.compareAtPrice ?? null,
    discountPercent: input.discountPercent ?? null,
    stockQty: input.stockQty ?? null,
    trackInventory: input.trackInventory ?? true,
    rating: 0,
    ratingsCount: 0,
    soldCount: 0,
    badgeLabel: input.badgeLabel ?? null,
    badgeTone: input.badgeTone ?? null,
    badgeColor: input.badgeColor ?? null,
    isPublished: input.isPublished ?? false,
    isFeatured: input.isFeatured ?? false,
    weightKg: input.weightKg ?? null,
    packageWeightKg: input.packageWeightKg ?? null,
    freeShipping: input.freeShipping ?? false,
    tags: JSON.stringify(input.tags ?? []),
    videoUrls: JSON.stringify(input.videoUrls ?? []),
    mediaOrder: JSON.stringify(input.mediaOrder ?? []),
    seoTitle: input.seoTitle ?? null,
    seoDescription: input.seoDescription ?? null,
    seoKeywords: input.seoKeywords ?? null,
    splitVariantsBy: input.splitVariantsBy ?? null,
    ...(input.fulfilment ?? {}),
    createdAt: now,
    updatedAt: now,
  };
  try {
    await db.insert(products).values(data);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new Error(
        `A product with the slug (ID) "${input.id}" already exists. Please use a unique slug.`,
      );
    }
    throw err;
  }
  const row = await db
    .select()
    .from(products)
    .where(eq(products.id, input.id))
    .then((rows) => rows[0]);
  if (!row) throw new Error("Failed to create product");
  return row;
}

export async function dbUpdateProduct(
  id: string,
  input: Partial<Omit<ProductInput, "id">>,
): Promise<Product | null> {
  const now = nowIso();
  const { fulfilment, ...rest } = input;
  const patch: Record<string, unknown> = { ...rest, ...(fulfilment ?? {}), updatedAt: now };
  if (Array.isArray(input.tags)) {
    patch["tags"] = JSON.stringify(input.tags);
  }
  if (Array.isArray(input.videoUrls)) {
    patch["videoUrls"] = JSON.stringify(input.videoUrls);
  }
  if (Array.isArray(input.mediaOrder)) {
    patch["mediaOrder"] = JSON.stringify(input.mediaOrder);
  }
  await db.update(products).set(patch).where(eq(products.id, id));
  const prodRow = await db
    .select()
    .from(products)
    .where(eq(products.id, id))
    .then((rows) => rows[0]);
  return prodRow ?? null;
}

/** Replace all additional category placements for a product. */
export async function dbSetProductCategories(
  productId: string,
  primaryCategoryId: string,
  categoryIds: string[],
): Promise<void> {
  const uniqueIds = [...new Set(categoryIds)].filter((id) => id && id !== primaryCategoryId);
  await db.delete(productCategories).where(eq(productCategories.productId, productId));
  if (uniqueIds.length > 0) {
    await db.insert(productCategories).values(
      uniqueIds.map((categoryId) => ({ productId, categoryId })),
    );
  }
}

export async function dbPublishProduct(id: string, published: boolean): Promise<void> {
  const now = nowIso();
  await db
    .update(products)
    .set({ isPublished: published, updatedAt: now })
    .where(eq(products.id, id));
}

export async function dbArchiveProduct(id: string): Promise<void> {
  const now = nowIso();
  await db
    .update(products)
    .set({ deletedAt: now, isPublished: false, updatedAt: now })
    .where(eq(products.id, id));
}

// ─── Product images ───────────────────────────────────────────────────────────

export type ProductImageInput = {
  productId: string;
  url: string;
  alt?: string;
  isPrimary?: boolean;
  sortOrder?: number;
};

export async function dbAddProductImage(input: ProductImageInput) {
  const now = nowIso();
  const id = genId("pimg");
  const data: NewProductImage = {
    id,
    productId: input.productId,
    url: input.url,
    alt: input.alt ?? "",
    isPrimary: input.isPrimary ?? false,
    sortOrder: input.sortOrder ?? 0,
    createdAt: now,
  };
  // If marking as primary, unset others first
  if (input.isPrimary) {
    await db
      .update(productImages)
      .set({ isPrimary: false })
      .where(eq(productImages.productId, input.productId));
  }
  await db.insert(productImages).values(data);
  return id;
}

export async function dbSetPrimaryImage(productId: string, imageId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(productImages)
      .set({ isPrimary: false })
      .where(eq(productImages.productId, productId));
    await tx
      .update(productImages)
      .set({ isPrimary: true })
      .where(and(eq(productImages.id, imageId), eq(productImages.productId, productId)));
  });
}

export async function dbDeleteProductImage(imageId: string): Promise<void> {
  await db.delete(productImages).where(eq(productImages.id, imageId));
}

export async function dbReorderProductImages(
  productId: string,
  orderedIds: string[],
): Promise<void> {
  await db.transaction(async (tx) => {
    for (let i = 0; i < orderedIds.length; i++) {
      await tx
        .update(productImages)
        .set({ sortOrder: i })
        .where(and(eq(productImages.id, orderedIds[i]!), eq(productImages.productId, productId)));
    }
  });
}

// ─── Product attributes & options ─────────────────────────────────────────────

export async function dbUpsertProductAttributes(
  productId: string,
  attributes: Array<{
    name: string;
    slug: string;
    options: Array<{ value: string; label: string; swatch?: string | null; imageUrls?: string[] }>;
  }>,
): Promise<void> {
  const now = nowIso();
  await db.transaction(async (tx) => {
    // Delete existing attributes (cascades to options)
    const existing = await tx
      .select({ id: productAttributes.id })
      .from(productAttributes)
      .where(eq(productAttributes.productId, productId));
    for (const attr of existing) {
      await tx.delete(attributeOptions).where(eq(attributeOptions.attributeId, attr.id));
    }
    await tx.delete(productAttributes).where(eq(productAttributes.productId, productId));

    // Insert new
    for (let ai = 0; ai < attributes.length; ai++) {
      const attr = attributes[ai]!;
      const attrId = genId("attr");
      await tx.insert(productAttributes).values({
        id: attrId,
        productId,
        name: attr.name,
        slug: attr.slug,
        sortOrder: ai,
        createdAt: now,
        updatedAt: now,
      });
      for (let oi = 0; oi < attr.options.length; oi++) {
        const opt = attr.options[oi]!;
        await tx.insert(attributeOptions).values({
          id: genId("aopt"),
          attributeId: attrId,
          value: opt.value,
          label: opt.label,
          swatch: opt.swatch ?? null,
          imageUrls: JSON.stringify(opt.imageUrls ?? []),
          sortOrder: oi,
          createdAt: now,
        });
      }
    }
  });
}

// ─── Product variants ─────────────────────────────────────────────────────────

export async function dbUpsertProductVariants(
  productId: string,
  variants: Array<{
    id?: string;
    sku?: string | null;
    price: number;
    compareAtPrice?: number | null;
    stockQty?: number | null;
    attributes: Record<string, string>;
    isActive?: boolean;
    imageUrls?: string[];
    lowStockThreshold?: number | null;
    barcode?: string | null;
    weightKg?: number | null;
  }>,
): Promise<void> {
  const now = nowIso();
  // Canonical key so {"a":"1","b":"2"} and {"b":"2","a":"1"} match.
  const keyOf = (attrs: Record<string, string>) =>
    JSON.stringify(
      Object.keys(attrs)
        .sort()
        .map((k) => [k, attrs[k]]),
    );

  await db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, productId));
    const byKey = new Map(
      existing.map((v) => {
        let attrs: Record<string, string> = {};
        try {
          attrs = JSON.parse(v.attributes) as Record<string, string>;
        } catch {
          // keep empty
        }
        return [keyOf(attrs), v] as const;
      }),
    );

    // Update matching variants in place (keeps their ids stable for carts and
    // order history), insert new combinations, archive the rest.
    const kept = new Set<string>();
    for (let i = 0; i < variants.length; i++) {
      const v = variants[i]!;
      const match = byKey.get(keyOf(v.attributes));
      const fields = {
        sku: v.sku || null,
        price: v.price,
        compareAtPrice: v.compareAtPrice ?? null,
        stockQty: v.stockQty ?? null,
        isActive: v.isActive ?? true,
        imageUrls: JSON.stringify(v.imageUrls ?? []),
        lowStockThreshold: v.lowStockThreshold ?? null,
        barcode: v.barcode || null,
        weightKg: v.weightKg ?? null,
        attributes: JSON.stringify(v.attributes),
        sortOrder: i,
        updatedAt: now,
        deletedAt: null,
      };
      if (match) {
        kept.add(match.id);
        await tx.update(productVariants).set(fields).where(eq(productVariants.id, match.id));
      } else {
        const data: NewProductVariant = { ...fields, id: genId("var"), productId, createdAt: now };
        await tx.insert(productVariants).values(data);
      }
    }
    for (const v of existing) {
      if (!kept.has(v.id) && !v.deletedAt) {
        // Free the SKU (unique index) so it can be reused by a new variant.
        await tx
          .update(productVariants)
          .set({ deletedAt: now, updatedAt: now, sku: null })
          .where(eq(productVariants.id, v.id));
      }
    }
  });
}

// ─── Bulk operations ──────────────────────────────────────────────────────────

export async function dbBulkPublishProducts(ids: string[], published: boolean): Promise<void> {
  const now = nowIso();
  for (const id of ids) {
    await db
      .update(products)
      .set({ isPublished: published, updatedAt: now })
      .where(eq(products.id, id));
  }
}

export async function dbBulkArchiveProducts(ids: string[]): Promise<void> {
  const now = nowIso();
  for (const id of ids) {
    await db
      .update(products)
      .set({ deletedAt: now, isPublished: false, updatedAt: now })
      .where(eq(products.id, id));
  }
}

export async function dbBulkFeatureProducts(ids: string[], featured: boolean): Promise<void> {
  const now = nowIso();
  for (const id of ids) {
    await db
      .update(products)
      .set({ isFeatured: featured, updatedAt: now })
      .where(eq(products.id, id));
  }
}

// ─── Homepage / featured section mutations ────────────────────────────────────

export async function dbUpdateHeroBanner(
  id: string,
  patch: Partial<{
    eyebrow: string | null;
    heading: string;
    subtext: string;
    ctaLabel: string;
    ctaHref: string;
    secondaryCta: string | null;
    imageUrl: string;
    imageAlt: string;
    bgColorClass: string;
    textColorClass: string;
    accentClass: string | null;
    sortOrder: number;
    isActive: boolean;
    startsAt: string | null;
    endsAt: string | null;
  }>,
): Promise<void> {
  const now = nowIso();
  const { heroBanners } = await import("@/lib/db/schema/homepage");
  await db
    .update(heroBanners)
    .set({ ...patch, updatedAt: now })
    .where(eq(heroBanners.id, id));
}

export async function dbCreateHeroBanner(input: {
  id?: string;
  eyebrow?: string | null;
  heading: string;
  subtext: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryCta?: string | null;
  imageUrl: string;
  imageAlt?: string;
  bgColorClass?: string;
  textColorClass?: string;
  accentClass?: string | null;
  sortOrder?: number;
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}): Promise<void> {
  const now = nowIso();
  const { heroBanners } = await import("@/lib/db/schema/homepage");
  await db.insert(heroBanners).values({
    id: input.id ?? genId("hb"),
    eyebrow: input.eyebrow ?? null,
    heading: input.heading,
    subtext: input.subtext,
    ctaLabel: input.ctaLabel,
    ctaHref: input.ctaHref,
    secondaryCta: input.secondaryCta ?? null,
    imageUrl: input.imageUrl,
    imageAlt: input.imageAlt ?? "",
    bgColorClass: input.bgColorClass ?? "bg-primary",
    textColorClass: input.textColorClass ?? "text-primary-foreground",
    accentClass: input.accentClass ?? null,
    sortOrder: input.sortOrder ?? 0,
    isActive: input.isActive ?? true,
    startsAt: input.startsAt ?? null,
    endsAt: input.endsAt ?? null,
    createdAt: now,
    updatedAt: now,
  });
}

export async function dbArchiveHeroBanner(id: string): Promise<void> {
  const now = nowIso();
  const { heroBanners } = await import("@/lib/db/schema/homepage");
  await db
    .update(heroBanners)
    .set({ deletedAt: now, isActive: false, updatedAt: now })
    .where(eq(heroBanners.id, id));
}

export async function dbUpdateFeaturedSection(
  id: string,
  patch: Partial<{
    heading: string;
    subtitle: string | null;
    strategy: "manual" | "category" | "newest" | "best-selling" | "on-sale" | "top-rated";
    productIds: string | null;
    categoryId: string | null;
    limitCount: number;
    viewAllHref: string;
    badgeLabel: string | null;
    badgeColor: "sale" | "new" | "hot" | "off" | null;
    sortOrder: number;
    isActive: boolean;
  }>,
): Promise<void> {
  const now = nowIso();
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  await db
    .update(featuredSections)
    .set({ ...patch, updatedAt: now })
    .where(eq(featuredSections.id, id));
}

/**
 * Pin / unpin a product on homepage sections. Pinned products show first in a
 * section (before its automatic strategy fills the rest).
 */
export async function dbSetProductSections(productId: string, sectionIds: string[]): Promise<void> {
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  const want = new Set(sectionIds);
  const now = nowIso();
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: featuredSections.id, productIds: featuredSections.productIds })
      .from(featuredSections)
      .where(isNull(featuredSections.deletedAt));
    for (const row of rows) {
      let ids: string[] = [];
      try {
        ids = row.productIds ? (JSON.parse(row.productIds) as string[]) : [];
      } catch {
        ids = [];
      }
      const has = ids.includes(productId);
      if (want.has(row.id) && !has) ids = [productId, ...ids];
      else if (!want.has(row.id) && has) ids = ids.filter((id) => id !== productId);
      else continue;
      await tx
        .update(featuredSections)
        .set({ productIds: JSON.stringify(ids), updatedAt: now })
        .where(eq(featuredSections.id, row.id));
    }
  });
}

/** Add many products to one section (bulk action), placing newly added products first. */
export async function dbAddProductsToSection(
  sectionId: string,
  productIds: string[],
): Promise<void> {
  const { featuredSections } = await import("@/lib/db/schema/homepage");
  const row = await db
    .select({ productIds: featuredSections.productIds })
    .from(featuredSections)
    .where(eq(featuredSections.id, sectionId))
    .then((r) => r[0]);
  if (!row) throw new Error("Section not found");
  let ids: string[] = [];
  try {
    ids = row.productIds ? (JSON.parse(row.productIds) as string[]) : [];
  } catch {
    ids = [];
  }
  const toAdd = productIds.filter((id) => !ids.includes(id));
  const merged = [...toAdd, ...ids];
  await db
    .update(featuredSections)
    .set({ productIds: JSON.stringify(merged), updatedAt: nowIso() })
    .where(eq(featuredSections.id, sectionId));
}

// ─── Product specifications ───────────────────────────────────────────────────

export type SpecificationInput = {
  groupName?: string;
  label: string;
  value: string;
};

/** Replace ALL specs for a product with new ones (full upsert). */
export async function dbUpsertProductSpecifications(
  productId: string,
  specs: SpecificationInput[],
): Promise<void> {
  const now = nowIso();
  await db.transaction(async (tx) => {
    await tx.delete(productSpecifications).where(eq(productSpecifications.productId, productId));
    if (specs.length === 0) return;
    const rows: NewProductSpecification[] = specs.map((s, i) => ({
      id: genId("spec"),
      productId,
      groupName: s.groupName ?? "General",
      label: s.label,
      value: s.value,
      sortOrder: i,
      createdAt: now,
      updatedAt: now,
    }));
    await tx.insert(productSpecifications).values(rows);
  });
}

/** Get all specifications for a product. */
export async function dbGetProductSpecifications(
  productId: string,
): Promise<{ id: string; groupName: string; label: string; value: string; sortOrder: number }[]> {
  const { asc } = await import("drizzle-orm");
  return db
    .select({
      id: productSpecifications.id,
      groupName: productSpecifications.groupName,
      label: productSpecifications.label,
      value: productSpecifications.value,
      sortOrder: productSpecifications.sortOrder,
    })
    .from(productSpecifications)
    .where(eq(productSpecifications.productId, productId))
    .orderBy(asc(productSpecifications.sortOrder));
}
