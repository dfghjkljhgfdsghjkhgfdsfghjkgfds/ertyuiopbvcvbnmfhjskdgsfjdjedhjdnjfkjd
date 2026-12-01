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

import {
  DEFAULT_CONTACT_INTRO,
  DEFAULT_PAGES,
  DEFAULT_SUPPORT_LINKS,
  type ContentPage,
  type ContentPageKey,
  type FooterLink,
} from "@/config/pages";

/** Icons an admin can pick for a trust-bar badge (rendered by FestiveTrustBar) */
export const TRUST_BAR_ICONS = [
  { value: "truck", label: "Delivery truck" },
  { value: "shield", label: "Shield / warranty" },
  { value: "returns", label: "Returns arrow" },
  { value: "support", label: "Headset / support" },
  { value: "percent", label: "Percent / offer" },
  { value: "card", label: "Card / payment" },
  { value: "gift", label: "Gift" },
  { value: "clock", label: "Clock" },
  { value: "star", label: "Star" },
  { value: "zap", label: "Lightning" },
  { value: "battery", label: "Battery" },
  { value: "lightbulb", label: "Light bulb" },
  { value: "phone", label: "Phone" },
  { value: "wallet", label: "Wallet / cash" },
] as const;

export type TrustBarIcon = (typeof TRUST_BAR_ICONS)[number]["value"];

export type TrustBarItem = {
  enabled: boolean;
  icon: TrustBarIcon;
  title: string;
  sub: string;
};

/** Badge slots in the homepage trust bar */
export const TRUST_BAR_SLOTS = [1, 2, 3, 4, 5, 6] as const;

export type StoreConfig = {
  /** Short brand name shown in the nav and tab title */
  name: string;
  /** Longer tagline used in SEO meta descriptions */
  tagline: string;
  /** Short slogan shown under the store name in the footer e.g. "Brighten Every Home" */
  slogan: string | null;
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
    /** Business hours e.g. "Mon - Sat: 9AM - 7PM" */
    hours: string | null;
    /** Text at the top of the Contact page */
    intro: string;
    /** Google Maps "Embed a map" URL shown on the Contact page */
    mapEmbedUrl: string | null;
  };
  /** Policy pages (Admin → Settings → Pages) */
  pages: Record<ContentPageKey, ContentPage>;
  /** Footer "Support" column links (blank label = hidden) */
  footer: { supportLinks: FooterLink[] };
  /** Social media profile URLs (use null for accounts not yet configured) */
  social: {
    facebook: string | null;
    instagram: string | null;
    twitter: string | null;
    youtube: string | null;
    whatsapp: string | null;
    tiktok: string | null;
  };
  /** Mobile app store links (null = hide the "Download App" button) */
  apps: {
    googlePlay: string | null;
  };
  /**
   * Shipping settings. Charges and delivery times per destination live in the
   * delivery_zones table (Admin → Delivery Zones); these are the global rules.
   */
  shipping: {
    /** Orders at/above this amount ship free (a zone may override). null = off */
    freeShippingThreshold: number | null;
    /** Show the free-delivery threshold message on product pages */
    showFreeShippingThresholdMessage: boolean;
    /** Days to pack & dispatch an order (a product may override) */
    processingDays: number;
    /** Orders placed at/after this hour (0–23, store time) start processing next day. null = off */
    cutoffHour: number | null;
    /** Customers may tick "I will pick up at the store" (no delivery charge) */
    pickupEnabled: boolean;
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
    cartRule: "highest" | "sum" | "per_item";
    /** Whether Cash on Delivery is offered (shown on product pages) */
    codAvailable: boolean;
  };
  /** Return / refund / exchange terms shown to customers (Settings → Returns & Exchange) */
  returns: {
    /** General return policy — one point per line */
    policyText: string;
    /** Shown when the customer asks for a refund — one point per line */
    refundTerms: string;
    /** Shown when the customer asks for an exchange — one point per line */
    exchangeTerms: string;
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
  /** Product page contact buttons (Admin → Settings → General) */
  contactButtons: {
    whatsapp: { enabled: boolean; number: string; label: string; message: string };
    call: { enabled: boolean; number: string; label: string };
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
    /** URL to the offer/promo banner image (displayed on homepage) */
    offerImageUrl: string | null;
    /** Where the offer banner links to (category, product, brand or any URL) */
    offerLinkUrl: string | null;
    /** Offer banner placement: under the hero slider or under the first homepage section */
    offerPosition: "below_hero" | "below_section_1";
    /** Storefront theme: normal / tihar / holi / winter (Admin → Settings → Theme) */
    theme: "normal" | "tihar" | "holi" | "winter";
    /** Show the built-in Dashain / Tihar slide first in the hero slider */
    festiveHeroSlide: boolean;
    /** Mobile bottom nav: "spaceship" light beam on the active tab */
    navBeam: boolean;
    /** Show the floating "Messages" chat button on the storefront */
    chatWidgetEnabled: boolean;
    /** Festive Welcome Overlay configuration */
    festiveOverlay: {
      /** Whether to show the overlay */
      enabled: boolean;
      /** Image URL for the overlay background/icon */
      imageUrl: string | null;
      /** Overlay heading text */
      heading: string | null;
      /** Overlay description text */
      description: string | null;
      /** CTA button text */
      buttonText: string | null;
    };
    /** Homepage trust bar — six service promises (Admin → Settings → Homepage) */
    trustBar: TrustBarItem[];
  };
};

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * LIGHTMART — Nepal
 * Lighting & Electrical Products
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const storeConfig: StoreConfig = {
  name: "Battery Mandu",
  tagline: "Everyday deals on lighting & electrical products",
  slogan: "Brighten Every Home",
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
  siteUrl: "https://www.batterymandu.com",
  locale: "en-NP",
  timezone: "Asia/Kathmandu",
  contact: {
    email: null, // TODO: add support email
    phone: null, // TODO: add phone number
    address: null, // TODO: add physical address
    hours: null, // TODO: add business hours
    intro: DEFAULT_CONTACT_INTRO,
    mapEmbedUrl: null,
  },
  pages: DEFAULT_PAGES,
  footer: { supportLinks: DEFAULT_SUPPORT_LINKS },
  social: {
    facebook: null, // TODO: add Facebook page URL
    instagram: null, // TODO: add Instagram profile URL
    twitter: null, // TODO: add Twitter/X profile URL
    youtube: null, // TODO: add YouTube channel URL
    whatsapp: null, // TODO: add WhatsApp contact URL
    tiktok: null, // TODO: add TikTok profile URL
  },
  apps: {
    googlePlay: null, // TODO: add Google Play listing URL
  },
  shipping: {
    freeShippingThreshold: 5000, // Free delivery on orders of Rs. 5,000+ (Admin → Settings → Shipping)
    showFreeShippingThresholdMessage: false,
    processingDays: 1,
    cutoffHour: null,
    pickupEnabled: true,
    nonWorkingDays: [6], // Saturday
    holidays: [],
    estimateDisplay: "range",
    cartRule: "highest",
    codAvailable: true,
  },
  returns: {
    policyText: "Returns are accepted within each item's return window (shown next to the item), counted from the delivery date.\nItems must be unused, in their original packaging with all accessories, manuals and free gifts.\nAfter your request is approved our rider will pick up the item (or we'll tell you where to drop it). Keep the item packed and ready.",
    refundTerms: "Once we receive and check the item, the refund is sent to the method you choose.\nDamaged, wrong or defective items are refunded in full, including the delivery charge.",
    exchangeTerms: "You get a replacement of the same product, or another size / colour of the same price.\nIf the item you want costs more, you pay the difference; we don't give cash back on exchanges.\nThe replacement is sent after we receive and check the returned item.",
  },
  reviews: {
    requireLogin: true,
    requirePurchase: false,
    autoApprove: false,
    allowPhotos: true,
    maxPhotos: 5,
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
  contactButtons: {
    whatsapp: {
      enabled: true,
      number: "+977 971452816",
      label: "Order on WhatsApp",
      message: "Hi! I want to order {product}. {url}",
    },
    call: { enabled: true, number: "+977 971452816", label: "Call Now" },
  },
  display: {
    productsPerPage: 20,
    relatedProductsCount: 4,
    lowStockThreshold: 5,
    offerImageUrl: "/offers/battery-mandu-dashain.png",
    offerLinkUrl: "/shop?q=battery",
    offerPosition: "below_hero",
    theme: "winter",
    festiveHeroSlide: true,
    navBeam: true,
    chatWidgetEnabled: true,
    festiveOverlay: {
      enabled: true,
      imageUrl: null,
      heading: null,
      description: null,
      buttonText: null,
    },
    trustBar: [
      { enabled: true, icon: "truck", title: "Free Delivery", sub: "Above Rs. 5,000" },
      { enabled: true, icon: "shield", title: "Genuine Products", sub: "with Warranty" },
      { enabled: true, icon: "returns", title: "Easy Returns", sub: "7 Days Policy" },
      { enabled: true, icon: "support", title: "Expert Support", sub: "Call & Chat" },
      { enabled: true, icon: "percent", title: "Festival Offers", sub: "Upto 40% Off" },
      { enabled: true, icon: "card", title: "Secure Payments", sub: "Esewa / Khalti / Cards" },
    ],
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
