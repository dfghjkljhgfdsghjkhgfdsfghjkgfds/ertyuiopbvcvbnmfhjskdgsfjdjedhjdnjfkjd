/**
 * DATABASE SEED — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Migrates all static TypeScript data into the database.
 * Safe to re-run — uses INSERT OR IGNORE (onConflictDoNothing) throughout.
 *
 * Run: npx tsx src/lib/db/seed.ts
 *      (or: node --import tsx/esm src/lib/db/seed.ts)
 *
 * The script:
 *   1. Applies pending migrations (creates tables if they don't exist)
 *   2. Seeds roles & permissions
 *   3. Seeds categories + subcategories
 *   4. Seeds brands
 *   5. Seeds products + images
 *   6. Seeds hero banners, promo banners, featured sections, category spotlights
 *   7. Seeds store settings
 *   8. Seeds payment method config defaults
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

import * as schema from "./schema/index";
import {
  adminRoles,
  adminPermissions,
  categories,
  subcategories,
  brands,
  products,
  productImages,
  heroBanners,
  promoBanners,
  featuredSections,
  categorySpotlights,
  festiveAnnouncements,
  storeSettings,
  paymentMethodConfigs,
} from "./schema/index";
import { ADMIN_ROLE_NAMES, ROLE_PERMISSIONS } from "./schema/roles";

// ─── Static data imports ──────────────────────────────────────────────────────
// Import directly from static files — seed only runs server-side
import { categories as staticCategories } from "../../config/categories";
import { brands as staticBrands } from "../brands";
import { products as staticProducts } from "../products";
import {
  heroBanners as staticHeroBanners,
  promoBanners as staticPromoBanners,
  featuredSections as staticFeaturedSections,
  categorySpotlights as staticCategorySpotlights,
} from "../../config/banners";
import { storeConfig } from "../../config/store";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function genId(): string {
  const ts = Date.now().toString(36);
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${ts}_${rnd}`;
}

const now = new Date().toISOString();

// ─── Client setup ─────────────────────────────────────────────────────────────

// Use explicit params if set (avoids URL-encoding issues with special char passwords)
const queryClient = process.env["DATABASE_HOST"]
  ? postgres({
      host: process.env["DATABASE_HOST"],
      port: Number(process.env["DATABASE_PORT"] ?? 5432),
      database: process.env["DATABASE_NAME"] ?? "postgres",
      username: process.env["DATABASE_USER"] ?? "postgres",
      password: process.env["DATABASE_PASSWORD"] ?? "",
      prepare: false,
      ssl: "require",
    })
  : postgres(process.env["DATABASE_URL"] ?? "", {
      prepare: false,
      ssl: process.env["NODE_ENV"] === "production" ? "require" : "prefer",
    });

const db = drizzle(queryClient, { schema });

// ─── 1. Roles & Permissions ───────────────────────────────────────────────────

async function seedRoles() {
  console.log("  → Seeding roles & permissions (v2 flat-permission schema)...");

  const roleDescriptions: Record<string, string> = {
    super_admin: "Full access to everything including staff management",
    admin: "Full store management, cannot manage other admins",
    catalog_manager: "Manages products, categories, brands, inventory, and media",
    order_manager: "Manages orders, fulfilment, and inventory adjustments",
    content_manager: "Manages homepage content, banners, promos, and media",
    customer_support: "View-only access to orders, customers, and reviews",
  };

  const roleIdMap: Record<string, string> = {
    super_admin: "role_super_admin",
    admin: "role_admin",
    catalog_manager: "role_catalog_manager",
    order_manager: "role_order_manager",
    content_manager: "role_content_manager",
    customer_support: "role_customer_support",
  };

  let roleCount = 0;
  let permCount = 0;

  for (const roleName of ADMIN_ROLE_NAMES) {
    const roleId = roleIdMap[roleName]!;
    await db
      .insert(adminRoles)
      .values({
        id: roleId,
        name: roleName,
        description: roleDescriptions[roleName] ?? roleName,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
    roleCount++;

    const perms = ROLE_PERMISSIONS[roleName];
    for (const permission of perms) {
      await db
        .insert(adminPermissions)
        .values({
          id: `perm_${roleName}_${permission.replace(".", "_")}`,
          roleId,
          permission,
          createdAt: now,
        })
        .onConflictDoNothing();
      permCount++;
    }
  }

  console.log(`     ✓ ${roleCount} roles, ${permCount} permissions`);
}

// ─── 2. Categories & Subcategories ────────────────────────────────────────────

async function seedCategories() {
  console.log("  → Seeding categories & subcategories...");
  let catCount = 0;
  let subCount = 0;

  for (const cat of staticCategories) {
    await db
      .insert(categories)
      .values({
        id: cat.slug, // use slug as PK for easy FK lookup
        slug: cat.slug,
        label: cat.label,
        icon: cat.icon,
        imageUrl: cat.image ?? null,
        highlight: cat.highlight ?? false,
        navOrder: cat.navOrder ?? 50,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
    catCount++;

    for (const sub of cat.subcategories) {
      await db
        .insert(subcategories)
        .values({
          id: `${cat.slug}__${sub.slug}`,
          parentId: cat.slug,
          slug: sub.slug,
          label: sub.label,
          imageUrl: sub.image ?? null,
          navOrder: 50,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();
      subCount++;
    }
  }

  console.log(`     ✓ ${catCount} categories, ${subCount} subcategories`);
}

// ─── 3. Brands ────────────────────────────────────────────────────────────────

async function seedBrands() {
  console.log("  → Seeding brands...");

  for (const brand of staticBrands) {
    await db
      .insert(brands)
      .values({
        id: brand.id,
        name: brand.name,
        logoUrl: brand.logoUrl,
        tagline: brand.tagline,
        shopUrl: brand.shopUrl,
        featured: brand.featured,
        productCount: brand.productCount,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  console.log(`     ✓ ${staticBrands.length} brands`);
}

// ─── 4. Products & Images ─────────────────────────────────────────────────────

async function seedProducts() {
  console.log("  → Seeding products & images...");
  let prodCount = 0;
  let imgCount = 0;

  for (const p of staticProducts) {
    // Resolve subcategory DB id
    const subId = p.subCategorySlug ? `${p.categorySlug}__${p.subCategorySlug}` : null;

    await db
      .insert(products)
      .values({
        id: p.id,
        name: p.name,
        shortDescription: p.shortDescription,
        longDescription: p.longDescription,
        brandId: p.brand,
        sku: p.sku,
        categoryId: p.categorySlug,
        subcategoryId: subId,
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        discountPercent: p.discountPercent,
        stockQty: p.stockQty,
        trackInventory: p.trackInventory,
        rating: p.rating,
        ratingsCount: p.ratingsCount,
        soldCount: p.soldCount,
        badgeLabel: p.badge?.label ?? null,
        badgeTone: p.badge?.tone ?? null,
        isPublished: p.isPublished,
        isFeatured: p.isFeatured,
        weightKg: p.shipping.weightKg,
        freeShipping: p.shipping.freeShipping,
        tags: JSON.stringify(p.tags),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })
      .onConflictDoNothing();
    prodCount++;

    for (let i = 0; i < p.images.length; i++) {
      const img = p.images[i]!;
      await db
        .insert(productImages)
        .values({
          id: `${p.id}_img_${i}`,
          productId: p.id,
          url: img.url,
          alt: img.alt,
          isPrimary: img.isPrimary,
          sortOrder: i,
          createdAt: now,
        })
        .onConflictDoNothing();
      imgCount++;
    }
  }

  console.log(`     ✓ ${prodCount} products, ${imgCount} images`);
}

// ─── 5. Homepage Content ──────────────────────────────────────────────────────

async function seedHomepage() {
  console.log("  → Seeding homepage content...");

  // Hero banners
  for (let i = 0; i < staticHeroBanners.length; i++) {
    const b = staticHeroBanners[i]!;
    await db
      .insert(heroBanners)
      .values({
        id: b.id,
        eyebrow: b.eyebrow ?? null,
        heading: b.heading,
        subtext: b.subtext,
        ctaLabel: b.ctaLabel,
        ctaHref: b.ctaHref,
        secondaryCta: b.secondaryCta ? JSON.stringify(b.secondaryCta) : null,
        imageUrl: b.image,
        imageAlt: b.imageAlt,
        bgColorClass: b.bgColorClass,
        textColorClass: b.textColorClass,
        accentClass: b.accentClass ?? null,
        sortOrder: i,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  // Promo banners
  for (let i = 0; i < staticPromoBanners.length; i++) {
    const b = staticPromoBanners[i]!;
    await db
      .insert(promoBanners)
      .values({
        id: b.id,
        label: b.label,
        description: b.description,
        icon: b.icon,
        href: b.href ?? null,
        sortOrder: i,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  // Featured sections
  for (let i = 0; i < staticFeaturedSections.length; i++) {
    const s = staticFeaturedSections[i]!;
    await db
      .insert(featuredSections)
      .values({
        id: s.id,
        heading: s.heading,
        subtitle: s.subtitle ?? null,
        strategy: s.strategy,
        productIds: s.productIds ? JSON.stringify(s.productIds) : null,
        categoryId: s.categorySlug ?? null,
        limitCount: s.limit,
        viewAllHref: s.viewAllHref,
        badgeLabel: s.badge?.label ?? null,
        badgeColor: s.badge?.color ?? null,
        sortOrder: i,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  // Category spotlights
  for (let i = 0; i < staticCategorySpotlights.length; i++) {
    const s = staticCategorySpotlights[i]!;
    await db
      .insert(categorySpotlights)
      .values({
        id: `spotlight_${s.categorySlug}`,
        categoryId: s.categorySlug,
        imageUrl: s.image ?? null,
        productCount: s.productCount ?? null,
        sortOrder: i,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  console.log(
    `     ✓ ${staticHeroBanners.length} hero banners, ${staticPromoBanners.length} promo banners, ${staticFeaturedSections.length} sections, ${staticCategorySpotlights.length} spotlights`,
  );

  // Festive announcements (default welcome messages)
  const defaultAnnouncements = [
    {
      id: "announce_dashain_1",
      festivalType: "dashain" as const,
      message: "🎊 Dashain Special Offers — Shop Your Favorites",
      sortOrder: 0,
    },
    {
      id: "announce_dashain_2",
      festivalType: "dashain" as const,
      message: "✨ Celebrate with Amazing Deals",
      sortOrder: 1,
    },
    {
      id: "announce_dashain_3",
      festivalType: "dashain" as const,
      message: "🪷 Festive Savings on Premium Products",
      sortOrder: 2,
    },
    {
      id: "announce_chhath_1",
      festivalType: "chhath" as const,
      message: "🌅 Chhath Puja Collection — Explore Festive Deals",
      sortOrder: 0,
    },
    {
      id: "announce_chhath_2",
      festivalType: "chhath" as const,
      message: "🙏 Celebrate Tradition with Special Offers",
      sortOrder: 1,
    },
    {
      id: "announce_chhath_3",
      festivalType: "chhath" as const,
      message: "💛 Golden Moments, Greater Savings",
      sortOrder: 2,
    },
  ];

  for (const a of defaultAnnouncements) {
    await db
      .insert(festiveAnnouncements)
      .values({
        id: a.id,
        festivalType: a.festivalType,
        message: a.message,
        sortOrder: a.sortOrder,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  console.log(`     ✓ ${defaultAnnouncements.length} festive announcements`);
}

// ─── 6. Store Settings ────────────────────────────────────────────────────────

async function seedStoreSettings() {
  console.log("  → Seeding store settings...");

  const settings: Array<{ key: string; value: unknown; description: string }> = [
    { key: "store.name", value: storeConfig.name, description: "Store display name" },
    { key: "store.tagline", value: storeConfig.tagline, description: "Store tagline for SEO" },
    { key: "store.logoPath", value: storeConfig.logoPath, description: "Logo path or URL" },
    { key: "store.siteUrl", value: storeConfig.siteUrl, description: "Production site URL" },
    { key: "store.locale", value: storeConfig.locale, description: "BCP 47 locale string" },
    {
      key: "currency.code",
      value: storeConfig.currencyCode,
      description: "ISO 4217 currency code",
    },
    {
      key: "currency.symbol",
      value: storeConfig.currencySymbol,
      description: "Currency symbol displayed in UI",
    },
    {
      key: "currency.position",
      value: storeConfig.currencyPosition,
      description: "'prefix' or 'suffix'",
    },
    {
      key: "contact.email",
      value: storeConfig.contact.email,
      description: "Support email address",
    },
    { key: "contact.phone", value: storeConfig.contact.phone, description: "Support phone number" },
    {
      key: "contact.address",
      value: storeConfig.contact.address,
      description: "Physical store address",
    },
    {
      key: "social.facebook",
      value: storeConfig.social.facebook,
      description: "Facebook page URL",
    },
    {
      key: "social.instagram",
      value: storeConfig.social.instagram,
      description: "Instagram profile URL",
    },
    {
      key: "social.twitter",
      value: storeConfig.social.twitter,
      description: "Twitter/X profile URL",
    },
    {
      key: "social.youtube",
      value: storeConfig.social.youtube,
      description: "YouTube channel URL",
    },
    {
      key: "social.whatsapp",
      value: storeConfig.social.whatsapp,
      description: "WhatsApp contact URL",
    },
    {
      key: "shipping.freeThreshold",
      value: storeConfig.shipping.freeShippingThreshold,
      description: "Minimum order for free shipping (USD)",
    },
    {
      key: "shipping.processingDays",
      value: storeConfig.shipping.processingDays,
      description: "Days to pack & dispatch (delivery charges live in delivery_zones)",
    },
    {
      key: "tax.pricesIncludeTax",
      value: storeConfig.tax.pricesIncludeTax,
      description: "Are displayed prices tax-inclusive?",
    },
    {
      key: "tax.defaultRate",
      value: storeConfig.tax.defaultRate,
      description: "Default tax rate (decimal, e.g. 0.13)",
    },
    {
      key: "display.productsPerPage",
      value: storeConfig.display.productsPerPage,
      description: "Products shown per listing page",
    },
    {
      key: "display.relatedProductsCount",
      value: storeConfig.display.relatedProductsCount,
      description: "Related products shown on product detail",
    },
    {
      key: "display.lowStockThreshold",
      value: storeConfig.display.lowStockThreshold,
      description: "Show low-stock warning below this qty",
    },
  ];

  for (const s of settings) {
    await db
      .insert(storeSettings)
      .values({
        key: s.key,
        value: JSON.stringify(s.value),
        description: s.description,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  console.log(`     ✓ ${settings.length} store settings`);
}

// ─── 7. Payment Method Configs ────────────────────────────────────────────────

async function seedPaymentMethods() {
  console.log("  → Seeding payment method configs...");

  const methods: (typeof paymentMethodConfigs.$inferInsert)[] = [
    {
      id: "pmc_cod",
      methodId: "cash_on_delivery",
      label: "Pay on Delivery",
      isAvailable: true,
      config: "{}",
      updatedAt: now,
    },
    {
      id: "pmc_online",
      methodId: "online_payment",
      label: "Online Payment",
      isAvailable: false,
      config: "{}",
      updatedAt: now,
    },
  ];

  for (const m of methods) {
    await db.insert(paymentMethodConfigs).values(m).onConflictDoNothing();
  }

  console.log(`     ✓ ${methods.length} payment methods`);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function seed() {
  console.log("\n🌱 ADS Wholesaler Database Seed\n");
  console.log("  Applying migrations...");

  await migrate(db, { migrationsFolder: "./src/lib/db/migrations" });
  console.log("  ✓ Migrations applied\n");

  await seedRoles();
  await seedCategories();
  await seedBrands();
  await seedProducts();
  await seedHomepage();
  await seedStoreSettings();
  await seedPaymentMethods();

  console.log("\n✅ Seed complete.\n");
  process.exit(0);
}

seed().catch((err) => {
  console.error("\n❌ Seed failed:", err);
  process.exit(1);
});
