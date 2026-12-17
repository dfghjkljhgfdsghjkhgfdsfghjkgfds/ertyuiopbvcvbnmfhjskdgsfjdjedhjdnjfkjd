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
  { value: "leaf", label: "Leaf / fresh" },
  { value: "box", label: "Box / bulk" },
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
    linkedin: string | null;
  };
  /** Mobile app store links (null = hide the "Download App" button) */
  apps: {
    googlePlay: string | null;
    appStore: string | null;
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
    /** Storefront colour palette (Admin → Settings → Theme) — see SITE_THEMES */
    theme: "pro" | "market" | "fresh" | "harvest" | "berry" | "ocean" | "organic";
    /** Show the built-in Dashain / Tihar slide first in the hero slider */
    festiveHeroSlide: boolean;
    /** Mobile bottom nav: "spaceship" light beam on the active tab */
    navBeam: boolean;
    /** Show the floating "Messages" chat button on the storefront */
    chatWidgetEnabled: boolean;
    /** Homepage promo popup (image banner, shown once per session) */
    promoPopup: {
      enabled: boolean;
      imageUrl: string | null;
      /** Where the Shop Now area goes */
      linkUrl: string | null;
      /** Seconds after the homepage opens */
      delaySeconds: number;
    };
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
 * ADS WHOLESALER — Texas, USA
 * B2B grocery supply (prices only for registered business customers)
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const storeConfig: StoreConfig = {
  name: "ADS Wholesaler",
  tagline: "Wholesale groceries for Texas businesses — delivered fresh",
  slogan: "Fresh stock for your business",
  /**
   * logoPath is resolved at runtime.
   * During development the logo is imported directly in components via:
   *   import logo from "@/assets/logo.png"
   * This field is used for any runtime/SSR contexts that need the URL.
   */
  logoPath: "/images/logoo.png",
  currencyCode: "USD",
  currencySymbol: "$",
  currencyPosition: "prefix",
  siteUrl: "https://www.adswholesaler.com",
  locale: "en-US",
  timezone: "America/Chicago",
  contact: {
    email: null, // TODO: add support email
    phone: null, // TODO: add phone number
    address: null, // TODO: add physical address
    hours: "Mon – Sat: 6 AM – 6 PM CT",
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
    linkedin: null, // TODO: add LinkedIn page URL
  },
  apps: {
    googlePlay: null, // TODO: add Google Play listing URL
    appStore: null, // TODO: add App Store listing URL
  },
  shipping: {
    freeShippingThreshold: 500, // Free delivery on orders of $500+ (Admin → Settings → Shipping)
    showFreeShippingThresholdMessage: false,
    processingDays: 1,
    cutoffHour: null,
    pickupEnabled: true,
    nonWorkingDays: [0], // Sunday
    holidays: [],
    estimateDisplay: "range",
    cartRule: "highest",
    codAvailable: true,
  },
  returns: {
    policyText:
      "Perishables: report damaged, short or spoiled items within 24 hours of delivery with a photo.\nShelf-stable goods: unopened cases may be returned within 7 days of delivery.\nApproved returns are picked up on your next delivery or credited to your account.",
    refundTerms:
      "Approved refunds are issued as account credit or to your original payment method.\nDamaged, short or wrong items are credited in full, including any delivery charge.",
    exchangeTerms:
      "Replacements ship with your next scheduled delivery.\nIf a replacement costs more, the difference is added to that order.",
  },
  reviews: {
    requireLogin: true,
    requirePurchase: false,
    autoApprove: false,
    allowPhotos: true,
    maxPhotos: 5,
  },
  tax: {
    pricesIncludeTax: false,
    defaultRate: null, // Most groceries are sales-tax exempt in Texas; set a rate for taxable items
    label: "Sales tax",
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
      label: "Pay on Delivery",
      description: "Pay by cash or business check when your order is delivered.",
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
      enabled: false,
      number: "",
      label: "Order on WhatsApp",
      message: "Hi! I want to order {product}. {url}",
    },
    call: { enabled: false, number: "", label: "Call Now" },
  },
  display: {
    productsPerPage: 20,
    relatedProductsCount: 4,
    lowStockThreshold: 5,
    offerImageUrl: null,
    offerLinkUrl: null,
    offerPosition: "below_hero",
    theme: "pro",
    festiveHeroSlide: false,
    navBeam: true,
    chatWidgetEnabled: true,
    promoPopup: {
      enabled: true,
      imageUrl: "/images/popup/promo-popup.png",
      linkUrl: "/shop?cat=fruits-vegetables",
      delaySeconds: 2,
    },
    festiveOverlay: {
      enabled: false,
      imageUrl: null,
      heading: null,
      description: null,
      buttonText: null,
    },
    trustBar: [
      { enabled: true, icon: "truck", title: "Free delivery", sub: "On orders over $500" },
      { enabled: true, icon: "clock", title: "Next-day delivery", sub: "Order by 2 PM" },
      { enabled: true, icon: "wallet", title: "Pay on delivery", sub: "Cash or business check" },
      { enabled: true, icon: "shield", title: "Freshness promise", sub: "Credit for damaged items" },
    ],
  },
};

/**
 * Format a numeric price according to the store's currency configuration.
 *
 * @example
 *   formatPrice(1299)          // => "$1,299.00"
 *   formatPrice(1299, config)  // => uses provided config instead of default
 */
export function formatPrice(
  amount: number,
  config: Pick<StoreConfig, "currencySymbol" | "currencyPosition" | "locale"> = storeConfig,
): string {
  // Single-character symbols ($, €, £) sit tight against the amount with cents: $23.50
  const tight = config.currencySymbol.length === 1;
  const formatted = new Intl.NumberFormat(config.locale, {
    minimumFractionDigits: tight ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
  const gap = tight ? "" : " ";
  return config.currencyPosition === "prefix"
    ? `${config.currencySymbol}${gap}${formatted}`
    : `${formatted}${gap}${config.currencySymbol}`;
}
