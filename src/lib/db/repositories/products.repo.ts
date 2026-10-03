/**
 * PRODUCTS REPOSITORY — LightMart
 * DB-backed product queries that mirror the helper signatures in src/lib/products.ts.
 * The storefront's lookup helpers delegate to these functions when USE_DB=true.
 */

import { eq, isNull, and, desc, asc, gt, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  products,
  productImages,
  productAttributes,
  attributeOptions,
  productVariants,
} from "@/lib/db/schema/index";
import type {
  Product,
  ProductImage,
  ProductAttribute,
  AttributeOption,
  ProductVariant,
} from "@/lib/db/schema/index";

// ─── Assembled product type (matches storefront Product shape) ───────────────

export type AssembledProduct = Product & {
  images: ProductImage[];
  attributes: (ProductAttribute & { options: AttributeOption[] })[];
  variants: ProductVariant[];
};

// ─── Assembly helper ──────────────────────────────────────────────────────────

async function assembleProducts(rows: Product[]): Promise<AssembledProduct[]> {
  if (rows.length === 0) return [];

  const ids = rows.map((p) => p.id);

  // Fetch images, attributes, options, variants for all product ids in one pass
  const allImages = await db
    .select()
    .from(productImages)
    .where(
      sql`${productImages.productId} IN (${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    )
    .orderBy(asc(productImages.sortOrder));

  const allAttrs = await db
    .select()
    .from(productAttributes)
    .where(
      sql`${productAttributes.productId} IN (${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    )
    .orderBy(asc(productAttributes.sortOrder));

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

  const allVariants = await db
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
    .orderBy(asc(productVariants.sortOrder));

  // Group by productId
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
export async function dbGetProduct(id: string): Promise<AssembledProduct | null> {
  const row = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), isNull(products.deletedAt)))
    .get();
  if (!row) return null;
  const assembled = await assembleProducts([row]);
  return assembled[0] ?? null;
}

/** All published products. */
export async function dbGetPublishedProducts(): Promise<AssembledProduct[]> {
  const rows = await db
    .select()
    .from(products)
    .where(publishedFilter)
    .orderBy(desc(products.createdAt));
  return assembleProducts(rows);
}

/** Published products in a category. */
export async function dbGetProductsByCategory(categoryId: string): Promise<AssembledProduct[]> {
  const rows = await db
    .select()
    .from(products)
    .where(and(publishedFilter, eq(products.categoryId, categoryId)));
  return assembleProducts(rows);
}

/** Published products by brand. */
export async function dbGetProductsByBrand(brandId: string): Promise<AssembledProduct[]> {
  const rows = await db
    .select()
    .from(products)
    .where(and(publishedFilter, eq(products.brandId, brandId)));
  return assembleProducts(rows);
}

/** Featured published products up to a limit. */
export async function dbGetFeaturedProducts(limit?: number): Promise<AssembledProduct[]> {
  const q = db
    .select()
    .from(products)
    .where(and(publishedFilter, eq(products.isFeatured, true)))
    .orderBy(desc(products.soldCount));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
}

/** Best-selling published products. */
export async function dbGetBestSellingProducts(limit?: number): Promise<AssembledProduct[]> {
  const q = db.select().from(products).where(publishedFilter).orderBy(desc(products.soldCount));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
}

/** Newest published products. */
export async function dbGetNewestProducts(limit?: number): Promise<AssembledProduct[]> {
  const q = db.select().from(products).where(publishedFilter).orderBy(desc(products.createdAt));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
}

/** Products on sale (compareAtPrice > price). */
export async function dbGetOnSaleProducts(limit?: number): Promise<AssembledProduct[]> {
  const q = db
    .select()
    .from(products)
    .where(and(publishedFilter, gt(products.compareAtPrice, products.price)))
    .orderBy(desc(products.soldCount));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
}

/** Top-rated published products. */
export async function dbGetTopRatedProducts(limit?: number): Promise<AssembledProduct[]> {
  const q = db
    .select()
    .from(products)
    .where(publishedFilter)
    .orderBy(desc(products.rating), desc(products.ratingsCount));
  const rows = limit ? await q.limit(limit) : await q;
  return assembleProducts(rows);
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
}): Promise<{ rows: AssembledProduct[]; total: number }> {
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
      .select({ count: sql<number>`count(*)` })
      .from(products)
      .where(where),
  ]);

  const total = countRows[0]?.count ?? 0;
  const assembled = await assembleProducts(rows);
  return { rows: assembled, total };
}
