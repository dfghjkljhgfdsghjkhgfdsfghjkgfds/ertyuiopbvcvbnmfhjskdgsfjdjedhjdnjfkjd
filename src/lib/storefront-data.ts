/**
 * STOREFRONT DATA BRIDGE — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * When USE_DB=true, all storefront data reads come from the database.
 * When USE_DB is not set, the static TypeScript arrays are used as fallback.
 *
 * This file contains ONLY server functions (createServerFn).
 * Components import these and call them via useQuery / loaderFn.
 *
 * The storefront UI components are NOT modified. They continue to accept the
 * same prop shapes they always have — this file adapts DB rows to those shapes.
 */

import { createServerFn } from "@tanstack/react-start";

const USE_DB = process.env["USE_DB"] === "true";

// ─── Hero banners ─────────────────────────────────────────────────────────────

export const getStorefrontHeroBanners = createServerFn({ method: "GET" }).handler(async () => {
  if (!USE_DB) {
    const { heroBanners } = await import("@/config/banners");
    return heroBanners.map((b) => ({
      id: b.id,
      eyebrow: b.eyebrow ?? null,
      heading: b.heading,
      subtext: b.subtext,
      ctaLabel: b.ctaLabel,
      ctaHref: b.ctaHref,
      secondaryCta: b.secondaryCta ?? null,
      image: b.image,
      imageAlt: b.imageAlt,
      bgColorClass: b.bgColorClass,
      textColorClass: b.textColorClass,
      accentClass: b.accentClass ?? null,
    }));
  }

  const { dbGetActiveHeroBanners } = await import("@/lib/db/repositories/homepage.repo");
  const rows = await dbGetActiveHeroBanners();
  const now = new Date().toISOString();
  return rows
    .filter((b) => (!b.startsAt || b.startsAt <= now) && (!b.endsAt || b.endsAt >= now))
    .map((b) => ({
      id: b.id,
      eyebrow: b.eyebrow ?? null,
      heading: b.heading,
      subtext: b.subtext,
      ctaLabel: b.ctaLabel,
      ctaHref: b.ctaHref,
      secondaryCta: b.secondaryCta
        ? (JSON.parse(b.secondaryCta) as { label: string; href: string })
        : null,
      image: b.imageUrl,
      imageAlt: b.imageAlt,
      bgColorClass: b.bgColorClass,
      textColorClass: b.textColorClass,
      accentClass: b.accentClass ?? null,
    }));
});

// ─── Featured brands ──────────────────────────────────────────────────────────

export const getStorefrontFeaturedBrands = createServerFn({ method: "GET" }).handler(async () => {
  if (!USE_DB) {
    const { getFeaturedBrands } = await import("@/lib/brands");
    return getFeaturedBrands();
  }
  const { dbGetFeaturedBrands } = await import("@/lib/db/repositories/brands.repo");
  return dbGetFeaturedBrands().then((rows) =>
    rows.map((b) => ({
      id: b.id,
      name: b.name,
      logoUrl: b.logoUrl,
      tagline: b.tagline,
      shopUrl: b.shopUrl,
      featured: b.featured,
      productCount: b.productCount,
    })),
  );
});

// ─── Promo strip ──────────────────────────────────────────────────────────────

export const getStorefrontPromoBanners = createServerFn({ method: "GET" }).handler(async () => {
  if (!USE_DB) {
    const { promoBanners } = await import("@/config/banners");
    return promoBanners;
  }
  const { dbGetActivePromoBanners } = await import("@/lib/db/repositories/homepage.repo");
  return dbGetActivePromoBanners();
});

// ─── Featured sections ────────────────────────────────────────────────────────

export const getStorefrontFeaturedSections = createServerFn({ method: "GET" }).handler(async () => {
  if (!USE_DB) {
    const { featuredSections } = await import("@/config/banners");
    return featuredSections.map((s) => ({
      id: s.id,
      heading: s.heading,
      subtitle: s.subtitle ?? null,
      strategy: s.strategy,
      categorySlug: s.categorySlug ?? null,
      productIds: s.productIds ?? null,
      limit: s.limit,
      viewAllHref: s.viewAllHref,
      badge: s.badge ?? null,
    }));
  }

  const { dbGetActiveFeaturedSections } = await import("@/lib/db/repositories/homepage.repo");
  const rows = await dbGetActiveFeaturedSections();
  return rows.map((s) => ({
    id: s.id,
    heading: s.heading,
    subtitle: s.subtitle ?? null,
    strategy: s.strategy,
    categorySlug: s.categoryId ?? null,
    productIds: s.productIds ? (JSON.parse(s.productIds) as string[]) : null,
    limit: s.limitCount,
    viewAllHref: s.viewAllHref,
    badge: s.badgeLabel
      ? { label: s.badgeLabel, color: s.badgeColor as "sale" | "new" | "hot" | "off" }
      : null,
  }));
});

// ─── Category spotlights ──────────────────────────────────────────────────────

export const getStorefrontCategorySpotlights = createServerFn({ method: "GET" }).handler(
  async () => {
    if (!USE_DB) {
      const { categorySpotlights } = await import("@/config/banners");
      return categorySpotlights.map((s) => ({
        categorySlug: s.categorySlug,
        image: s.image ?? null,
        productCount: s.productCount ?? null,
      }));
    }

    const { dbGetActiveCategorySpotlights } = await import("@/lib/db/repositories/homepage.repo");
    const rows = await dbGetActiveCategorySpotlights();
    return rows.map((s) => ({
      categorySlug: s.categoryId,
      image: s.imageUrl ?? null,
      productCount: s.productCount ?? null,
    }));
  },
);
