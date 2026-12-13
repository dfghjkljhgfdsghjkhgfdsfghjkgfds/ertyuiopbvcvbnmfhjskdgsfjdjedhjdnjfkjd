/**
 * PRODUCT DATA TYPES & CATALOGUE — grocery wholesale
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
  /** Set by the server for guests: prices withheld (B2B — sign in to see prices) */
  priceHidden?: boolean;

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

// ─── Grocery Product Catalogue ─────────────────────────────────────────────────
//
// NOTE: These are sample wholesale grocery products (seeded into the database).
// categorySlug values must match slugs defined in src/config/categories.ts.
// brand values match brand ids defined in src/lib/brands.ts.
// Placeholder images reuse existing assets — swap images[] entries for real photos.
//
// In production, replace this static array with a database/API fetch.

export const products: Product[] = [
  {
    "id": "fresh-strawberries-flat",
    "name": "Fresh Strawberries",
    "shortDescription": "Flat of 8 × 1 lb clamshells",
    "longDescription": "<p><strong>Fresh Strawberries</strong> — Flat of 8 × 1 lb clamshells. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0001",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-fruits",
    "tags": [
      "berries",
      "fruit"
    ],
    "price": 23.5,
    "compareAtPrice": 28,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1601004890684-d8cbf643f5f2?w=800&q=80&auto=format&fit=crop",
        "alt": "Fresh Strawberries",
        "isPrimary": true
      }
    ],
    "stockQty": 120,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.8,
    "ratingsCount": 64,
    "soldCount": 410,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-10-24T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "seedless-watermelon-bin",
    "name": "Seedless Watermelon",
    "shortDescription": "Case of 4 whole melons (~18 lb each)",
    "longDescription": "<p><strong>Seedless Watermelon</strong> — Case of 4 whole melons (~18 lb each). Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0002",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-fruits",
    "tags": [
      "melon",
      "fruit"
    ],
    "price": 19.99,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&q=80&auto=format&fit=crop",
        "alt": "Seedless Watermelon",
        "isPrimary": true
      }
    ],
    "stockQty": 60,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.6,
    "ratingsCount": 22,
    "soldCount": 150,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-10-25T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "bing-cherries-case",
    "name": "Dark Sweet Cherries",
    "shortDescription": "18 lb case, premium grade",
    "longDescription": "<p><strong>Dark Sweet Cherries</strong> — 18 lb case, premium grade. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0003",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-fruits",
    "tags": [
      "cherries",
      "fruit"
    ],
    "price": 62,
    "compareAtPrice": 74,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1559181567-c3190ca9959b?w=800&q=80&auto=format&fit=crop",
        "alt": "Dark Sweet Cherries",
        "isPrimary": true
      }
    ],
    "stockQty": 35,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.9,
    "ratingsCount": 18,
    "soldCount": 95,
    "badge": {
      "label": "Best Seller",
      "tone": "hot"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-10-26T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "gala-apples-case",
    "name": "Gala Apples",
    "shortDescription": "40 lb case, 88–100 count",
    "longDescription": "<p><strong>Gala Apples</strong> — 40 lb case, 88–100 count. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0004",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-fruits",
    "tags": [
      "apples",
      "fruit"
    ],
    "price": 38.75,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=800&q=80&auto=format&fit=crop",
        "alt": "Gala Apples",
        "isPrimary": true
      }
    ],
    "stockQty": 80,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.7,
    "ratingsCount": 51,
    "soldCount": 320,
    "badge": null,
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-10-27T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "bananas-case",
    "name": "Bananas",
    "shortDescription": "40 lb case, green-tip",
    "longDescription": "<p><strong>Bananas</strong> — 40 lb case, green-tip. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0005",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-fruits",
    "tags": [
      "bananas",
      "fruit"
    ],
    "price": 24.5,
    "compareAtPrice": 27,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=800&q=80&auto=format&fit=crop",
        "alt": "Bananas",
        "isPrimary": true
      }
    ],
    "stockQty": 150,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.6,
    "ratingsCount": 88,
    "soldCount": 900,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-10-28T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "clementines-case",
    "name": "Clementine Mandarins",
    "shortDescription": "25 lb box",
    "longDescription": "<p><strong>Clementine Mandarins</strong> — 25 lb box. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0006",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-fruits",
    "tags": [
      "citrus",
      "fruit"
    ],
    "price": 29.9,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1557800636-894a64c1696f?w=800&q=80&auto=format&fit=crop",
        "alt": "Clementine Mandarins",
        "isPrimary": true
      }
    ],
    "stockQty": 70,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.5,
    "ratingsCount": 14,
    "soldCount": 60,
    "badge": {
      "label": "New",
      "tone": "new"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-10-29T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "hass-avocados-case",
    "name": "Hass Avocados",
    "shortDescription": "Case of 48 (size 48s)",
    "longDescription": "<p><strong>Hass Avocados</strong> — Case of 48 (size 48s). Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Casa Del Sol suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "casa-del-sol",
    "sku": "GW-0007",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-vegetables",
    "tags": [
      "avocado"
    ],
    "price": 44,
    "compareAtPrice": 52,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?w=800&q=80&auto=format&fit=crop",
        "alt": "Hass Avocados",
        "isPrimary": true
      }
    ],
    "stockQty": 90,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.8,
    "ratingsCount": 73,
    "soldCount": 540,
    "badge": {
      "label": "Best Seller",
      "tone": "hot"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-10-30T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "russet-potatoes-sack",
    "name": "Russet Potatoes",
    "shortDescription": "50 lb sack, US No.1",
    "longDescription": "<p><strong>Russet Potatoes</strong> — 50 lb sack, US No.1. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0008",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-vegetables",
    "tags": [
      "potatoes",
      "vegetables"
    ],
    "price": 21.25,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=800&q=80&auto=format&fit=crop",
        "alt": "Russet Potatoes",
        "isPrimary": true
      }
    ],
    "stockQty": 110,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.6,
    "ratingsCount": 40,
    "soldCount": 600,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-10-31T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "bell-peppers-mixed",
    "name": "Mixed Bell Peppers",
    "shortDescription": "11 lb case, red / yellow / orange / green",
    "longDescription": "<p><strong>Mixed Bell Peppers</strong> — 11 lb case, red / yellow / orange / green. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0009",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-vegetables",
    "tags": [
      "peppers",
      "vegetables"
    ],
    "price": 27.4,
    "compareAtPrice": 31,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?w=800&q=80&auto=format&fit=crop",
        "alt": "Mixed Bell Peppers",
        "isPrimary": true
      }
    ],
    "stockQty": 65,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.4,
    "ratingsCount": 19,
    "soldCount": 140,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-01T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "roma-tomatoes-case",
    "name": "Roma Tomatoes",
    "shortDescription": "25 lb case",
    "longDescription": "<p><strong>Roma Tomatoes</strong> — 25 lb case. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0010",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-vegetables",
    "tags": [
      "tomatoes",
      "vegetables"
    ],
    "price": 26.99,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1546094096-0df4bcaaa337?w=800&q=80&auto=format&fit=crop",
        "alt": "Roma Tomatoes",
        "isPrimary": true
      }
    ],
    "stockQty": 95,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.5,
    "ratingsCount": 33,
    "soldCount": 380,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-02T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "red-onions-sack",
    "name": "Red Onions",
    "shortDescription": "25 lb sack, jumbo",
    "longDescription": "<p><strong>Red Onions</strong> — 25 lb sack, jumbo. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0011",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-vegetables",
    "tags": [
      "onions",
      "vegetables"
    ],
    "price": 18.5,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?w=800&q=80&auto=format&fit=crop",
        "alt": "Red Onions",
        "isPrimary": true
      }
    ],
    "stockQty": 100,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.5,
    "ratingsCount": 27,
    "soldCount": 350,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-03T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "carrots-bulk",
    "name": "Whole Carrots",
    "shortDescription": "25 lb bag, washed",
    "longDescription": "<p><strong>Whole Carrots</strong> — 25 lb bag, washed. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0012",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-vegetables",
    "tags": [
      "carrots",
      "vegetables"
    ],
    "price": 16.75,
    "compareAtPrice": 19,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=800&q=80&auto=format&fit=crop",
        "alt": "Whole Carrots",
        "isPrimary": true
      }
    ],
    "stockQty": 85,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.6,
    "ratingsCount": 21,
    "soldCount": 260,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-04T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "broccoli-crowns",
    "name": "Broccoli Crowns",
    "shortDescription": "20 lb case",
    "longDescription": "<p><strong>Broccoli Crowns</strong> — 20 lb case. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0013",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "fresh-vegetables",
    "tags": [
      "broccoli",
      "vegetables"
    ],
    "price": 34.2,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=800&q=80&auto=format&fit=crop",
        "alt": "Broccoli Crowns",
        "isPrimary": true
      }
    ],
    "stockQty": 50,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.4,
    "ratingsCount": 11,
    "soldCount": 90,
    "badge": {
      "label": "New",
      "tone": "new"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-05T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "green-leaf-lettuce",
    "name": "Green Leaf Lettuce",
    "shortDescription": "Case of 24 heads",
    "longDescription": "<p><strong>Green Leaf Lettuce</strong> — Case of 24 heads. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0014",
    "categorySlug": "fruits-vegetables",
    "subCategorySlug": "herbs-salad",
    "tags": [
      "lettuce",
      "salad"
    ],
    "price": 28.6,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?w=800&q=80&auto=format&fit=crop",
        "alt": "Green Leaf Lettuce",
        "isPrimary": true
      }
    ],
    "stockQty": 45,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.3,
    "ratingsCount": 9,
    "soldCount": 120,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-06T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "whole-milk-gallon-case",
    "name": "Whole Milk, Grade A",
    "shortDescription": "Case of 4 × 1 gallon",
    "longDescription": "<p><strong>Whole Milk, Grade A</strong> — Case of 4 × 1 gallon. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Prairie Dairy suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "prairie-dairy",
    "sku": "GW-0015",
    "categorySlug": "dairy-eggs",
    "subCategorySlug": "milk",
    "tags": [
      "milk",
      "dairy"
    ],
    "price": 15.96,
    "compareAtPrice": 17.5,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1550583724-b2692b85b150?w=800&q=80&auto=format&fit=crop",
        "alt": "Whole Milk, Grade A",
        "isPrimary": true
      }
    ],
    "stockQty": 140,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.8,
    "ratingsCount": 96,
    "soldCount": 1200,
    "badge": {
      "label": "Best Seller",
      "tone": "hot"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-07T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "large-eggs-15dz",
    "name": "Large White Eggs",
    "shortDescription": "15 dozen case (180 eggs)",
    "longDescription": "<p><strong>Large White Eggs</strong> — 15 dozen case (180 eggs). Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Prairie Dairy suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "prairie-dairy",
    "sku": "GW-0016",
    "categorySlug": "dairy-eggs",
    "subCategorySlug": "eggs",
    "tags": [
      "eggs"
    ],
    "price": 39.5,
    "compareAtPrice": 46,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=800&q=80&auto=format&fit=crop",
        "alt": "Large White Eggs",
        "isPrimary": true
      }
    ],
    "stockQty": 75,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.7,
    "ratingsCount": 58,
    "soldCount": 700,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-08T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "aged-cheddar-wheel",
    "name": "Aged Cheddar Wheel",
    "shortDescription": "2 × 10 lb wheels",
    "longDescription": "<p><strong>Aged Cheddar Wheel</strong> — 2 × 10 lb wheels. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Prairie Dairy suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "prairie-dairy",
    "sku": "GW-0017",
    "categorySlug": "dairy-eggs",
    "subCategorySlug": "cheese",
    "tags": [
      "cheese",
      "dairy"
    ],
    "price": 96,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=800&q=80&auto=format&fit=crop",
        "alt": "Aged Cheddar Wheel",
        "isPrimary": true
      }
    ],
    "stockQty": 25,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.9,
    "ratingsCount": 12,
    "soldCount": 48,
    "badge": {
      "label": "New",
      "tone": "new"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-09T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "unsalted-butter-case",
    "name": "Unsalted Butter",
    "shortDescription": "36 × 1 lb blocks",
    "longDescription": "<p><strong>Unsalted Butter</strong> — 36 × 1 lb blocks. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Prairie Dairy suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "prairie-dairy",
    "sku": "GW-0018",
    "categorySlug": "dairy-eggs",
    "subCategorySlug": "butter-cream",
    "tags": [
      "butter",
      "dairy"
    ],
    "price": 142,
    "compareAtPrice": 158,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=800&q=80&auto=format&fit=crop",
        "alt": "Unsalted Butter",
        "isPrimary": true
      }
    ],
    "stockQty": 30,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.7,
    "ratingsCount": 20,
    "soldCount": 130,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-10T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "boneless-chicken-breast",
    "name": "Boneless Chicken Breast",
    "shortDescription": "40 lb case, IQF",
    "longDescription": "<p><strong>Boneless Chicken Breast</strong> — 40 lb case, IQF. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Lone Star Pantry suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "lone-star-pantry",
    "sku": "GW-0019",
    "categorySlug": "meat-seafood",
    "subCategorySlug": "chicken",
    "tags": [
      "chicken",
      "meat"
    ],
    "price": 109,
    "compareAtPrice": 125,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=800&q=80&auto=format&fit=crop",
        "alt": "Boneless Chicken Breast",
        "isPrimary": true
      }
    ],
    "stockQty": 40,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.6,
    "ratingsCount": 37,
    "soldCount": 260,
    "badge": {
      "label": "Best Seller",
      "tone": "hot"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-11T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "gulf-shrimp-16-20",
    "name": "Gulf Shrimp 16/20",
    "shortDescription": "5 × 2 lb bags, peeled & deveined",
    "longDescription": "<p><strong>Gulf Shrimp 16/20</strong> — 5 × 2 lb bags, peeled & deveined. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Gulf Coast Catch suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "gulf-coast-catch",
    "sku": "GW-0020",
    "categorySlug": "meat-seafood",
    "subCategorySlug": "seafood",
    "tags": [
      "shrimp",
      "seafood"
    ],
    "price": 118,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=800&q=80&auto=format&fit=crop",
        "alt": "Gulf Shrimp 16/20",
        "isPrimary": true
      }
    ],
    "stockQty": 28,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.8,
    "ratingsCount": 15,
    "soldCount": 70,
    "badge": {
      "label": "New",
      "tone": "new"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-12T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "artisan-sourdough",
    "name": "Artisan Sourdough Loaves",
    "shortDescription": "Case of 12 × 24 oz",
    "longDescription": "<p><strong>Artisan Sourdough Loaves</strong> — Case of 12 × 24 oz. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Sunrise Bakery suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "sunrise-bakery",
    "sku": "GW-0021",
    "categorySlug": "bakery",
    "subCategorySlug": "bread",
    "tags": [
      "bread",
      "bakery"
    ],
    "price": 42,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800&q=80&auto=format&fit=crop",
        "alt": "Artisan Sourdough Loaves",
        "isPrimary": true
      }
    ],
    "stockQty": 40,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.7,
    "ratingsCount": 25,
    "soldCount": 190,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-13T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "assorted-dinner-rolls",
    "name": "Assorted Bakery Rolls",
    "shortDescription": "Case of 96 rolls",
    "longDescription": "<p><strong>Assorted Bakery Rolls</strong> — Case of 96 rolls. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Sunrise Bakery suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "sunrise-bakery",
    "sku": "GW-0022",
    "categorySlug": "bakery",
    "subCategorySlug": "buns-rolls",
    "tags": [
      "rolls",
      "bakery"
    ],
    "price": 36.5,
    "compareAtPrice": 41,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1608198093002-ad4e005484ec?w=800&q=80&auto=format&fit=crop",
        "alt": "Assorted Bakery Rolls",
        "isPrimary": true
      }
    ],
    "stockQty": 55,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.5,
    "ratingsCount": 17,
    "soldCount": 150,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-14T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "long-grain-rice-50lb",
    "name": "Long Grain White Rice",
    "shortDescription": "50 lb bag",
    "longDescription": "<p><strong>Long Grain White Rice</strong> — 50 lb bag. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Golden Harvest suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "golden-harvest",
    "sku": "GW-0023",
    "categorySlug": "pantry-staples",
    "subCategorySlug": "rice-grains",
    "tags": [
      "rice"
    ],
    "price": 32.99,
    "compareAtPrice": 36,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800&q=80&auto=format&fit=crop",
        "alt": "Long Grain White Rice",
        "isPrimary": true
      }
    ],
    "stockQty": 120,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.8,
    "ratingsCount": 110,
    "soldCount": 1500,
    "badge": {
      "label": "Best Seller",
      "tone": "hot"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-15T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "hard-red-wheat-berries",
    "name": "Hard Red Wheat Berries",
    "shortDescription": "25 lb bag",
    "longDescription": "<p><strong>Hard Red Wheat Berries</strong> — 25 lb bag. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Golden Harvest suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "golden-harvest",
    "sku": "GW-0024",
    "categorySlug": "pantry-staples",
    "subCategorySlug": "rice-grains",
    "tags": [
      "wheat",
      "grains"
    ],
    "price": 21,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=800&q=80&auto=format&fit=crop",
        "alt": "Hard Red Wheat Berries",
        "isPrimary": true
      }
    ],
    "stockQty": 60,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.4,
    "ratingsCount": 8,
    "soldCount": 70,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-16T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "spaghetti-case",
    "name": "Durum Spaghetti",
    "shortDescription": "Case of 20 × 1 lb",
    "longDescription": "<p><strong>Durum Spaghetti</strong> — Case of 20 × 1 lb. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Golden Harvest suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "golden-harvest",
    "sku": "GW-0025",
    "categorySlug": "pantry-staples",
    "subCategorySlug": "pasta",
    "tags": [
      "pasta"
    ],
    "price": 18.4,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1551462147-ff29053bfc14?w=800&q=80&auto=format&fit=crop",
        "alt": "Durum Spaghetti",
        "isPrimary": true
      }
    ],
    "stockQty": 90,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.6,
    "ratingsCount": 30,
    "soldCount": 400,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-17T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "extra-virgin-olive-oil",
    "name": "Extra Virgin Olive Oil",
    "shortDescription": "Case of 6 × 3 L tins",
    "longDescription": "<p><strong>Extra Virgin Olive Oil</strong> — Case of 6 × 3 L tins. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Casa Del Sol suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "casa-del-sol",
    "sku": "GW-0026",
    "categorySlug": "pantry-staples",
    "subCategorySlug": "oils-vinegar",
    "tags": [
      "olive oil"
    ],
    "price": 94,
    "compareAtPrice": 108,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=800&q=80&auto=format&fit=crop",
        "alt": "Extra Virgin Olive Oil",
        "isPrimary": true
      }
    ],
    "stockQty": 45,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.8,
    "ratingsCount": 29,
    "soldCount": 210,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-18T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "garbanzo-beans-dry",
    "name": "Dry Garbanzo Beans",
    "shortDescription": "25 lb bag",
    "longDescription": "<p><strong>Dry Garbanzo Beans</strong> — 25 lb bag. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Casa Del Sol suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "casa-del-sol",
    "sku": "GW-0027",
    "categorySlug": "pantry-staples",
    "subCategorySlug": "canned-beans",
    "tags": [
      "chickpeas",
      "beans"
    ],
    "price": 29.5,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1515543904379-3d757afe72e4?w=800&q=80&auto=format&fit=crop",
        "alt": "Dry Garbanzo Beans",
        "isPrimary": true
      }
    ],
    "stockQty": 50,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.5,
    "ratingsCount": 10,
    "soldCount": 85,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-19T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "wildflower-honey",
    "name": "Texas Wildflower Honey",
    "shortDescription": "Case of 12 × 16 oz jars",
    "longDescription": "<p><strong>Texas Wildflower Honey</strong> — Case of 12 × 16 oz jars. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Lone Star Pantry suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "lone-star-pantry",
    "sku": "GW-0028",
    "categorySlug": "breakfast",
    "subCategorySlug": "honey-spreads",
    "tags": [
      "honey"
    ],
    "price": 71.88,
    "compareAtPrice": 84,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1587049352851-8d4e89133924?w=800&q=80&auto=format&fit=crop",
        "alt": "Texas Wildflower Honey",
        "isPrimary": true
      }
    ],
    "stockQty": 35,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.9,
    "ratingsCount": 41,
    "soldCount": 230,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-20T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "honey-oat-cereal",
    "name": "Honey Oat Cereal",
    "shortDescription": "Case of 10 × 18 oz boxes",
    "longDescription": "<p><strong>Honey Oat Cereal</strong> — Case of 10 × 18 oz boxes. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Lone Star Pantry suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "lone-star-pantry",
    "sku": "GW-0029",
    "categorySlug": "breakfast",
    "subCategorySlug": "cereal",
    "tags": [
      "cereal"
    ],
    "price": 33,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1521483451569-e33803c0330c?w=800&q=80&auto=format&fit=crop",
        "alt": "Honey Oat Cereal",
        "isPrimary": true
      }
    ],
    "stockQty": 70,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.4,
    "ratingsCount": 16,
    "soldCount": 180,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-21T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "spring-water-case",
    "name": "Natural Spring Water",
    "shortDescription": "Case of 24 × 16.9 oz",
    "longDescription": "<p><strong>Natural Spring Water</strong> — Case of 24 × 16.9 oz. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Clearspring suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "clearspring",
    "sku": "GW-0030",
    "categorySlug": "beverages",
    "subCategorySlug": "water",
    "tags": [
      "water"
    ],
    "price": 5.49,
    "compareAtPrice": 6.5,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=800&q=80&auto=format&fit=crop",
        "alt": "Natural Spring Water",
        "isPrimary": true
      }
    ],
    "stockQty": 400,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.7,
    "ratingsCount": 150,
    "soldCount": 3200,
    "badge": {
      "label": "Best Seller",
      "tone": "hot"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-22T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "fresh-orange-juice",
    "name": "Not-From-Concentrate Orange Juice",
    "shortDescription": "Case of 6 × 52 oz",
    "longDescription": "<p><strong>Not-From-Concentrate Orange Juice</strong> — Case of 6 × 52 oz. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Farmhouse Fresh suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "farmhouse-fresh",
    "sku": "GW-0031",
    "categorySlug": "beverages",
    "subCategorySlug": "juice",
    "tags": [
      "juice"
    ],
    "price": 27.5,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=800&q=80&auto=format&fit=crop",
        "alt": "Not-From-Concentrate Orange Juice",
        "isPrimary": true
      }
    ],
    "stockQty": 60,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.6,
    "ratingsCount": 22,
    "soldCount": 240,
    "badge": {
      "label": "New",
      "tone": "new"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-23T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "sweet-iced-tea",
    "name": "Southern Sweet Tea",
    "shortDescription": "Case of 12 × 1 gal",
    "longDescription": "<p><strong>Southern Sweet Tea</strong> — Case of 12 × 1 gal. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Hill Country Roasters suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "hill-country-roasters",
    "sku": "GW-0032",
    "categorySlug": "beverages",
    "subCategorySlug": "tea",
    "tags": [
      "tea"
    ],
    "price": 31.2,
    "compareAtPrice": 35,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=800&q=80&auto=format&fit=crop",
        "alt": "Southern Sweet Tea",
        "isPrimary": true
      }
    ],
    "stockQty": 55,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.5,
    "ratingsCount": 19,
    "soldCount": 160,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-24T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "whole-bean-coffee-5lb",
    "name": "Whole Bean Coffee, Medium Roast",
    "shortDescription": "5 lb bag",
    "longDescription": "<p><strong>Whole Bean Coffee, Medium Roast</strong> — 5 lb bag. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Hill Country Roasters suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "hill-country-roasters",
    "sku": "GW-0033",
    "categorySlug": "beverages",
    "subCategorySlug": "coffee",
    "tags": [
      "coffee"
    ],
    "price": 42.5,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800&q=80&auto=format&fit=crop",
        "alt": "Whole Bean Coffee, Medium Roast",
        "isPrimary": true
      }
    ],
    "stockQty": 80,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.9,
    "ratingsCount": 77,
    "soldCount": 520,
    "badge": {
      "label": "Best Seller",
      "tone": "hot"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-25T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "kettle-chips-case",
    "name": "Sea Salt Kettle Chips",
    "shortDescription": "Case of 64 × 1.5 oz bags",
    "longDescription": "<p><strong>Sea Salt Kettle Chips</strong> — Case of 64 × 1.5 oz bags. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Lone Star Pantry suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "lone-star-pantry",
    "sku": "GW-0034",
    "categorySlug": "snacks-candy",
    "subCategorySlug": "chips",
    "tags": [
      "chips",
      "snacks"
    ],
    "price": 38.9,
    "compareAtPrice": 44,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1599490659213-e2b9527bd087?w=800&q=80&auto=format&fit=crop",
        "alt": "Sea Salt Kettle Chips",
        "isPrimary": true
      }
    ],
    "stockQty": 100,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.6,
    "ratingsCount": 45,
    "soldCount": 610,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-26T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "assorted-chocolates",
    "name": "Assorted Chocolate Truffles",
    "shortDescription": "Box of 6 × 2 lb trays",
    "longDescription": "<p><strong>Assorted Chocolate Truffles</strong> — Box of 6 × 2 lb trays. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Sunrise Bakery suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "sunrise-bakery",
    "sku": "GW-0035",
    "categorySlug": "snacks-candy",
    "subCategorySlug": "candy-chocolate",
    "tags": [
      "chocolate",
      "candy"
    ],
    "price": 79,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1599599810769-bcde5a160d32?w=800&q=80&auto=format&fit=crop",
        "alt": "Assorted Chocolate Truffles",
        "isPrimary": true
      }
    ],
    "stockQty": 30,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.8,
    "ratingsCount": 13,
    "soldCount": 75,
    "badge": {
      "label": "New",
      "tone": "new"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-27T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "multi-surface-cleaner",
    "name": "Multi-Surface Cleaner",
    "shortDescription": "Case of 12 × 32 oz spray",
    "longDescription": "<p><strong>Multi-Surface Cleaner</strong> — Case of 12 × 32 oz spray. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Brightclean suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "brightclean",
    "sku": "GW-0036",
    "categorySlug": "household",
    "subCategorySlug": "cleaning",
    "tags": [
      "cleaning"
    ],
    "price": 36,
    "compareAtPrice": 42,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1563453392212-326f5e854473?w=800&q=80&auto=format&fit=crop",
        "alt": "Multi-Surface Cleaner",
        "isPrimary": true
      }
    ],
    "stockQty": 90,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.5,
    "ratingsCount": 28,
    "soldCount": 300,
    "badge": {
      "label": "Deal",
      "tone": "sale"
    },
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-28T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "bath-tissue-96",
    "name": "2-Ply Bath Tissue",
    "shortDescription": "Case of 96 rolls",
    "longDescription": "<p><strong>2-Ply Bath Tissue</strong> — Case of 96 rolls. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Brightclean suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "brightclean",
    "sku": "GW-0037",
    "categorySlug": "household",
    "subCategorySlug": "paper-goods",
    "tags": [
      "paper",
      "tissue"
    ],
    "price": 54.99,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1584556812952-905ffd0c611a?w=800&q=80&auto=format&fit=crop",
        "alt": "2-Ply Bath Tissue",
        "isPrimary": true
      }
    ],
    "stockQty": 120,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.6,
    "ratingsCount": 62,
    "soldCount": 800,
    "badge": null,
    "isPublished": true,
    "isFeatured": true,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-29T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  {
    "id": "handmade-bar-soap",
    "name": "Handmade Bar Soap",
    "shortDescription": "Case of 48 bars, assorted",
    "longDescription": "<p><strong>Handmade Bar Soap</strong> — Case of 48 bars, assorted. Wholesale pack for restaurants, convenience stores, cafés and grocers across Texas.</p><ul><li>Sourced from trusted Brightclean suppliers</li><li>Packed and delivered cold-chain where required</li><li>Volume pricing for registered business accounts</li></ul>",
    "brand": "brightclean",
    "sku": "GW-0038",
    "categorySlug": "personal-care",
    "subCategorySlug": "bath-body",
    "tags": [
      "soap"
    ],
    "price": 57.6,
    "compareAtPrice": null,
    "discountPercent": null,
    "images": [
      {
        "url": "https://images.unsplash.com/photo-1584305574647-0cc949a2bb9f?w=800&q=80&auto=format&fit=crop",
        "alt": "Handmade Bar Soap",
        "isPrimary": true
      }
    ],
    "stockQty": 40,
    "trackInventory": true,
    "attributes": [],
    "variants": [],
    "rating": 4.4,
    "ratingsCount": 9,
    "soldCount": 60,
    "badge": null,
    "isPublished": true,
    "isFeatured": false,
    "shipping": {
      "weightKg": 10,
      "freeShipping": false
    },
    "createdAt": "2026-11-30T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  }
];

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
