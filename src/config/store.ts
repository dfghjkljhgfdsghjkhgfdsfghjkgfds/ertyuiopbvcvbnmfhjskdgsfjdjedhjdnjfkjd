/**
 * STORE CONFIGURATION
 * ─────────────────────────────────────────────────────────────────────────────
 * This is the single file you change to rebrand the entire store.
 * All components read from this config — nothing is hard-coded elsewhere.
 *
 * To reuse this template for a different business:
 *  1. Update every field below with the new store's details.
 *  2. Replace src/assets/logo.png with the new logo.
 *  3. Update src/config/categories.ts  (category tree).
 *  4. Update src/config/banners.ts     (hero / promo banners).
 *  5. Replace products in src/lib/products.ts (or wire a real API).
 */

export type StoreConfig = {
  /** Short brand name shown in the nav and tab title */
  name: string;
  /** Longer tagline used in SEO meta descriptions */
  tagline: string;
  /** URL / import path to the logo image (used in nav components) */
  logoPath: string;
  /** ISO 4217 currency code e.g. "NPR", "USD", "EUR" */
  currencyCode: string;
  /** Symbol displayed next to prices e.g. "Rs.", "$", "€" */
  currencySymbol: string;
  /** Whether the symbol comes before ("prefix") or after ("suffix") the amount */
  currencyPosition: "prefix" | "suffix";
  /** Base URL of the site — used for og: meta tags */
  siteUrl: string;
  /** BCP 47 locale string for Intl number/date formatting e.g. "en-NP" */
  locale: string;
  /** IANA time zone used for delivery dates and cut-off times */
  timezone: string;
  /** Contact information (use null for fields not yet configured) */
  contact: {
    email: string | null;
    phone: string | null;
    address: string | null;
  };
  /** Social media profile URLs (use null for accounts not yet configured) */
  social: {
    facebook: string | null;
    instagram: string | null;
    twitter: string | null;
    youtube: string | null;
    whatsapp: string | null;
  };
  /**
   * Shipping settings. Charges and delivery times per destination live in the
   * delivery_zones table (Admin → Delivery Zones); these are the global rules.
   */
  shipping: {
    /** Orders at/above this amount ship free (a zone may override). null = off */
    freeShippingThreshold: number | null;
    /** Days to pack & dispatch an order (a product may override) */
    processingDays: number;
    /** Orders placed at/after this hour (0–23, store time) start processing next day. null = off */
    cutoffHour: number | null;
    /** Weekdays with no dispatch/delivery (0 = Sunday … 6 = Saturday) */
    nonWorkingDays: number[];
    /** Holiday dates (YYYY-MM-DD) skipped in delivery estimates */
    holidays: string[];
    /** "range" = "Likely delivered in 2–3 days" · "date" = "Likely delivered by 11 Oct" */
    estimateDisplay: "range" | "date";
    /**
     * Multi-product carts: "highest" = one charge (the highest line) ·
     * "sum" = each product line charged · "per_item" = charged per unit
     */
<<<<<<< HEAD
    cartRule: "highest" | "sum" | "per_item";
    /** Whether Cash on Delivery is offered (shown on product pages) */
    codAvailable: boolean;
  };
  /** Customer review rules */
  reviews: {
    requireLogin: boolean;
    /** Only customers who bought the product may review */
    requirePurchase: boolean;
    /** Publish immediately instead of waiting for moderation */
    autoApprove: boolean;
    allowPhotos: boolean;
    maxPhotos: number;
=======
    defaultShippingCost: number | null;
    /** Fastest / slowest delivery estimate in days — drives "Delivery by <date>" */
    deliveryMinDays: number;
    deliveryMaxDays: number;
    /** Return window shown on product pages. 0 = no returns. */
    returnDays: number;
    /** Whether Cash on Delivery is offered (shown on product pages) */
    codAvailable: boolean;
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  };
  /** Tax / VAT settings */
  tax: {
    /** true = prices shown to customers already include tax */
    pricesIncludeTax: boolean;
    /**
     * Default tax rate as a decimal fraction e.g. 0.13 for 13%.
     * Set to null if not yet configured.
     */
    defaultRate: number | null;
    /** Label shown on invoices / cart e.g. "VAT" */
    label: string;
    /** Business tax registration number (PAN / VAT no.) shown on invoices */
    registrationNumber: string | null;
  };
  /** Site-wide SEO defaults (per-product/category values override these) */
  seo: {
    metaTitle: string | null;
    metaDescription: string | null;
    keywords: string | null;
    ogImageUrl: string | null;
    /** false = ask search engines not to index the site */
    allowIndexing: boolean;
    googleVerification: string | null;
  };
  /** Checkout payment methods. Only offline methods can be switched on without a gateway. */
  payments: {
    cod: { enabled: boolean; label: string; description: string };
    bankTransfer: { enabled: boolean; label: string; description: string; instructions: string };
  };
  /** Product display preferences */
  display: {
    /** Number of products per page in grid listings */
    productsPerPage: number;
    /** Number of "You may also like" / related products shown on a product page */
    relatedProductsCount: number;
    /** Show stock quantity when stock is low (below this number). null = never show. */
    lowStockThreshold: number | null;
  };
};

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * LIGHTMART — Nepal
 * Lighting & Electrical Products
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const storeConfig: StoreConfig = {
  name: "Light Mart",
  tagline: "Everyday deals on lighting & electrical products",
  /**
   * logoPath is resolved at runtime.
   * During development the logo is imported directly in components via:
   *   import logo from "@/assets/logo.png"
   * This field is used for any runtime/SSR contexts that need the URL.
   */
  logoPath: "/favicon.png",
  currencyCode: "NPR",
  currencySymbol: "Rs.",
  currencyPosition: "prefix",
  siteUrl: "https://lightmart.com.np", // TODO: replace with actual production URL
  locale: "en-NP",
  timezone: "Asia/Kathmandu",
  contact: {
    email: null, // TODO: add support email
    phone: null, // TODO: add phone number
    address: null, // TODO: add physical address
  },
  social: {
    facebook: null, // TODO: add Facebook page URL
    instagram: null, // TODO: add Instagram profile URL
    twitter: null, // TODO: add Twitter/X profile URL
    youtube: null, // TODO: add YouTube channel URL
    whatsapp: null, // TODO: add WhatsApp contact URL
  },
  shipping: {
<<<<<<< HEAD
    freeShippingThreshold: null,
    processingDays: 1,
    cutoffHour: null,
    nonWorkingDays: [6], // Saturday
    holidays: [],
    estimateDisplay: "range",
    cartRule: "highest",
    codAvailable: true,
  },
  reviews: {
    requireLogin: true,
    requirePurchase: false,
    autoApprove: false,
    allowPhotos: true,
    maxPhotos: 5,
=======
    freeShippingThreshold: null, // TODO: set free shipping minimum order amount
    defaultShippingCost: null, // TODO: set default shipping fee
    deliveryMinDays: 2,
    deliveryMaxDays: 5,
    returnDays: 7,
    codAvailable: true,
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  },
  tax: {
    pricesIncludeTax: true,
    defaultRate: null, // TODO: set tax rate e.g. 0.13 for 13% VAT
    label: "VAT",
    registrationNumber: null,
  },
  seo: {
    metaTitle: null,
    metaDescription: null,
    keywords: null,
    ogImageUrl: null,
    allowIndexing: true,
    googleVerification: null,
  },
  payments: {
    cod: {
      enabled: true,
      label: "Cash on Delivery",
      description: "Pay in cash when your order arrives at your door.",
    },
    bankTransfer: {
      enabled: false,
      label: "Bank Transfer",
      description: "Transfer the order amount to our bank account.",
      instructions: "",
    },
  },
  display: {
    productsPerPage: 20,
    relatedProductsCount: 4,
    lowStockThreshold: 5,
  },
};

/**
 * Format a numeric price according to the store's currency configuration.
 *
 * @example
 *   formatPrice(1299)          // => "Rs. 1,299"
 *   formatPrice(1299, config)  // => uses provided config instead of default
 */
export function formatPrice(
  amount: number,
  config: Pick<StoreConfig, "currencySymbol" | "currencyPosition" | "locale"> = storeConfig,
): string {
  const formatted = new Intl.NumberFormat(config.locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);

  return config.currencyPosition === "prefix"
    ? `${config.currencySymbol} ${formatted}`
    : `${formatted} ${config.currencySymbol}`;
}
