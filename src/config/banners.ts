/**
 * BANNER & PROMOTIONAL SECTION CONFIGURATION — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Controls all content in hero sliders, promotional strips, and featured
 * sections. Change this file (and swap image assets) to rebrand for a new store.
 *
 * Images: import static assets at the top of this file and reference them via
 * the `image` field. For a CMS-driven store, replace with image URLs from an API.
 */

import bannerLights from "@/assets/banner-lights.jpg";
import bannerSpeaker from "@/assets/banner-speaker.jpg";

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
// 5 slides covering the main LightMart product themes.
// Images currently reuse the two available assets; swap them for proper
// product photography when available.

export const heroBanners: HeroBanner[] = [
  {
    id: "hero-home-lighting",
    eyebrow: "New Collection",
    heading: "Modern Home\nLighting",
    subtext: "Transform every room with our curated range of ceiling lights, pendants & LEDs.",
    ctaLabel: "Shop Lighting",
    ctaHref: "/shop",
    secondaryCta: { label: "View Catalogue", href: "/shop?cat=ceiling-lights" },
    image: bannerLights,
    imageAlt: "Modern pendant lights and ceiling fixtures in a contemporary living room",
    bgColorClass: "bg-primary",
    textColorClass: "text-primary-foreground",
    accentClass: "bg-primary-foreground/15",
  },
  {
    id: "hero-ceiling-lights",
    eyebrow: "Top Sellers",
    heading: "Premium\nCeiling Lights",
    subtext: "Flush mount, recessed & surface-mounted options for every space and budget.",
    ctaLabel: "Browse Ceiling Lights",
    ctaHref: "/shop",
    image: bannerSpeaker,
    imageAlt: "Range of premium LED ceiling lights and flush-mount fixtures",
    bgColorClass: "bg-brand",
    textColorClass: "text-brand-foreground",
    accentClass: "bg-brand-foreground/15",
  },
  {
    id: "hero-pendant-lights",
    eyebrow: "Trending Now",
    heading: "Decorative\nPendant Lights",
    subtext: "Elevate your dining room, kitchen island or entryway with a statement pendant.",
    ctaLabel: "Explore Pendants",
    ctaHref: "/shop",
    image: bannerLights,
    imageAlt: "Decorative pendant lights hanging over a dining table",
    bgColorClass: "bg-secondary",
    textColorClass: "text-secondary-foreground",
    accentClass: "bg-primary/10",
  },
  {
    id: "hero-smart-lighting",
    eyebrow: "Smart Home",
    heading: "Smart LED\nLighting",
    subtext: "App-controlled bulbs, strips & switches — set the perfect mood, every time.",
    ctaLabel: "Discover Smart Lights",
    ctaHref: "/shop",
    image: bannerSpeaker,
    imageAlt: "Smart LED lighting system with mobile app control",
    bgColorClass: "bg-primary",
    textColorClass: "text-primary-foreground",
    accentClass: "bg-primary-foreground/15",
  },
  {
    id: "hero-outdoor-garden",
    eyebrow: "Outdoor Range",
    heading: "Outdoor &\nGarden Lighting",
    subtext: "Weatherproof lights for pathways, gardens, facades and security.",
    ctaLabel: "Shop Outdoor Lights",
    ctaHref: "/shop",
    image: bannerLights,
    imageAlt: "Garden pathway lights and outdoor wall lanterns",
    bgColorClass: "bg-brand",
    textColorClass: "text-brand-foreground",
    accentClass: "bg-brand-foreground/10",
  },
];

// ─── Promo Strip ──────────────────────────────────────────────────────────────

export const promoBanners: PromoBanner[] = [
  {
    id: "promo-genuine",
    label: "100% Genuine",
    description: "Brand-authentic products only",
    icon: "shield",
  },
  {
    id: "promo-delivery",
    label: "Fast Delivery",
    description: "Delivered to your door",
    icon: "truck",
  },
  {
    id: "promo-returns",
    label: "Easy Returns",
    description: "Hassle-free return policy",
    icon: "refresh",
  },
  {
    id: "promo-support",
    label: "Expert Support",
    description: "Electrical guidance from our team",
    icon: "headset",
  },
  {
    id: "promo-warranty",
    label: "Warranty Covered",
    description: "Manufacturer warranty included",
    icon: "zap",
  },
];

// ─── Featured Product Sections ────────────────────────────────────────────────
//
// The homepage ProductSection component reads this array and resolves products
// using the specified strategy. Add, reorder, or remove sections here — no
// component changes needed.

export const featuredSections: FeaturedSection[] = [
  {
    id: "deals-of-the-day",
    heading: "Deals of the Day",
    subtitle: "Limited-time offers — today only",
    strategy: "on-sale",
    limit: 8,
    viewAllHref: "/shop",
    badge: { label: "🔥 Hot Deals", color: "sale" },
  },
  {
    id: "best-sellers",
    heading: "Best Sellers",
    subtitle: "Most popular products this month",
    strategy: "best-selling",
    limit: 8,
    viewAllHref: "/shop",
  },
  {
    id: "new-arrivals",
    heading: "New Arrivals",
    subtitle: "Just added to our collection",
    strategy: "newest",
    limit: 8,
    viewAllHref: "/shop",
    badge: { label: "New", color: "new" },
  },
  {
    id: "top-rated",
    heading: "Top Rated",
    subtitle: "Highest rated by our customers",
    strategy: "top-rated",
    limit: 8,
    viewAllHref: "/shop",
  },
  {
    id: "ceiling-lights-picks",
    heading: "Ceiling Lights",
    subtitle: "Brighten up your living space",
    strategy: "category",
    categorySlug: "ceiling-lights",
    limit: 8,
    viewAllHref: "/shop?cat=ceiling-lights",
  },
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
<<<<<<< HEAD
  { categorySlug: "ceiling-lights",       productCount: 124 },
  { categorySlug: "pendant-lights",       productCount: 86  },
  { categorySlug: "wall-lights",          productCount: 73  },
  { categorySlug: "chandeliers",          productCount: 41  },
  { categorySlug: "table-lamps",          productCount: 68  },
  { categorySlug: "floor-lamps",          productCount: 35  },
  { categorySlug: "smart-lights",         productCount: 57  },
  { categorySlug: "outdoor-lights",       productCount: 62  },
  { categorySlug: "decorative-lights",    productCount: 48  },
  { categorySlug: "fans",                 productCount: 93  },
=======
  { categorySlug: "ceiling-lights", productCount: 124 },
  { categorySlug: "pendant-lights", productCount: 86 },
  { categorySlug: "wall-lights", productCount: 73 },
  { categorySlug: "chandeliers", productCount: 41 },
  { categorySlug: "table-lamps", productCount: 68 },
  { categorySlug: "floor-lamps", productCount: 35 },
  { categorySlug: "led-lights", productCount: 210 },
  { categorySlug: "smart-lights", productCount: 57 },
  { categorySlug: "outdoor-lights", productCount: 62 },
  { categorySlug: "decorative-lights", productCount: 48 },
  { categorySlug: "fans", productCount: 93 },
>>>>>>> 2cb0b58749d45a8d2d9c2674fe73612918a124e3
  { categorySlug: "electrical-accessories", productCount: 145 },
];
