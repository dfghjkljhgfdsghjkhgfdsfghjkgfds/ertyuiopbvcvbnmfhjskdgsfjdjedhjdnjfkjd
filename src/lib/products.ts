/**
 * PRODUCT DATA TYPES & CATALOGUE — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * The Product type is intentionally rich so the template supports the full
 * WooCommerce-style feature set from day one. Fields that are not yet used in
 * the current UI are still typed here so components can progressively adopt
 * them without schema changes.
 *
 * For a real store, replace the static `products` array with an API/database
 * call. The type contract stays the same regardless of data source.
 */

import type { ProductPolicies, ShippingChargeType } from "@/lib/fulfilment";

// ─── Supporting Types ─────────────────────────────────────────────────────────

/** A single product image */
export type ProductImage = {
  url: string;
  alt: string;
  /** true = the image shown first in galleries and cards */
  isPrimary: boolean;
};

/** A selectable option value within a variant attribute e.g. "Red", "500W" */
export type AttributeOption = {
  value: string;
  label: string;
  /** Optional swatch colour (hex) for colour-type attributes */
  swatch?: string;
  /** Gallery shown when this value is selected (e.g. the Black colour's photos) */
  images?: string[];
};

/** A product attribute with its available options e.g. { name: "Wattage", options: [...] } */
export type ProductAttribute = {
  name: string;
  /** Used for filtering — should be a URL-safe slug */
  slug: string;
  options: AttributeOption[];
};

/**
 * A product variant — a specific combination of attribute values.
 * e.g. { Wattage: "9W", Base: "E27" }
 */
export type ProductVariant = {
  id: string;
  /** Attribute slug -> selected option value mapping */
  attributes: Record<string, string>;
  price: number;
  /** Original / crossed-out price. null = no discount shown */
  compareAtPrice: number | null;
  /** null = unlimited / not tracked */
  stockQty: number | null;
  sku: string | null;
  /** Images for this exact combination (falls back to option, then product images) */
  imageUrls?: string[];
  /** false = combination exists but can't be bought */
  isActive?: boolean;
  lowStockThreshold?: number | null;
};

/** Badge shown on product cards */
export type ProductBadge = {
  label: string;
  tone: "sale" | "new" | "off" | "hot" | "custom";
  /** Background colour for tone "custom" (#hex) */
  color?: string | null;
};

/** Shipping override at the product level (overrides store defaults) */
export type ProductShipping = {
  /** Weight of one unit in kg */
  weightKg: number | null;
  /** Weight of the whole product / pack in kg */
  packageWeightKg?: number | null;
  /** true = this product ships for free regardless of cart total */
  freeShipping: boolean;
};

// ─── Core Product Type ────────────────────────────────────────────────────────

export type Product = {
  // ── Identity ──────────────────────────────────────────────────────────────
  /** URL-safe unique identifier — used in /product/:id routes */
  id: string;
  name: string;
  /** Short marketing description shown on product cards / listing pages */
  shortDescription: string;
  /** Full HTML/markdown description shown on the product detail page */
  longDescription: string;
  /** Brand / manufacturer name */
  brand: string | null;
  /** Product SKU (simple products without variants) */
  sku: string | null;

  // ── Categorisation ────────────────────────────────────────────────────────
  /** Top-level category slug — must match a slug in src/config/categories.ts */
  categorySlug: string;
  /** Primary plus additional category slugs used by shop category filtering. */
  categorySlugs?: string[];
  /** Subcategory slug — must match a subcategory slug under the parent category */
  subCategorySlug: string | null;
  /** Free-form tags for search and filtering */
  tags: string[];

  // ── Pricing ───────────────────────────────────────────────────────────────
  /** Selling price in the store's currency */
  price: number;
  /**
   * Original / compare-at price.
   * When set and higher than price, a strikethrough is shown.
   * null = no discount indicator.
   */
  compareAtPrice: number | null;
  /**
   * Discount percentage override.
   * When null the UI calculates it from price vs compareAtPrice.
   */
  discountPercent: number | null;

  // ── Images ────────────────────────────────────────────────────────────────
  images: ProductImage[];
  /** YouTube video ids shown after the photos in the gallery */
  videos?: string[];
  /** Gallery order keys: "image:<url>" / "video:<id>" (empty = photos then videos) */
  mediaOrder?: string[];

  // ── Inventory ─────────────────────────────────────────────────────────────
  /** null = unlimited / stock not tracked */
  stockQty: number | null;
  /** true = show "In Stock" / "Out of Stock" indicator */
  trackInventory: boolean;

  // ── Variants & Attributes ─────────────────────────────────────────────────
  /**
   * Defined attributes (e.g. Wattage, Colour, Size).
   * Empty array = simple product with no variants.
   */
  attributes: ProductAttribute[];
  /**
   * All purchasable variants (combinations of attribute values).
   * Empty array = simple product; use the top-level price/stockQty.
   */
  variants: ProductVariant[];

  // ── Social Proof ──────────────────────────────────────────────────────────
  /** Average rating 1–5 */
  rating: number;
  /** Total number of ratings/reviews */
  ratingsCount: number;
  /** Number of units sold (used for "X sold" social proof) */
  soldCount: number;

  // ── Display ───────────────────────────────────────────────────────────────
  badge: ProductBadge | null;
  /** true = product appears in listings; false = hidden/draft */
  isPublished: boolean;
  /** true = pinned to the top of listings */
  isFeatured: boolean;
  /** Per-product SEO overrides set in admin (absent for static catalogue items) */
  seo?: { title: string | null; description: string | null; keywords: string | null };
  /** Option slug (e.g. "colour") whose values are listed as separate cards */
  splitVariantsBy?: string | null;
  /** Set on a listing card made for one option value (see splitVariantCards) */
  cardOption?: { slug: string; value: string; label: string } | null;

  // ── Shipping ──────────────────────────────────────────────────────────────
  shipping: ProductShipping;
  /** Delivery & stock behaviour configured in admin (absent for static items) */
  fulfilment?: {
    chargeType: ShippingChargeType;
    deliveryMode: "default" | "custom";
    processingDays: number | null;
    allowBackorder: boolean;
    lowStockThreshold: number | null;
  };
  /** Resolved return / warranty / guarantee / expiry terms */
  policies?: ProductPolicies;

  // ── Timestamps ────────────────────────────────────────────────────────────
  /** ISO 8601 date string */
  createdAt: string;
  updatedAt: string;
};

// ─── Helper: build a primary image shortcut ──────────────────────────────────

/** Returns the URL of the primary image, or the first image, or a fallback. */
export function getPrimaryImage(product: Product): string {
  const primary = product.images.find((img) => img.isPrimary);
  return primary?.url ?? product.images[0]?.url ?? "";
}

/** Returns the effective discount percent for display (0 if no discount). */
export function getDiscountPercent(product: Product): number {
  if (product.discountPercent !== null) return product.discountPercent;
  if (product.compareAtPrice && product.compareAtPrice > product.price) {
    return Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100);
  }
  return 0;
}

// ─── LightMart Product Catalogue ─────────────────────────────────────────────
//
// NOTE: These are representative sample products for the LightMart demo.
// categorySlug values must match slugs defined in src/config/categories.ts.
// brand values match brand ids defined in src/lib/brands.ts.
// Placeholder images reuse existing assets — swap images[] entries for real photos.
//
// In production, replace this static array with a database/API fetch.

export const products: Product[] = [
  {
    id: "smarten-battery",
    name: "Smarten Battery",
    shortDescription: "High-performance rechargeable battery for smart devices.",
    longDescription:
      "Premium quality rechargeable battery with long-lasting power. " +
      "Compatible with various smart home devices and lighting systems. " +
      "Fast charging capability with built-in safety features. " +
      "Reliable performance for continuous operation.",
    brand: "smarten",
    sku: "LM-BATT-SMARTEN",
    categorySlug: "electrical-accessories",
    subCategorySlug: null,
    tags: ["battery", "rechargeable", "smarten", "smart-device"],
    price: 850,
    compareAtPrice: 1200,
    discountPercent: null,
    images: [
      {
        url: "https://static-01.daraz.com.np/p/0b61aa3b806511a7dcac64356b82aaca.jpg",
        alt: "Smarten Battery",
        isPrimary: true,
      },
    ],
    stockQty: 150,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 5,
    ratingsCount: 42,
    soldCount: 280,
    badge: { label: "Hot", tone: "hot" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 0.3, freeShipping: false },
    createdAt: "2024-01-10T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
  },
  {
    id: "wall-lamp",
    name: "Modern Wall Lamp",
    shortDescription: "Elegant wall-mounted lamp for indoor lighting.",
    longDescription:
      "Contemporary design wall lamp perfect for hallways, bedrooms, and living spaces. " +
      "Energy-efficient LED compatible with adjustable brightness. " +
      "Easy installation with mounting hardware included. " +
      "Durable construction with premium finish.",
    brand: "havells",
    sku: "LM-WALL-LAMP-01",
    categorySlug: "wall-lights",
    subCategorySlug: null,
    tags: ["wall-lamp", "indoor", "modern", "decorative"],
    price: 1850,
    compareAtPrice: 2400,
    discountPercent: null,
    images: [
      {
        url: "https://static.vecteezy.com/system/resources/previews/048/743/381/non_2x/wall-lamp-isolated-on-a-transparent-background-png.png",
        alt: "Modern Wall Lamp",
        isPrimary: true,
      },
    ],
    stockQty: 95,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 5,
    ratingsCount: 67,
    soldCount: 340,
    badge: { label: "Sale", tone: "sale" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 1.5, freeShipping: false },
    createdAt: "2024-03-15T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
  },
  {
    id: "gate-light",
    name: "Outdoor Gate Light",
    shortDescription: "Weatherproof gate light for outdoor security and decoration.",
    longDescription:
      "Heavy-duty outdoor gate light with IP65 waterproof rating. " +
      "Perfect for main gates, driveways, and garden pathways. " +
      "Durable aluminum construction with rust-resistant coating. " +
      "Compatible with motion sensors and timers for automated operation.",
    brand: "philips",
    sku: "LM-GATE-LIGHT-01",
    categorySlug: "outdoor-lights",
    subCategorySlug: null,
    tags: ["gate-light", "outdoor", "waterproof", "security"],
    price: 2450,
    compareAtPrice: 3100,
    discountPercent: null,
    images: [
      {
        url: "https://img.drz.lazcdn.com/static/np/p/98fe39a7afc5c711bbd37f9289d9ef84.jpg_960x960q80.jpg_.webp",
        alt: "Outdoor Gate Light",
        isPrimary: true,
      },
    ],
    stockQty: 72,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 4,
    ratingsCount: 53,
    soldCount: 215,
    badge: { label: "New", tone: "new" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 2.0, freeShipping: false },
    createdAt: "2024-05-01T00:00:00Z",
    updatedAt: "2024-06-15T00:00:00Z",
  },
  {
    id: "wall-light-modern",
    name: "Modern Wall Light",
    shortDescription: "Stylish wall-mounted light fixture for contemporary interiors.",
    longDescription:
      "Premium quality wall light with elegant design suitable for living rooms and bedrooms. " +
      "Energy-efficient LED technology with warm ambient lighting. " +
      "Sturdy metal construction with decorative glass accents. " +
      "Easy to install with all mounting accessories included.",
    brand: "havells",
    sku: "LM-WALL-LIGHT-02",
    categorySlug: "wall-lights",
    subCategorySlug: null,
    tags: ["wall-light", "modern", "decorative", "indoor"],
    price: 1650,
    compareAtPrice: 2200,
    discountPercent: null,
    images: [
      {
        url: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSSgd36-NsJpd8uFAG9Qa87i854dyIG5QlmNpOw0gh1_g&s=10",
        alt: "Modern Wall Light",
        isPrimary: true,
      },
    ],
    stockQty: 88,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 4,
    ratingsCount: 45,
    soldCount: 198,
    badge: { label: "Sale", tone: "sale" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 1.2, freeShipping: false },
    createdAt: "2024-04-10T00:00:00Z",
    updatedAt: "2024-06-10T00:00:00Z",
  },
  {
    id: "flood-light-brilliant",
    name: "Brilliant Flood Light",
    shortDescription: "High-power LED flood light for outdoor illumination.",
    longDescription:
      "Professional-grade Brilliant brand flood light with wide-angle beam. " +
      "IP66 waterproof rating perfect for gardens, parking areas, and building facades. " +
      "High-efficiency LED chip with long lifespan and low power consumption. " +
      "Adjustable bracket for precise angle positioning.",
    brand: "brilliant",
    sku: "LM-FLOOD-BRILLIANT",
    categorySlug: "outdoor-lights",
    subCategorySlug: null,
    tags: ["flood-light", "outdoor", "brilliant", "waterproof", "security"],
    price: 3850,
    compareAtPrice: 4500,
    discountPercent: null,
    images: [
      {
        url: "https://static-01.daraz.com.np/p/0b175ed5197f6ed6d7fb818edcbd6fdf.jpg",
        alt: "Brilliant Flood Light",
        isPrimary: true,
      },
    ],
    stockQty: 45,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 5,
    ratingsCount: 78,
    soldCount: 412,
    badge: { label: "Hot", tone: "hot" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 2.8, freeShipping: false },
    createdAt: "2024-03-20T00:00:00Z",
    updatedAt: "2024-06-05T00:00:00Z",
  },
  {
    id: "crystal-jhumar-chandelier",
    name: "Crystal Jhumar Chandelier",
    shortDescription: "Elegant crystal chandelier with golden metal frame for luxury interiors.",
    longDescription:
      "Stunning crystal jhumar chandelier featuring premium K9 crystals and golden metal accents. " +
      "Perfect centerpiece for drawing rooms, dining areas, and entrance halls. " +
      "Multi-tier design with sparkling crystal beads for maximum light reflection. " +
      "Compatible with E14 bulbs, suitable for high ceilings.",
    brand: "orient",
    sku: "LM-JHUMAR-CRYSTAL-GOLD",
    categorySlug: "ceiling-lights",
    subCategorySlug: null,
    tags: ["jhumar", "chandelier", "crystal", "luxury", "decorative"],
    price: 8950,
    compareAtPrice: 11500,
    discountPercent: null,
    images: [
      {
        url: "https://png.pngtree.com/png-vector/20250929/ourmid/pngtree-elegant-small-ceiling-jhumar-light-crystal-hanging-chandelier-with-golden-metal-png-image_17622307.webp",
        alt: "Crystal Jhumar Chandelier",
        isPrimary: true,
      },
    ],
    stockQty: 22,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 5,
    ratingsCount: 34,
    soldCount: 156,
    badge: { label: "New", tone: "new" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 4.5, freeShipping: false },
    createdAt: "2024-05-15T00:00:00Z",
    updatedAt: "2024-06-18T00:00:00Z",
  },
  {
    id: "hanging-pendant-light",
    name: "Decorative Hanging Light",
    shortDescription: "Modern hanging pendant light for kitchen and dining areas.",
    longDescription:
      "Contemporary hanging light with sleek design and adjustable cable length. " +
      "Perfect for kitchen islands, dining tables, and breakfast bars. " +
      "Durable construction with high-quality finish and easy installation. " +
      "Provides focused task lighting with ambient glow.",
    brand: "philips",
    sku: "LM-HANG-PENDANT-01",
    categorySlug: "pendant-lights",
    subCategorySlug: "single-pendant",
    tags: ["hanging-light", "pendant", "modern", "kitchen", "dining"],
    price: 2750,
    compareAtPrice: 3400,
    discountPercent: null,
    images: [
      {
        url: "https://freepngimg.com/save/50909-hanging-light-free-transparent-image-hq/1000x1000",
        alt: "Decorative Hanging Light",
        isPrimary: true,
      },
    ],
    stockQty: 64,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 4,
    ratingsCount: 56,
    soldCount: 287,
    badge: { label: "Sale", tone: "sale" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 1.8, freeShipping: false },
    createdAt: "2024-04-25T00:00:00Z",
    updatedAt: "2024-06-12T00:00:00Z",
  },
  {
    id: "smarten-battery-150ah",
    name: "Smarten Saver Battery 150Ah",
    shortDescription: "High-capacity 150Ah inverter battery for long backup hours.",
    longDescription:
      "Smarten Saver series 150Ah tubular inverter battery with advanced technology. " +
      "Designed for extended power backup with low maintenance requirements. " +
      "Robust construction with high corrosion resistance and longer service life. " +
      "Ideal for homes and offices requiring reliable power backup during outages.",
    brand: "smarten",
    sku: "LM-BATT-SMARTEN-150AH",
    categorySlug: "electrical-accessories",
    subCategorySlug: null,
    tags: ["battery", "inverter-battery", "smarten", "150ah", "power-backup"],
    price: 12500,
    compareAtPrice: 15000,
    discountPercent: null,
    images: [
      {
        url: "https://5.imimg.com/data5/SELLER/Default/2021/12/GD/CA/CE/26534021/smarten-saver-170-ah.jpeg",
        alt: "Smarten Saver Battery 150Ah",
        isPrimary: true,
      },
    ],
    stockQty: 38,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 5,
    ratingsCount: 62,
    soldCount: 245,
    badge: { label: "Hot", tone: "hot" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 55.0, freeShipping: false },
    createdAt: "2024-03-05T00:00:00Z",
    updatedAt: "2024-06-08T00:00:00Z",
  },
  {
    id: "smarten-inverter-bravo-2500va",
    name: "Smarten Bravo Inverter 2.5KVA",
    shortDescription: "Smarten Bravo 2.5KVA pure sine wave inverter with advanced features.",
    longDescription:
      "Smarten Bravo series 2.5KVA pure sine wave inverter with intelligent battery management. " +
      "Features LCD display showing battery status, load, and backup time. " +
      "Multiple protection systems including overload, short circuit, and deep discharge protection. " +
      "Compatible with all types of batteries and provides stable power for all home appliances.",
    brand: "smarten",
    sku: "LM-INV-SMARTEN-BRAVO-2.5KVA",
    categorySlug: "electrical-accessories",
    subCategorySlug: null,
    tags: ["inverter", "smarten", "bravo", "2.5kva", "pure-sine-wave", "power-backup"],
    price: 18750,
    compareAtPrice: 22000,
    discountPercent: null,
    images: [
      {
        url: "https://www.smartenpowersystems.com/wp-content/uploads/2021/12/BRAVO-2.5KVA.jpg",
        alt: "Smarten Bravo Inverter 2.5KVA",
        isPrimary: true,
      },
    ],
    stockQty: 28,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 5,
    ratingsCount: 47,
    soldCount: 189,
    badge: { label: "New", tone: "new" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 12.5, freeShipping: false },
    createdAt: "2024-05-10T00:00:00Z",
    updatedAt: "2024-06-20T00:00:00Z",
  },
];

// ─── Lookup Helpers ───────────────────────────────────────────────────────────

/** Find a product by its id. Returns undefined if not found. */
export function getProduct(id: string): Product | undefined {
  return products.find((p) => p.id === id);
}

/** Get all published products. */
export function getPublishedProducts(): Product[] {
  return products.filter((p) => p.isPublished);
}

/** Get products by category slug. */
export function getProductsByCategory(categorySlug: string): Product[] {
  return products.filter((p) => p.isPublished && p.categorySlug === categorySlug);
}

/** Get featured products up to a limit. */
export function getFeaturedProducts(limit?: number): Product[] {
  const featured = products.filter((p) => p.isPublished && p.isFeatured);
  return limit ? featured.slice(0, limit) : featured;
}

/** Get best-selling products (sorted by soldCount desc) up to a limit. */
export function getBestSellingProducts(limit?: number): Product[] {
  const sorted = products.filter((p) => p.isPublished).sort((a, b) => b.soldCount - a.soldCount);
  return limit ? sorted.slice(0, limit) : sorted;
}

/** Get newest products (sorted by createdAt desc) up to a limit. */
export function getNewestProducts(limit?: number): Product[] {
  const sorted = products
    .filter((p) => p.isPublished)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return limit ? sorted.slice(0, limit) : sorted;
}

/** Get products that are on sale (have a compareAtPrice > price). */
export function getOnSaleProducts(limit?: number): Product[] {
  const onSale = products.filter(
    (p) => p.isPublished && p.compareAtPrice !== null && p.compareAtPrice > p.price,
  );
  return limit ? onSale.slice(0, limit) : onSale;
}

/** Get related products: same category, excluding the current product. */
export function getRelatedProducts(product: Product, limit = 4): Product[] {
  return products
    .filter((p) => p.isPublished && p.id !== product.id && p.categorySlug === product.categorySlug)
    .slice(0, limit);
}

/** Get products by brand id. */
export function getProductsByBrand(brandId: string): Product[] {
  return products.filter((p) => p.isPublished && p.brand === brandId);
}

/** Get top-rated products (sorted by rating desc, then ratingsCount desc) up to a limit. */
export function getTopRatedProducts(limit?: number): Product[] {
  const sorted = products
    .filter((p) => p.isPublished)
    .sort((a, b) => b.rating - a.rating || b.ratingsCount - a.ratingsCount);
  return limit ? sorted.slice(0, limit) : sorted;
}

/** Get all unique brand ids present in published products. */
export function getProductBrands(): string[] {
  const brands = new Set<string>();
  products.forEach((p) => {
    if (p.isPublished && p.brand) brands.add(p.brand);
  });
  return Array.from(brands);
}
