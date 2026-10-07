<<<<<<< HEAD
// SHIM — canonical location moved to backend/repositories/brands/brands.repo.ts
export * from "@backend/repositories/brands/brands.repo";
=======
/**
 * BRANDS REPOSITORY — LightMart
 * DB-backed brand queries matching the signatures of src/lib/brands.ts helpers.
 */

import { eq, isNull, and } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { brands } from "@/lib/db/schema/index";
import type { Brand } from "@/lib/db/schema/index";

// ─── Queries ──────────────────────────────────────────────────────────────────

/** All active brands. */
export async function dbGetBrands(): Promise<Brand[]> {
  return db
    .select()
    .from(brands)
    .where(and(eq(brands.isActive, true), isNull(brands.deletedAt)));
}

/** Featured brands only (homepage carousel). */
export async function dbGetFeaturedBrands(): Promise<Brand[]> {
  return db
    .select()
    .from(brands)
    .where(and(eq(brands.featured, true), eq(brands.isActive, true), isNull(brands.deletedAt)));
}

/** Look up a brand by its id (slug). */
export async function dbGetBrandById(id: string): Promise<Brand | null> {
  const row = await db
    .select()
    .from(brands)
    .where(and(eq(brands.id, id), isNull(brands.deletedAt)))
    .then(rows => rows[0]);
  return row ?? null;
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
