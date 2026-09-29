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

import beachCap from "@/assets/beach-cap.jpg";
import woodenSofa from "@/assets/wooden-sofa.jpg";
import roofLamp from "@/assets/roof-lamp.jpg";
import sneakerShoes from "@/assets/sneaker-shoes.jpg";
import ceramicPot from "@/assets/ceramic-pot.jpg";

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
};

/** Badge shown on product cards */
export type ProductBadge = {
  label: string;
  tone: "sale" | "new" | "off" | "hot";
};

/** Shipping override at the product level (overrides store defaults) */
export type ProductShipping = {
  /** Weight in kg */
  weightKg: number | null;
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

  // ── Shipping ──────────────────────────────────────────────────────────────
  shipping: ProductShipping;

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
    return Math.round(
      ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100,
    );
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
    id: "led-bulb-9w",
    name: "LED Bulb 9W E27",
    shortDescription: "Energy-saving 9W LED bulb with E27 base, 6500K cool white.",
    longDescription:
      "High-efficiency LED technology delivers 850 lumens while consuming only 9 watts. " +
      "Instant full brightness with no warm-up time. Rated for 25,000 hours of use. " +
      "Compatible with standard E27 sockets. Ideal for living rooms, offices, and retail spaces.",
    brand: "lumina",
    sku: "LM-BULB-9W-E27",
    categorySlug: "bulbs",
    subCategorySlug: "e27-bulbs",
    tags: ["led", "bulb", "e27", "energy-saving", "cool-white"],
    price: 350,
    compareAtPrice: 500,
    discountPercent: null,
    images: [{ url: roofLamp, alt: "LED Bulb 9W E27", isPrimary: true }],
    stockQty: 200,
    trackInventory: true,
    attributes: [
      {
        name: "Wattage",
        slug: "wattage",
        options: [
          { value: "9w", label: "9W" },
          { value: "12w", label: "12W" },
          { value: "15w", label: "15W" },
        ],
      },
      {
        name: "Colour Temperature",
        slug: "colour-temperature",
        options: [
          { value: "3000k", label: "3000K Warm White" },
          { value: "6500k", label: "6500K Cool White" },
        ],
      },
    ],
    variants: [],
    rating: 4,
    ratingsCount: 38,
    soldCount: 245,
    badge: { label: "Sale", tone: "sale" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 0.1, freeShipping: false },
    createdAt: "2024-01-10T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
  },
  {
    id: "ceiling-fan-48in",
    name: "Ceiling Fan 48-inch",
    shortDescription: "3-blade 48-inch ceiling fan with pull-cord speed control.",
    longDescription:
      "Aerodynamically designed 3-blade ceiling fan for rooms up to 180 sq ft. " +
      "Three speed settings via pull cord. Low-noise motor with sealed bearings. " +
      "Includes mounting hardware. Compatible with standard ceiling fan regulators.",
    brand: "breezeco",
    sku: "LM-FAN-48-WHT",
    categorySlug: "fans",
    subCategorySlug: "ceiling-fans",
    tags: ["ceiling-fan", "fan", "3-blade", "48-inch"],
    price: 3200,
    compareAtPrice: 3800,
    discountPercent: null,
    images: [{ url: woodenSofa, alt: "Ceiling Fan 48-inch", isPrimary: true }],
    stockQty: 40,
    trackInventory: true,
    attributes: [
      {
        name: "Size",
        slug: "size",
        options: [
          { value: "48in", label: '48"' },
          { value: "56in", label: '56"' },
        ],
      },
      {
        name: "Colour",
        slug: "colour",
        options: [
          { value: "white", label: "White", swatch: "#FFFFFF" },
          { value: "brown", label: "Brown", swatch: "#795548" },
        ],
      },
    ],
    variants: [],
    rating: 5,
    ratingsCount: 12,
    soldCount: 61,
    badge: { label: "New", tone: "new" },
    isPublished: true,
    isFeatured: false,
    shipping: { weightKg: 3.5, freeShipping: false },
    createdAt: "2024-03-15T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
  },
  {
    id: "extension-board-4s",
    name: "Extension Board 4-Socket",
    shortDescription: "4-socket extension board with 3m cord and surge protection.",
    longDescription:
      "Heavy-duty 4-socket extension board with 3-metre flexible cord. " +
      "Built-in surge protector with indicator light. Child-safe shutter sockets. " +
      "Suitable for home, office, and workshop use. ISI marked.",
    brand: "voltarc",
    sku: "LM-EXT-4S-3M",
    categorySlug: "electrical-accessories",
    subCategorySlug: "extension-boards",
    tags: ["extension-board", "surge-protector", "socket"],
    price: 650,
    compareAtPrice: 750,
    discountPercent: null,
    images: [{ url: ceramicPot, alt: "Extension Board 4-Socket", isPrimary: true }],
    stockQty: 85,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 5,
    ratingsCount: 21,
    soldCount: 180,
    badge: { label: "Sale", tone: "sale" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 0.5, freeShipping: false },
    createdAt: "2024-02-20T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
  },
  {
    id: "solar-panel-100w",
    name: "Solar Panel 100W Monocrystalline",
    shortDescription: "100W mono solar panel, 18V, suitable for home solar systems.",
    longDescription:
      "High-efficiency monocrystalline solar cell technology with 21% conversion rate. " +
      "Pre-drilled mounting holes and junction box with MC4 connectors included. " +
      "Weatherproof aluminium frame rated for high wind and snow loads. " +
      "Compatible with 12V and 24V battery charging systems.",
    brand: "solaris",
    sku: "LM-SOL-100W-MONO",
    categorySlug: "outdoor-lights",
    subCategorySlug: null,
    tags: ["solar", "panel", "monocrystalline", "100w", "12v"],
    price: 12500,
    compareAtPrice: 14000,
    discountPercent: null,
    images: [{ url: beachCap, alt: "Solar Panel 100W", isPrimary: true }],
    stockQty: 15,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 5,
    ratingsCount: 8,
    soldCount: 34,
    badge: { label: "Sale", tone: "sale" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 8.0, freeShipping: false },
    createdAt: "2024-04-01T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
  },
  {
    id: "electrical-wire-1sqmm",
    name: "Electrical Wire 1.5 sq mm (90m)",
    shortDescription: "FR-LSH 1.5 sq mm single-core copper wire, 90m roll.",
    longDescription:
      "Flame-retardant low-smoke halogen-free (FR-LSH) single-core copper conductor. " +
      "1.5 sq mm cross-section suitable for light-duty household wiring. " +
      "PVC insulation rated at 1100V. Comes in a 90-metre coil. " +
      "Colours available: Red, Black, Green, Yellow.",
    brand: "sparkline",
    sku: "LM-WIRE-1.5-90M",
    categorySlug: "electrical-accessories",
    subCategorySlug: null,
    tags: ["wire", "copper", "1.5sqmm", "fr-lsh", "90m"],
    price: 2800,
    compareAtPrice: 3200,
    discountPercent: null,
    images: [{ url: sneakerShoes, alt: "Electrical Wire Roll", isPrimary: true }],
    stockQty: 60,
    trackInventory: true,
    attributes: [
      {
        name: "Colour",
        slug: "colour",
        options: [
          { value: "red",    label: "Red",    swatch: "#D32F2F" },
          { value: "black",  label: "Black",  swatch: "#212121" },
          { value: "green",  label: "Green",  swatch: "#388E3C" },
          { value: "yellow", label: "Yellow", swatch: "#F9A825" },
        ],
      },
    ],
    variants: [],
    rating: 4,
    ratingsCount: 5,
    soldCount: 82,
    badge: null,
    isPublished: true,
    isFeatured: false,
    shipping: { weightKg: 2.0, freeShipping: false },
    createdAt: "2024-01-25T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
  },
  {
    id: "pendant-light-glass",
    name: "Glass Pendant Light",
    shortDescription: "Contemporary clear glass pendant light for kitchen islands and dining rooms.",
    longDescription:
      "Hand-blown clear borosilicate glass shade on a matte black adjustable cord. " +
      "Compatible with E27 bulbs up to 60W. Cord length adjustable 60–150 cm. " +
      "Perfect for kitchen islands, dining tables, and reading nooks.",
    brand: "auralight",
    sku: "LM-PEND-GLASS-BLK",
    categorySlug: "pendant-lights",
    subCategorySlug: "single-pendant",
    tags: ["pendant", "glass", "contemporary", "kitchen", "dining"],
    price: 2200,
    compareAtPrice: 2800,
    discountPercent: null,
    images: [{ url: roofLamp, alt: "Glass Pendant Light", isPrimary: true }],
    stockQty: 28,
    trackInventory: true,
    attributes: [
      {
        name: "Finish",
        slug: "finish",
        options: [
          { value: "matte-black", label: "Matte Black", swatch: "#222222" },
          { value: "brass",       label: "Brass",       swatch: "#B8860B" },
        ],
      },
    ],
    variants: [],
    rating: 5,
    ratingsCount: 16,
    soldCount: 74,
    badge: { label: "Hot", tone: "hot" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 1.2, freeShipping: false },
    createdAt: "2024-05-01T00:00:00Z",
    updatedAt: "2024-06-15T00:00:00Z",
  },
  {
    id: "led-strip-5m",
    name: "LED Strip Light 5m RGB",
    shortDescription: "5m RGB LED strip with remote control, cuttable every 3 LEDs.",
    longDescription:
      "Flexible RGB LED strip light with 300 LEDs across 5 metres. " +
      "Remote-controlled 16 colours + dynamic modes. Self-adhesive backing. " +
      "Cuttable at every 3-LED mark. IP20 rated for indoor use. " +
      "Includes 12V adapter and remote.",
    brand: "lumina",
    sku: "LM-STRIP-RGB-5M",
    categorySlug: "led-lights",
    subCategorySlug: "led-strips",
    tags: ["led", "strip", "rgb", "5m", "smart"],
    price: 850,
    compareAtPrice: 1200,
    discountPercent: null,
    images: [{ url: ceramicPot, alt: "RGB LED Strip Light 5m", isPrimary: true }],
    stockQty: 120,
    trackInventory: true,
    attributes: [],
    variants: [],
    rating: 4,
    ratingsCount: 44,
    soldCount: 310,
    badge: { label: "Sale", tone: "sale" },
    isPublished: true,
    isFeatured: true,
    shipping: { weightKg: 0.3, freeShipping: false },
    createdAt: "2024-02-10T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
  },
  {
    id: "smart-bulb-wifi",
    name: "Smart WiFi Bulb E27 10W",
    shortDescription: "App-controlled WiFi smart bulb, 16M colours, works with Alexa & Google.",
    longDescription:
      "Tunable white and full RGB colour control via smartphone app. " +
      "Compatible with Amazon Alexa and Google Home. Schedule and scene support. " +
      "No hub required — connects directly to your home WiFi. " +
      "10W consumption replaces a 75W incandescent.",
    brand: "auralight",
    sku: "LM-SMART-E27-10W",
    categorySlug: "smart-lights",
    subCategorySlug: "smart-bulbs",
    tags: ["smart", "wifi", "bulb", "e27", "alexa", "google"],
    price: 1200,
    compareAtPrice: 1600,
    discountPercent: null,
    images: [{ url: woodenSofa, alt: "Smart WiFi Bulb", isPrimary: true }],
    stockQty: 75,
    trackInventory: true,
    attributes: [
      {
        name: "Wattage",
        slug: "wattage",
        options: [
          { value: "10w", label: "10W" },
          { value: "15w", label: "15W" },
        ],
      },
    ],
    variants: [],
    rating: 4,
    ratingsCount: 29,
    soldCount: 158,
    badge: { label: "New", tone: "new" },
    isPublished: true,
    isFeatured: false,
    shipping: { weightKg: 0.15, freeShipping: false },
    createdAt: "2024-05-20T00:00:00Z",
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
  return products.filter(
    (p) => p.isPublished && p.categorySlug === categorySlug,
  );
}

/** Get featured products up to a limit. */
export function getFeaturedProducts(limit?: number): Product[] {
  const featured = products.filter((p) => p.isPublished && p.isFeatured);
  return limit ? featured.slice(0, limit) : featured;
}

/** Get best-selling products (sorted by soldCount desc) up to a limit. */
export function getBestSellingProducts(limit?: number): Product[] {
  const sorted = products
    .filter((p) => p.isPublished)
    .sort((a, b) => b.soldCount - a.soldCount);
  return limit ? sorted.slice(0, limit) : sorted;
}

/** Get newest products (sorted by createdAt desc) up to a limit. */
export function getNewestProducts(limit?: number): Product[] {
  const sorted = products
    .filter((p) => p.isPublished)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  return limit ? sorted.slice(0, limit) : sorted;
}

/** Get products that are on sale (have a compareAtPrice > price). */
export function getOnSaleProducts(limit?: number): Product[] {
  const onSale = products.filter(
    (p) =>
      p.isPublished &&
      p.compareAtPrice !== null &&
      p.compareAtPrice > p.price,
  );
  return limit ? onSale.slice(0, limit) : onSale;
}

/** Get related products: same category, excluding the current product. */
export function getRelatedProducts(product: Product, limit = 4): Product[] {
  return products
    .filter(
      (p) =>
        p.isPublished &&
        p.id !== product.id &&
        p.categorySlug === product.categorySlug,
    )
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
