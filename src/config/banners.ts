/**
 * BANNER & PROMOTIONAL SECTION CONFIGURATION — grocery wholesale
 * ─────────────────────────────────────────────────────────────────────────────
 * Controls all content in hero sliders, promotional strips, and featured
 * sections. Change this file (and swap image assets) to rebrand for a new store.
 *
 * Images: import static assets at the top of this file and reference them via
 * the `image` field. For a CMS-driven store, replace with image URLs from an API.
 */


// ─── Types ───────────────────────────────────────────────────────────────────

export type HeroBanner = {
  /** Unique identifier — used as React key */
  id: string;
  /** Eyebrow label shown above the headline (optional) */
  eyebrow?: string;
  /** Large headline text */
  heading: string;
  /** Supporting subtext below the headline */
  subtext: string;
  /** Call-to-action button label */
  ctaLabel: string;
  /** Where the CTA button links to (TanStack Router path) */
  ctaHref: string;
  /** Optional secondary CTA */
  secondaryCta?: { label: string; href: string };
  /** Banner background image URL */
  image: string;
  /** Alt text for the banner image */
  imageAlt: string;
  /**
   * Tailwind background colour class for the banner section.
   * Uses design token colours so it stays theme-aware.
   */
  bgColorClass: string;
  /** Tailwind text colour class for content on top of the banner */
  textColorClass: string;
  /** Optional accent pill colour class (used for eyebrow / highlight chip) */
  accentClass?: string;
};

export type PromoBanner = {
  id: string;
  label: string;
  /** Short description text */
  description: string;
  /** Icon key — maps to the icon registry in PromoStrip.tsx */
  icon: "shield" | "wrench" | "zap" | "truck" | "refresh" | "headset" | "star";
  /** Optional link */
  href?: string;
};

export type FeaturedSection = {
  id: string;
  /** Section heading shown above the product grid */
  heading: string;
  /** Optional subtitle shown below the heading */
  subtitle?: string;
  /**
   * Strategy for selecting which products to show.
   * "manual"       = use the productIds list
   * "category"     = show products from the given category slug
   * "newest"       = sort by createdAt desc
   * "best-selling" = sort by soldCount desc
   * "on-sale"      = filter compareAtPrice > price
   * "top-rated"    = sort by rating desc
   */
  strategy: "manual" | "category" | "newest" | "best-selling" | "on-sale" | "top-rated";
  /** Used when strategy === "manual" */
  productIds?: string[];
  /** Used when strategy === "category" */
  categorySlug?: string;
  /** Max number of products to show in this section */
  limit: number;
  /** Link shown in the "View all" button */
  viewAllHref: string;
  /** Badge shown on the section heading (e.g. "🔥 Hot", "New") */
  badge?: { label: string; color: "sale" | "new" | "hot" | "off" };
};

// ─── Hero Banners ─────────────────────────────────────────────────────────────
//
// 5 slides covering the main ADS Wholesaler product themes.
// Images currently reuse the two available assets; swap them for proper
// product photography when available.

export const heroBanners: HeroBanner[] = [
  {
    "id": "hero-wholesale",
    "eyebrow": "Texas wholesale grocery",
    "heading": "Fresh stock for\nyour business",
    "subtext": "Produce, dairy, pantry and household essentials at wholesale prices — delivered across Texas.",
    "ctaLabel": "Shop Wholesale",
    "ctaHref": "/shop",
    "secondaryCta": {
      "label": "Open a business account",
      "href": "/auth?tab=register"
    },
    "image": "https://images.unsplash.com/photo-1542838132-92c53300491e?w=1600&q=80&auto=format&fit=crop",
    "imageAlt": "Fresh produce stacked on grocery shelves",
    "bgColorClass": "bg-primary",
    "textColorClass": "text-primary-foreground",
    "accentClass": "bg-primary-foreground/15"
  },
  {
    "id": "hero-produce",
    "eyebrow": "Farm fresh daily",
    "heading": "Fruits & veggies\nby the case",
    "subtext": "Hand-picked produce packed the morning it ships. Restaurant and grocer grade.",
    "ctaLabel": "Shop Produce",
    "ctaHref": "/shop?cat=fruits-vegetables",
    "image": "https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=1600&q=80&auto=format&fit=crop",
    "imageAlt": "Colourful vegetable market display",
    "bgColorClass": "bg-brand",
    "textColorClass": "text-brand-foreground",
    "accentClass": "bg-brand-foreground/15"
  },
  {
    "id": "hero-pantry",
    "eyebrow": "Stock up & save",
    "heading": "Pantry staples\nin bulk",
    "subtext": "Rice, oils, pasta and canned goods in case packs — lower cost per unit, every day.",
    "ctaLabel": "Shop Pantry",
    "ctaHref": "/shop?cat=pantry-staples",
    "image": "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=1600&q=80&auto=format&fit=crop",
    "imageAlt": "Well-stocked grocery aisle",
    "bgColorClass": "bg-secondary",
    "textColorClass": "text-secondary-foreground",
    "accentClass": "bg-primary/10"
  }
];

// ─── Promo Strip ──────────────────────────────────────────────────────────────

export const promoBanners: PromoBanner[] = [
  {
    "id": "promo-wholesale",
    "label": "Wholesale Pricing",
    "description": "Business-only case prices",
    "icon": "star"
  },
  {
    "id": "promo-delivery",
    "label": "Texas Delivery",
    "description": "Next-day across the state",
    "icon": "truck"
  },
  {
    "id": "promo-fresh",
    "label": "Freshness Promise",
    "description": "Replace or refund, no hassle",
    "icon": "refresh"
  },
  {
    "id": "promo-support",
    "label": "Account Rep",
    "description": "Real people, real fast",
    "icon": "headset"
  }
];

// ─── Featured Product Sections ────────────────────────────────────────────────
//
// The homepage ProductSection component reads this array and resolves products
// using the specified strategy. Add, reorder, or remove sections here — no
// component changes needed.

export const featuredSections: FeaturedSection[] = [
  {
    "id": "best-sellers",
    "heading": "Best Sellers",
    "subtitle": "What Texas businesses reorder most",
    "strategy": "best-selling",
    "limit": 10,
    "viewAllHref": "/shop"
  },
  {
    "id": "fresh-produce",
    "heading": "Fresh Produce",
    "subtitle": "Packed the morning it ships",
    "strategy": "category",
    "categorySlug": "fruits-vegetables",
    "limit": 10,
    "viewAllHref": "/shop?cat=fruits-vegetables"
  },
  {
    "id": "new-arrivals",
    "heading": "New Arrivals",
    "subtitle": "Just added to the catalog",
    "strategy": "newest",
    "limit": 10,
    "viewAllHref": "/shop",
    "badge": {
      "label": "New",
      "color": "new"
    }
  },
  {
    "id": "pantry-picks",
    "heading": "Pantry Staples",
    "subtitle": "Stock up in case packs",
    "strategy": "category",
    "categorySlug": "pantry-staples",
    "limit": 10,
    "viewAllHref": "/shop?cat=pantry-staples"
  },
  {
    "id": "top-rated",
    "heading": "Top Rated",
    "subtitle": "Highest rated by our customers",
    "strategy": "top-rated",
    "limit": 10,
    "viewAllHref": "/shop"
  }
];

// ─── Popular Category Spotlights ──────────────────────────────────────────────
//
// Subset of categories shown as visual cards on the homepage.
// Each entry references a category slug from categories.ts.
// The PopularCategories component resolves label and icon from that data.

export type CategorySpotlight = {
  categorySlug: string;
  /** Optional override image (if not set, the icon is used) */
  image?: string;
  /** Optional product count shown on the card */
  productCount?: number;
};

export const categorySpotlights: CategorySpotlight[] = [
  {
    "categorySlug": "fruits-vegetables"
  },
  {
    "categorySlug": "dairy-eggs"
  },
  {
    "categorySlug": "meat-seafood"
  },
  {
    "categorySlug": "bakery"
  },
  {
    "categorySlug": "pantry-staples"
  },
  {
    "categorySlug": "beverages"
  },
  {
    "categorySlug": "snacks-candy"
  },
  {
    "categorySlug": "breakfast"
  },
  {
    "categorySlug": "frozen"
  },
  {
    "categorySlug": "household"
  },
  {
    "categorySlug": "personal-care"
  },
  {
    "categorySlug": "international"
  }
];

// ─── Hero: designed image banners ────────────────────────────────────────────
//
// Full-artwork banners (text baked into the image) shown in the compact hero
// slider. Artwork lives in /public/banners — 1250×315 (≈4:1). Swap or add files
// there and list them here.

export type HeroImageBanner = {
  id: string;
  image: string;
  alt: string;
  /** Where clicking the banner goes */
  href: string;
};

export const heroImageBanners: HeroImageBanner[] = [
  { id: "bn-produce", image: "/banners/fresh-produce.svg", alt: "Farm fresh fruits & veggies by the case — up to 25% off on case packs", href: "/shop?cat=fruits-vegetables" },
  { id: "bn-pick-free", image: "/banners/pick-one-free.svg", alt: "Pick any one free with code BULK25 on orders of $250+, plus free gifts and up to $60 off", href: "/shop" },
  { id: "bn-pantry", image: "/banners/pantry-bulk.svg", alt: "Stock up your pantry in bulk — extra $15 off on $299+", href: "/shop?cat=pantry-staples" },
  { id: "bn-dairy", image: "/banners/dairy-fresh.svg", alt: "Dairy & eggs delivered fresh daily — flat 10% off on case packs", href: "/shop?cat=dairy-eggs" },
  { id: "bn-account", image: "/banners/business-account.svg", alt: "Open a free business account — see wholesale prices, pay on delivery", href: "/auth?tab=register" },
];

// ─── Hero: department strip (3 tinted groups above the slider) ───────────────

export type HeroGroup = { title: string; items: { slug: string; label: string }[] };

export const heroGroups: HeroGroup[] = [
  {
    title: "Fresh Food",
    items: [
      { slug: "fruits-vegetables", label: "Fruits & Veg" },
      { slug: "dairy-eggs", label: "Dairy & Eggs" },
      { slug: "meat-seafood", label: "Meat & Fish" },
    ],
  },
  {
    title: "Pantry & Drinks",
    items: [
      { slug: "pantry-staples", label: "Pantry" },
      { slug: "snacks-candy", label: "Snacks" },
      { slug: "beverages", label: "Beverages" },
    ],
  },
  {
    title: "Home & More",
    items: [
      { slug: "household", label: "Household" },
      { slug: "personal-care", label: "Personal Care" },
      { slug: "frozen", label: "Frozen" },
    ],
  },
];

// ─── "Great products at amazing prices" tile grid ─────────────────────────────

export type DealTile = { label: string; image: string; href: string };

const DT = (id: string) => `https://images.unsplash.com/photo-${id}?w=400&q=75&auto=format&fit=crop`;

export const dealTiles: DealTile[] = [
  { label: "Fresh Fruits", image: DT("1610832958506-aa56368176cf"), href: "/shop?cat=fruits-vegetables" },
  { label: "New Arrivals", image: DT("1542838132-92c53300491e"), href: "/shop" },
  { label: "Dairy & Eggs", image: DT("1550583724-b2692b85b150"), href: "/shop?cat=dairy-eggs" },
  { label: "Bakery", image: DT("1608198093002-ad4e005484ec"), href: "/shop?cat=bakery" },
  { label: "Beverages", image: DT("1600271886742-f049cd451bba"), href: "/shop?cat=beverages" },
  { label: "Snacks & Candy", image: DT("1599490659213-e2b9527bd087"), href: "/shop?cat=snacks-candy" },
  { label: "Breakfast", image: DT("1521483451569-e33803c0330c"), href: "/shop?cat=breakfast" },
  { label: "Rice & Grains", image: DT("1586201375761-83865001e31c"), href: "/shop?cat=pantry-staples" },
  { label: "Meat & Seafood", image: DT("1607623814075-e51df1bdc82f"), href: "/shop?cat=meat-seafood" },
  { label: "Frozen Foods", image: DT("1563636619-e9143da7973b"), href: "/shop?cat=frozen" },
  { label: "Household", image: DT("1563453392212-326f5e854473"), href: "/shop?cat=household" },
  { label: "World Foods", image: DT("1498837167922-ddd27525d352"), href: "/shop?cat=international" },
];
