<<<<<<< HEAD
// SHIM — canonical location moved to backend/repositories/products/products.repo.ts
export * from "@backend/repositories/products/products.repo";
=======
/**
 * PRODUCTS REPOSITORY — LightMart
 * DB-backed product queries that mirror the helper signatures in src/lib/products.ts.
 * The storefront's lookup helpers delegate to these functions when USE_DB=true.
 *
 * Returns data normalized to the same shape as the static lib/products.ts Product type
 * so all storefront components work identically regardless of data source.
 */

import { eq, isNull, and, desc, asc, gt, sql, inArray, notInArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  products,
  productImages,
  productAttributes,
  attributeOptions,
  productVariants,
  categories,
  subcategories,
} from "@/lib/db/schema/index";
import type {
  Product as DBProduct,
  ProductImage,
  ProductAttribute,
  AttributeOption,
  ProductVariant,
} from "@/lib/db/schema/index";
import type { Product } from "@/lib/products";

// ─── Assembled product type (raw DB shape + relations) — used by admin ───────

export type AssembledProduct = DBProduct & {
  images: ProductImage[];
  attributes: (ProductAttribute & { options: AttributeOption[] })[];
  variants: ProductVariant[];
};

// ─── Internal type extended with resolved slugs ────────────────────────────────

type DBAssembled = AssembledProduct & {
  categorySlug: string | null;
  subCategorySlug: string | null;
};

// ─── Normalizer: DB row → storefront Product shape ────────────────────────────

function normalizeProduct(p: DBAssembled): Product {
  return {
    id: p.id,
    name: p.name,
    shortDescription: p.shortDescription,
    longDescription: p.longDescription,
    brand: p.brandId ?? null,
    sku: p.sku ?? null,
    categorySlug: p.categorySlug ?? p.categoryId,
    subCategorySlug: p.subCategorySlug ?? null,
    tags: (() => {
      try {
        return JSON.parse(p.tags) as string[];
      } catch {
        return [];
      }
    })(),
    price: p.price,
    compareAtPrice: p.compareAtPrice ?? null,
    discountPercent: p.discountPercent ?? null,
    images: p.images.map((img) => ({
      url: img.url,
      alt: img.alt,
      isPrimary: img.isPrimary,
    })),
    stockQty: p.stockQty ?? null,
    trackInventory: p.trackInventory,
    attributes: p.attributes.map((attr) => ({
      name: attr.name,
      slug: attr.slug,
      options: attr.options.map((opt) =>
        opt.swatch != null
          ? { value: opt.value, label: opt.label, swatch: opt.swatch }
          : { value: opt.value, label: opt.label },
      ),
    })),
    variants: p.variants.map((v) => ({
      id: v.id,
      attributes: (() => {
        try {
          return JSON.parse(v.attributes) as Record<string, string>;
        } catch {
          return {};
        }
      })(),
      price: v.price,
      compareAtPrice: v.compareAtPrice ?? null,
      stockQty: v.stockQty ?? null,
      sku: v.sku ?? null,
    })),
    rating: p.rating,
    ratingsCount: p.ratingsCount,
    soldCount: p.soldCount,
    badge:
      p.badgeLabel && p.badgeTone
        ? { label: p.badgeLabel, tone: p.badgeTone as "sale" | "new" | "off" | "hot" }
        : null,
    isPublished: p.isPublished,
    isFeatured: p.isFeatured,
    seo: {
      title: p.seoTitle ?? null,
      description: p.seoDescription ?? null,
      keywords: p.seoKeywords ?? null,
    },
    shipping: {
      weightKg: p.weightKg ?? null,
      freeShipping: p.freeShipping,
    },
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

// ─── Assembly helper ──────────────────────────────────────────────────────────

async function assembleProducts(rows: DBProduct[]): Promise<Product[]> {
  if (rows.length === 0) return [];

  const ids = rows.map((p) => p.id);

  // Fetch slugs for categories and subcategories
  const categoryIds = [...new Set(rows.map((p) => p.categoryId).filter(Boolean))] as string[];
  const subcategoryIds = [...new Set(rows.map((p) => p.subcategoryId).filter(Boolean))] as string[];

  const [catRows, subCatRows, allImages, allAttrs, allVariants] = await Promise.all([
    categoryIds.length > 0
      ? db
          .select({ id: categories.id, slug: categories.slug })
          .from(categories)
          .where(
            sql`${categories.id} IN (${sql.join(
              categoryIds.map((id) => sql`${id}`),
              sql`, `,
            )})`,
          )
      : Promise.resolve([] as { id: string; slug: string }[]),

    subcategoryIds.length > 0
      ? db
          .select({ id: subcategories.id, slug: subcategories.slug })
          .from(subcategories)
          .where(
            sql`${subcategories.id} IN (${sql.join(
              subcategoryIds.map((id) => sql`${id}`),
              sql`, `,
            )})`,
          )
      : Promise.resolve([] as { id: string; slug: string }[]),

    db
      .select()
      .from(productImages)
      .where(
        sql`${productImages.productId} IN (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )})`,
      )
      .orderBy(asc(productImages.sortOrder)),

    db
      .select()
      .from(productAttributes)
      .where(
        sql`${productAttributes.productId} IN (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )})`,
      )
      .orderBy(asc(productAttributes.sortOrder)),

    db
      .select()
      .from(productVariants)
      .where(
        and(
          sql`${productVariants.productId} IN (${sql.join(
            ids.map((id) => sql`${id}`),
            sql`, `,
          )})`,
          isNull(productVariants.deletedAt),
        ),
      )
      .orderBy(asc(productVariants.sortOrder)),
  ]);

  const attrIds = allAttrs.map((a) => a.id);
  const allOptions =
    attrIds.length > 0
      ? await db
          .select()
          .from(attributeOptions)
          .where(
            sql`${attributeOptions.attributeId} IN (${sql.join(
              attrIds.map((id) => sql`${id}`),
              sql`, `,
            )})`,
          )
          .orderBy(asc(attributeOptions.sortOrder))
      : [];

  // Build lookup maps
  const catSlugMap = new Map<string, string>(catRows.map((c) => [c.id, c.slug]));
  const subCatSlugMap = new Map<string, string>(subCatRows.map((s) => [s.id, s.slug]));

  const imgMap = new Map<string, ProductImage[]>();
  const attrMap = new Map<string, (ProductAttribute & { options: AttributeOption[] })[]>();
  const varMap = new Map<string, ProductVariant[]>();
  const optionMap = new Map<string, AttributeOption[]>();

  for (const opt of allOptions) {
    const list = optionMap.get(opt.attributeId) ?? [];
    list.push(opt);
    optionMap.set(opt.attributeId, list);
  }
  for (const attr of allAttrs) {
    const list = attrMap.get(attr.productId) ?? [];
    list.push({ ...attr, options: optionMap.get(attr.id) ?? [] });
    attrMap.set(attr.productId, list);
  }
  for (const img of allImages) {
    const list = imgMap.get(img.productId) ?? [];
    list.push(img);
    imgMap.set(img.productId, list);
  }
  for (const variant of allVariants) {
    const list = varMap.get(variant.productId) ?? [];
    list.push(variant);
    varMap.set(variant.productId, list);
  }

  return rows.map((p) => {
    const assembled: DBAssembled = {
      ...p,
      images: imgMap.get(p.id) ?? [],
      attributes: attrMap.get(p.id) ?? [],
      variants: varMap.get(p.id) ?? [],
      categorySlug: catSlugMap.get(p.categoryId) ?? null,
      subCategorySlug: p.subcategoryId ? (subCatSlugMap.get(p.subcategoryId) ?? null) : null,
    };
    return normalizeProduct(assembled);
  });
}

// ─── Raw assembly (no normalization — for admin edit form) ────────────────────

async function assembleProductsRaw(rows: DBProduct[]): Promise<AssembledProduct[]> {
  if (rows.length === 0) return [];

  const ids = rows.map((p) => p.id);

  const [allImages, allAttrs, allVariants] = await Promise.all([
    db
      .select()
      .from(productImages)
      .where(
        sql`${productImages.productId} IN (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )})`,
      )
      .orderBy(asc(productImages.sortOrder)),

    db
      .select()
      .from(productAttributes)
      .where(
        sql`${productAttributes.productId} IN (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )})`,
      )
      .orderBy(asc(productAttributes.sortOrder)),

    db
      .select()
      .from(productVariants)
      .where(
        and(
          sql`${productVariants.productId} IN (${sql.join(
            ids.map((id) => sql`${id}`),
            sql`, `,
          )})`,
          isNull(productVariants.deletedAt),
        ),
      )
      .orderBy(asc(productVariants.sortOrder)),
  ]);

  const attrIds = allAttrs.map((a) => a.id);
  const allOptions =
    attrIds.length > 0
      ? await db
          .select()
          .from(attributeOptions)
          .where(
            sql`${attributeOptions.attributeId} IN (${sql.join(
              attrIds.map((id) => sql`${id}`),
              sql`, `,
            )})`,
          )
          .orderBy(asc(attributeOptions.sortOrder))
      : [];

  const imgMap = new Map<string, ProductImage[]>();
  const attrMap = new Map<string, (ProductAttribute & { options: AttributeOption[] })[]>();
  const varMap = new Map<string, ProductVariant[]>();
  const optionMap = new Map<string, AttributeOption[]>();

  for (const opt of allOptions) {
    const list = optionMap.get(opt.attributeId) ?? [];
    list.push(opt);
    optionMap.set(opt.attributeId, list);
  }
  for (const attr of allAttrs) {
    const list = attrMap.get(attr.productId) ?? [];
    list.push({ ...attr, options: optionMap.get(attr.id) ?? [] });
    attrMap.set(attr.productId, list);
  }
  for (const img of allImages) {
    const list = imgMap.get(img.productId) ?? [];
    list.push(img);
    imgMap.set(img.productId, list);
  }
  for (const variant of allVariants) {
    const list = varMap.get(variant.productId) ?? [];
    list.push(variant);
    varMap.set(variant.productId, list);
  }

  return rows.map((p) => ({
    ...p,
    images: imgMap.get(p.id) ?? [],
    attributes: attrMap.get(p.id) ?? [],
    variants: varMap.get(p.id) ?? [],
  }));
}

// ─── Queries ──────────────────────────────────────────────────────────────────

const publishedFilter = and(eq(products.isPublished, true), isNull(products.deletedAt));

/** Find a single product by id (published or draft). */
export async function dbGetProduct(id: string): Promise<Product | null> {
  const row = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), isNull(products.deletedAt)))
    .then(rows => rows[0]);
  if (!row) return null;
  const assembled = await assembleProducts([row]);
  return assembled[0] ?? null;
}

/** Find a single product by id returning raw DB fields — for admin edit form. */
export async function dbGetProductAdmin(id: string): Promise<AssembledProduct | null> {
  const row = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), isNull(products.deletedAt)))
    .then(rows => rows[0]);
  if (!row) return null;
  const assembled = await assembleProductsRaw([row]);
  return assembled[0] ?? null;
}


/** All published products. */
export async function dbGetPublishedProducts(): Promise<Product[]> {
  const rows = await db
    .select()
    .from(products)
    .where(publishedFilter)
    .orderBy(desc(products.createdAt));
  return assembleProducts(rows);
}

/** Published products in a category (by category slug or id). */
export async function dbGetProductsByCategory(categorySlugOrId: string): Promise<Product[]> {
  // Try to find the category id from slug first
  const catRow = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.slug, categorySlugOrId))
    .then(rows => rows[0]);

  const categoryId = catRow?.id ?? categorySlugOrId;

  const rows = await db
    .select()
    .from(products)
    .where(and(publishedFilter, eq(products.categoryId, categoryId)));
  return assembleProducts(rows);
}

/** Published products by brand id. */
export async function dbGetProductsByBrand(brandId: string): Promise<Product[]> {
  const rows = await db
    .select()
    .from(products)
    .where(and(publishedFilter, eq(products.brandId, brandId)));
  return assembleProducts(rows);
}

/** Featured published products up to a limit. */
export async function dbGetFeaturedProducts(limit?: number): Promise<Product[]> {
  const q = db
    .select()
    .from(products)
    .where(and(publishedFilter, eq(products.isFeatured, true)))
    .orderBy(desc(products.soldCount));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
}

/** Best-selling published products. */
export async function dbGetBestSellingProducts(limit?: number): Promise<Product[]> {
  const q = db.select().from(products).where(publishedFilter).orderBy(desc(products.soldCount));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
}

/** Newest published products. */
export async function dbGetNewestProducts(limit?: number): Promise<Product[]> {
  const q = db.select().from(products).where(publishedFilter).orderBy(desc(products.createdAt));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
}

/** Products on sale (compareAtPrice > price). */
export async function dbGetOnSaleProducts(limit?: number): Promise<Product[]> {
  const q = db
    .select()
    .from(products)
    .where(and(publishedFilter, gt(products.compareAtPrice, products.price)))
    .orderBy(desc(products.soldCount));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
}

/** Top-rated published products. */
export async function dbGetTopRatedProducts(limit?: number): Promise<Product[]> {
  const q = db
    .select()
    .from(products)
    .where(publishedFilter)
    .orderBy(desc(products.rating), desc(products.ratingsCount));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
}

/** Published products by id, returned in the order the ids were given. */
export async function dbGetProductsByIds(ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select()
    .from(products)
    .where(and(publishedFilter, inArray(products.id, ids)));
  const assembled = await assembleProducts(rows);
  const byId = new Map(assembled.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter((p): p is Product => p !== undefined);
}

/**
 * Products for a homepage section: pinned ids first (in admin order), then the
 * section strategy fills any remaining slots. "manual" sections show pins only.
 */
export async function dbGetSectionProducts(opts: {
  strategy: string;
  productIds: string[] | null;
  categorySlug: string | null;
  limit: number;
}): Promise<Product[]> {
  const { strategy, limit } = opts;
  const pinnedIds = (opts.productIds ?? []).slice(0, limit);
  const pinned = await dbGetProductsByIds(pinnedIds);
  const remaining = limit - pinned.length;
  if (remaining <= 0 || strategy === "manual") return pinned;

  const conds = [publishedFilter];
  if (pinned.length > 0) conds.push(notInArray(products.id, pinned.map((p) => p.id)));

  let order = [desc(products.createdAt)];
  switch (strategy) {
    case "on-sale":
      conds.push(gt(products.compareAtPrice, products.price));
      order = [desc(sql`(${products.compareAtPrice} - ${products.price}) / ${products.compareAtPrice}`)];
      break;
    case "best-selling":
      order = [desc(products.soldCount), desc(products.createdAt)];
      break;
    case "top-rated":
      order = [desc(products.rating), desc(products.ratingsCount)];
      break;
    case "category": {
      if (opts.categorySlug) {
        const cat = await db
          .select({ id: categories.id })
          .from(categories)
          .where(sql`${categories.slug} = ${opts.categorySlug} OR ${categories.id} = ${opts.categorySlug}`)
          .then((r) => r[0]);
        conds.push(eq(products.categoryId, cat?.id ?? opts.categorySlug));
      }
      break;
    }
    default: // "newest"
      break;
  }

  const rows = await db
    .select()
    .from(products)
    .where(and(...conds))
    .orderBy(...order)
    .limit(remaining);
  return [...pinned, ...(await assembleProducts(rows))];
}

/** All unique brand ids present in published products. */
export async function dbGetProductBrands(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ brandId: products.brandId })
    .from(products)
    .where(and(publishedFilter));
  return rows.map((r) => r.brandId).filter((b): b is string => b !== null);
}

/** Paginated product list (admin use — includes unpublished). */
export async function dbListProducts(opts: {
  page: number;
  limit: number;
  published?: boolean;
}): Promise<{ rows: Product[]; total: number }> {
  const { page, limit, published } = opts;
  const offset = (page - 1) * limit;

  const where =
    published !== undefined
      ? and(eq(products.isPublished, published), isNull(products.deletedAt))
      : isNull(products.deletedAt);

  const [rows, countRows] = await Promise.all([
    db
      .select()
      .from(products)
      .where(where)
      .orderBy(desc(products.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(where),
  ]);

  const total = countRows[0]?.count ?? 0;
  const assembled = await assembleProducts(rows);
  return { rows: assembled, total };
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
