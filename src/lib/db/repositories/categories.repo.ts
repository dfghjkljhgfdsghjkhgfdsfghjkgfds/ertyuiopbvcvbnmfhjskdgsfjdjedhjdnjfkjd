<<<<<<< HEAD
// SHIM — canonical location moved to backend/repositories/categories/categories.repo.ts
export * from "@backend/repositories/categories/categories.repo";
=======
/**
 * CATEGORIES REPOSITORY — LightMart
 * DB-backed category queries matching the signatures of src/config/categories.ts helpers.
 */

import { eq, isNull, asc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { categories, subcategories } from "@/lib/db/schema/index";
import type { Category, Subcategory } from "@/lib/db/schema/index";

// ─── Public types (matching storefront shape) ─────────────────────────────────

export type CategoryWithSubs = Category & { subcategories: Subcategory[] };

// ─── Queries ──────────────────────────────────────────────────────────────────

/** All active categories ordered by navOrder, with their subcategories. */
export async function dbGetCategories(): Promise<CategoryWithSubs[]> {
  const cats = await db
    .select()
    .from(categories)
    .where(isNull(categories.deletedAt))
    .orderBy(asc(categories.navOrder), asc(categories.label));

  const subs = await db
    .select()
    .from(subcategories)
    .where(isNull(subcategories.deletedAt))
    .orderBy(asc(subcategories.navOrder), asc(subcategories.label));

  const subsByParent = new Map<string, Subcategory[]>();
  for (const sub of subs) {
    const list = subsByParent.get(sub.parentId) ?? [];
    list.push(sub);
    subsByParent.set(sub.parentId, list);
  }

  return cats.map((cat) => ({
    ...cat,
    subcategories: subsByParent.get(cat.id) ?? [],
  }));
}

/** Active categories only (no subcategories). */
export async function dbGetActiveCategories(): Promise<Category[]> {
  return db
    .select()
    .from(categories)
    .where(isNull(categories.deletedAt))
    .orderBy(asc(categories.navOrder));
}

/** Look up a single category by slug. */
export async function dbGetCategoryBySlug(slug: string): Promise<CategoryWithSubs | null> {
  const cat = await db.select().from(categories).where(eq(categories.slug, slug)).then(rows => rows[0]);

  if (!cat) return null;

  const subs = await db
    .select()
    .from(subcategories)
    .where(eq(subcategories.parentId, cat.id))
    .orderBy(asc(subcategories.navOrder));

  return { ...cat, subcategories: subs };
}

/** Look up a single category by its DB id. */
export async function dbGetCategoryById(id: string): Promise<CategoryWithSubs | null> {
  const cat = await db.select().from(categories).where(eq(categories.id, id)).then(rows => rows[0]);

  if (!cat) return null;

  const subs = await db
    .select()
    .from(subcategories)
    .where(eq(subcategories.parentId, cat.id))
    .orderBy(asc(subcategories.navOrder));

  return { ...cat, subcategories: subs };
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
