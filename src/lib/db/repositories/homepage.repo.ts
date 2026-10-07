<<<<<<< HEAD
// SHIM — canonical location moved to backend/repositories/homepage/homepage.repo.ts
export * from "@backend/repositories/homepage/homepage.repo";
=======
/**
 * HOMEPAGE REPOSITORY — LightMart
 * DB-backed queries for hero banners, promo strip, featured sections,
 * and category spotlights.
 */

import { eq, asc, isNull, and } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  heroBanners,
  promoBanners,
  featuredSections,
  categorySpotlights,
} from "@/lib/db/schema/index";
import type {
  HeroBanner,
  PromoBanner,
  FeaturedSection,
  CategorySpotlight,
} from "@/lib/db/schema/index";

// ─── Hero Banners ─────────────────────────────────────────────────────────────

export async function dbGetActiveHeroBanners(): Promise<HeroBanner[]> {
  const now = new Date().toISOString();
  return db
    .select()
    .from(heroBanners)
    .where(and(eq(heroBanners.isActive, true), isNull(heroBanners.deletedAt)))
    .orderBy(asc(heroBanners.sortOrder));
  // Schedule filtering (startsAt/endsAt) applied in application layer
  // to keep the query simple and cacheable.
}

export async function dbGetHeroBanners(): Promise<HeroBanner[]> {
  return db
    .select()
    .from(heroBanners)
    .where(isNull(heroBanners.deletedAt))
    .orderBy(asc(heroBanners.sortOrder));
}

// ─── Promo Banners ────────────────────────────────────────────────────────────

export async function dbGetActivePromoBanners(): Promise<PromoBanner[]> {
  return db
    .select()
    .from(promoBanners)
    .where(and(eq(promoBanners.isActive, true), isNull(promoBanners.deletedAt)))
    .orderBy(asc(promoBanners.sortOrder));
}

// ─── Featured Sections ────────────────────────────────────────────────────────

export async function dbGetActiveFeaturedSections(): Promise<FeaturedSection[]> {
  return db
    .select()
    .from(featuredSections)
    .where(and(eq(featuredSections.isActive, true), isNull(featuredSections.deletedAt)))
    .orderBy(asc(featuredSections.sortOrder));
}

export async function dbGetFeaturedSectionById(id: string): Promise<FeaturedSection | null> {
  const row = await db.select().from(featuredSections).where(eq(featuredSections.id, id)).then(rows => rows[0]);
  return row ?? null;
}

// ─── Category Spotlights ──────────────────────────────────────────────────────

export async function dbGetActiveCategorySpotlights(): Promise<CategorySpotlight[]> {
  return db
    .select()
    .from(categorySpotlights)
    .where(and(eq(categorySpotlights.isActive, true), isNull(categorySpotlights.deletedAt)))
    .orderBy(asc(categorySpotlights.sortOrder));
}
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
