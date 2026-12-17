/**
 * STOREFRONT DATA BRIDGE — ADS Wholesaler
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

const USE_DB = process.env["USE_DB"] !== "false";

/**
 * Cache a storefront DB read (server memory, cleared on every admin save).
 * Imported lazily so this client-safe module never bundles server code.
 */
async function sfCached<T>(
  name: string,
  args: unknown[],
  load: () => Promise<T>,
  ttl?: number,
): Promise<T> {
  const { cachedRead, TTL: T } = await import("@/lib/server-cache");
  const isConfig =
    /Banner|Section|Spotlight|Brand|bootstrap/.test(name) && name !== "dbGetSectionProducts";
  const result = await cachedRead(name, args, load, ttl ?? (isConfig ? T.config : T.products));
  // B2B: product prices only for signed-in customers (see price-gate.server.ts)
  if (/Product/.test(name)) {
    const { gatePrices } = await import("@/lib/price-gate.server");
    return gatePrices(result);
  }
  return result;
}
const TTL = { config: 5 * 60_000 } as const;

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
  const rows = await sfCached("dbGetActiveHeroBanners", [], () => dbGetActiveHeroBanners());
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
  return sfCached("dbGetFeaturedBrands", [], () => dbGetFeaturedBrands()).then((rows) =>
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
  return sfCached("dbGetActivePromoBanners", [], () => dbGetActivePromoBanners());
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
  const rows = await sfCached("dbGetActiveFeaturedSections", [], () =>
    dbGetActiveFeaturedSections(),
  );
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
    const rows = await sfCached("dbGetActiveCategorySpotlights", [], () =>
      dbGetActiveCategorySpotlights(),
    );
    return rows.map((s) => ({
      categorySlug: s.categoryId,
      image: s.imageUrl ?? null,
      productCount: s.productCount ?? null,
    }));
  },
);

// ─── Storefront products ──────────────────────────────────────────────────────
// These bridge static lib/products.ts helpers and DB repository functions.
// When USE_DB=true, admin panel changes are immediately reflected on the site.

async function gateStatic<T>(data: T): Promise<T> {
  const { gatePrices } = await import("@/lib/price-gate.server");
  return gatePrices(data);
}

export const getStorefrontPublishedProducts = createServerFn({ method: "GET" }).handler(
  async () => {
    if (!USE_DB) {
      const { getPublishedProducts } = await import("@/lib/products");
      return gateStatic(getPublishedProducts());
    }
    const { dbGetPublishedProducts } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetPublishedProducts", [], () => dbGetPublishedProducts());
  },
);

export const getStorefrontFeaturedProducts = createServerFn({ method: "GET" })
  .validator((limit: number | undefined) => limit)
  .handler(async ({ data: limit }) => {
    if (!USE_DB) {
      const { getFeaturedProducts } = await import("@/lib/products");
      return gateStatic(getFeaturedProducts(limit));
    }
    const { dbGetFeaturedProducts } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetFeaturedProducts", [limit], () => dbGetFeaturedProducts(limit));
  });

export const getStorefrontBestSellingProducts = createServerFn({ method: "GET" })
  .validator((limit: number | undefined) => limit)
  .handler(async ({ data: limit }) => {
    if (!USE_DB) {
      const { getBestSellingProducts } = await import("@/lib/products");
      return gateStatic(getBestSellingProducts(limit));
    }
    const { dbGetBestSellingProducts } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetBestSellingProducts", [limit], () => dbGetBestSellingProducts(limit));
  });

export const getStorefrontNewestProducts = createServerFn({ method: "GET" })
  .validator((limit: number | undefined) => limit)
  .handler(async ({ data: limit }) => {
    if (!USE_DB) {
      const { getNewestProducts } = await import("@/lib/products");
      return gateStatic(getNewestProducts(limit));
    }
    const { dbGetNewestProducts } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetNewestProducts", [limit], () => dbGetNewestProducts(limit));
  });

export const getStorefrontOnSaleProducts = createServerFn({ method: "GET" })
  .validator((limit: number | undefined) => limit)
  .handler(async ({ data: limit }) => {
    if (!USE_DB) {
      const { getOnSaleProducts } = await import("@/lib/products");
      return gateStatic(getOnSaleProducts(limit));
    }
    const { dbGetOnSaleProducts } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetOnSaleProducts", [limit], () => dbGetOnSaleProducts(limit));
  });

export const getStorefrontTopRatedProducts = createServerFn({ method: "GET" })
  .validator((limit: number | undefined) => limit)
  .handler(async ({ data: limit }) => {
    if (!USE_DB) {
      const { getPublishedProducts } = await import("@/lib/products");
      const sorted = getPublishedProducts().sort(
        (a, b) => b.rating - a.rating || b.ratingsCount - a.ratingsCount,
      );
      return gateStatic(limit ? sorted.slice(0, limit) : sorted);
    }
    const { dbGetTopRatedProducts } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetTopRatedProducts", [limit], () => dbGetTopRatedProducts(limit));
  });

export const getStorefrontProductsByCategory = createServerFn({ method: "GET" })
  .validator((input: { categorySlug: string; limit?: number }) => input)
  .handler(async ({ data: { categorySlug, limit } }) => {
    if (!USE_DB) {
      const { getProductsByCategory } = await import("@/lib/products");
      const products = getProductsByCategory(categorySlug);
      return gateStatic(limit ? products.slice(0, limit) : products);
    }
    // In DB mode, categorySlug is actually stored as categoryId
    const { dbGetProductsByCategory } = await import("@/lib/db/repositories/products.repo");
    const products = await sfCached("dbGetProductsByCategory", [categorySlug], () =>
      dbGetProductsByCategory(categorySlug),
    );
    return limit ? products.slice(0, limit) : products;
  });

export const getStorefrontProductById = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    if (!USE_DB) {
      const { getProduct } = await import("@/lib/products");
      return gateStatic(getProduct(id) ?? null);
    }
    const { dbGetProduct } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetProduct", [id], () => dbGetProduct(id));
  });

export const getStorefrontRelatedProducts = createServerFn({ method: "GET" })
  .validator((input: { productId: string; categorySlug: string; limit?: number }) => input)
  .handler(async ({ data: { productId, categorySlug, limit = 4 } }) => {
    if (!USE_DB) {
      const { getPublishedProducts } = await import("@/lib/products");
      return gateStatic(
        getPublishedProducts()
          .filter((p) => p.isPublished && p.id !== productId && p.categorySlug === categorySlug)
          .slice(0, limit),
      );
    }
    const { dbGetProductsByCategory } = await import("@/lib/db/repositories/products.repo");
    const products = await sfCached("dbGetProductsByCategory", [categorySlug], () =>
      dbGetProductsByCategory(categorySlug),
    );
    return products.filter((p) => p.id !== productId).slice(0, limit);
  });

export const getStorefrontProductsByBrand = createServerFn({ method: "GET" })
  .validator((brandId: string) => brandId)
  .handler(async ({ data: brandId }) => {
    if (!USE_DB) {
      const { getProductsByBrand } = await import("@/lib/products");
      return gateStatic(getProductsByBrand(brandId));
    }
    const { dbGetProductsByBrand } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetProductsByBrand", [brandId], () => dbGetProductsByBrand(brandId));
  });

// ─── Bootstrap: store config + catalog meta ──────────────────────────────────
// Loaded once by the root route so every page (and SSR) gets DB-backed store
// settings, categories and brands without each component fetching separately.

export type StorefrontSubCategory = {
  id: string;
  slug: string;
  label: string;
  image: string | null;
};

export type StorefrontCategory = {
  id: string;
  slug: string;
  label: string;
  /** Icon key — resolved by CategoryIcon (falls back to keyword matching on slug/label) */
  icon: string;
  image: string | null;
  highlight: boolean;
  navOrder: number;
  description: string | null;
  subcategories: StorefrontSubCategory[];
};

export type StorefrontBrand = {
  id: string;
  name: string;
  logoUrl: string | null;
  tagline: string | null;
  shopUrl: string;
  featured: boolean;
  productCount: number | null;
};

export type StorefrontBootstrap = {
  config: import("@/config/store").StoreConfig;
  categories: StorefrontCategory[];
  brands: StorefrontBrand[];
};

export const getStorefrontBootstrap = createServerFn({ method: "GET" }).handler(
  async (): Promise<StorefrontBootstrap> => {
    const { storeConfig } = await import("@/config/store");

    if (!USE_DB) {
      const { sortedCategories } = await import("@/config/categories");
      const { brands } = await import("@/lib/brands");
      return {
        config: storeConfig,
        categories: sortedCategories.map((c, i) => ({
          id: c.slug,
          slug: c.slug,
          label: c.label,
          icon: c.icon,
          image: c.image ?? null,
          highlight: c.highlight ?? false,
          navOrder: c.navOrder ?? i,
          description: null,
          subcategories: c.subcategories.map((s) => ({
            id: s.slug,
            slug: s.slug,
            label: s.label,
            image: s.image ?? null,
          })),
        })),
        brands: brands.map((b) => ({ ...b })),
      };
    }

    return sfCached("bootstrap", [], () => loadBootstrapFromDb(storeConfig), TTL.config);
  },
);

async function loadBootstrapFromDb(
  storeConfig: import("@/config/store").StoreConfig,
): Promise<StorefrontBootstrap> {
  const [{ dbGetStoreConfig }, { db }, schema, orm] = await Promise.all([
    import("@/lib/db/repositories/settings.repo"),
    import("@/lib/db/client"),
    import("@/lib/db/schema/catalog"),
    import("drizzle-orm"),
  ]);
  const { categories, subcategories, brands, products } = schema;
  const { and, eq, isNull, asc, sql } = orm;

  const [config, cats, subs, brandRows, counts] = await Promise.all([
    dbGetStoreConfig(storeConfig),
    db
      .select()
      .from(categories)
      .where(and(eq(categories.isActive, true), isNull(categories.deletedAt)))
      .orderBy(asc(categories.navOrder), asc(categories.label)),
    db
      .select()
      .from(subcategories)
      .where(and(eq(subcategories.isActive, true), isNull(subcategories.deletedAt)))
      .orderBy(asc(subcategories.navOrder), asc(subcategories.label)),
    db
      .select()
      .from(brands)
      .where(and(eq(brands.isActive, true), isNull(brands.deletedAt)))
      .orderBy(asc(brands.sortOrder), asc(brands.name)),
    db
      .select({ brandId: products.brandId, n: sql<number>`count(*)::int` })
      .from(products)
      .where(and(eq(products.isPublished, true), isNull(products.deletedAt)))
      .groupBy(products.brandId),
  ]);

  const countByBrand = new Map(counts.map((c) => [c.brandId, c.n]));

  return {
    config,
    categories: cats.map((c) => ({
      id: c.id,
      slug: c.slug,
      label: c.label,
      icon: c.icon,
      image: c.imageUrl ?? null,
      highlight: c.highlight,
      navOrder: c.navOrder,
      description: c.description ?? null,
      subcategories: subs
        .filter((s) => s.parentId === c.id)
        .map((s) => ({ id: s.id, slug: s.slug, label: s.label, image: s.imageUrl ?? null })),
    })),
    brands: brandRows.map((b) => ({
      id: b.id,
      name: b.name,
      logoUrl: b.logoUrl ?? null,
      tagline: b.tagline ?? null,
      // Older rows were saved with an empty "?brand=" — always derive a working link.
      shopUrl: b.shopUrl && !/[?&]brand=$/.test(b.shopUrl) ? b.shopUrl : `/shop?brand=${b.id}`,
      featured: b.featured,
      productCount: countByBrand.get(b.id) ?? 0,
    })),
  };
}

// ─── Products by id (cart restore) ────────────────────────────────────────────

export const getStorefrontProductsByIds = createServerFn({ method: "GET" })
  .validator((ids: string[]) => ids.slice(0, 100))
  .handler(async ({ data: ids }) => {
    if (ids.length === 0) return [];
    if (!USE_DB) {
      const { getProduct } = await import("@/lib/products");
      return gateStatic(ids.map((id) => getProduct(id)).filter((p) => p !== undefined));
    }
    const { dbGetProductsByIds } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetProductsByIds", [ids], () => dbGetProductsByIds(ids));
  });

// ─── Homepage section products ────────────────────────────────────────────────
// Products an admin pinned to a section (via the product form or the Homepage
// Sections page) come first; the section's strategy fills the remaining slots.

export const getStorefrontSectionProducts = createServerFn({ method: "GET" })
  .validator(
    (input: {
      strategy: string;
      productIds: string[] | null;
      categorySlug: string | null;
      limit: number;
    }) => input,
  )
  .handler(async ({ data }) => {
    const limit = Math.max(1, Math.min(data.limit, 24));
    if (!USE_DB) {
      const lib = await import("@/lib/products");
      const all = lib.getPublishedProducts();
      const pinned = (data.productIds ?? [])
        .map((id) => all.find((p) => p.id === id))
        .filter((p) => p !== undefined)
        .slice(0, limit);

      const remaining = limit - pinned.length;
      if (remaining <= 0 || data.strategy === "manual") return pinned;

      const pinnedIds = new Set(pinned.map((p) => p.id));
      let candidates = all.filter((p) => !pinnedIds.has(p.id));

      switch (data.strategy) {
        case "on-sale":
          candidates = candidates
            .filter((p) => p.compareAtPrice !== null && p.compareAtPrice > p.price)
            .sort((a, b) => {
              const aDiscount = ((a.compareAtPrice! - a.price) / a.compareAtPrice!) * 100;
              const bDiscount = ((b.compareAtPrice! - b.price) / b.compareAtPrice!) * 100;
              return bDiscount - aDiscount;
            });
          break;
        case "best-selling":
          candidates.sort((a, b) => b.soldCount - a.soldCount);
          break;
        case "top-rated":
          candidates.sort((a, b) => b.rating - a.rating || b.ratingsCount - a.ratingsCount);
          break;
        case "category":
          candidates = data.categorySlug
            ? candidates.filter((p) => p.categorySlug === data.categorySlug)
            : candidates;
          break;
        case "newest":
        default:
          candidates.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          );
          break;
      }

      return gateStatic([...pinned, ...candidates.slice(0, remaining)]);
    }
    const { dbGetSectionProducts } = await import("@/lib/db/repositories/products.repo");
    return sfCached("dbGetSectionProducts", [{ ...data, limit }], () =>
      dbGetSectionProducts({ ...data, limit }),
    );
  });
