/**
 * BRAND DATA — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Placeholder brand data for the homepage Brands section.
 *
 * In production, replace the static `brands` array with a database/API fetch.
 * The Brand type and BrandsSection component stay the same regardless of source.
 *
 * TO ADD A REAL BRAND
 * ─────────────────────────────────────────────────────────────────────────────
 *  1. Add an entry to the `brands` array below.
 *  2. Add a real logoUrl (SVG or PNG, ideally transparent background).
 *  3. Set the correct shopUrl linking to /shop?brand=<slug> once brand
 *     filtering is implemented.
 */

export type Brand = {
  /** URL-safe identifier — used as React key and in filter params */
  id: string;
  /** Display name */
  name: string;
  /**
   * Logo image URL.
   * null = show text name only (used as fallback when no logo is available).
   */
  logoUrl: string | null;
  /** Short tagline / descriptor shown below the brand name */
  tagline: string | null;
  /** Link to the brand's product listing page */
  shopUrl: string;
  /**
   * Whether to feature this brand in the prominent "Popular Brands" carousel.
   * Non-featured brands may appear in filter dropdowns but not the homepage.
   */
  featured: boolean;
  /** Approximate number of products from this brand in the catalogue */
  productCount: number | null;
};

/**
 * LightMart placeholder brands.
 *
 * These represent the types of brands a lighting & electrical store would carry.
 * Replace with real brand data once supplier relationships are established.
 * All logoUrl fields are null until real logo assets are available.
 */
export const brands: Brand[] = [
  {
    id: "philips",
    name: "Philips",
    logoUrl: "/brands/Philips.jpg",
    tagline: "Lighting Innovation",
    shopUrl: "/shop?brand=philips",
    featured: true,
    productCount: null,
  },
  {
    id: "havells",
    name: "Havells",
    logoUrl: "/brands/havells.svg",
    tagline: "Wires & Electrical",
    shopUrl: "/shop?brand=havells",
    featured: true,
    productCount: null,
  },
  {
    id: "bajaj",
    name: "Bajaj",
    logoUrl: "/brands/bajaj.avif",
    tagline: "LED & Fans",
    shopUrl: "/shop?brand=bajaj",
    featured: true,
    productCount: null,
  },
  {
    id: "crompton",
    name: "Crompton",
    logoUrl: "/brands/crompton.webp",
    tagline: "Fans & Pumps",
    shopUrl: "/shop?brand=crompton",
    featured: true,
    productCount: null,
  },
  {
    id: "syska",
    name: "Syska",
    logoUrl: "/brands/syska.svg",
    tagline: "Smart LED Lighting",
    shopUrl: "/shop?brand=syska",
    featured: true,
    productCount: null,
  },
  {
    id: "halonix",
    name: "Halonix",
    logoUrl: "/brands/halonix.png",
    tagline: "LED Bulbs & Battens",
    shopUrl: "/shop?brand=halonix",
    featured: true,
    productCount: null,
  },
  {
    id: "orient",
    name: "Orient Electric",
    logoUrl: "/brands/orient_electric.png",
    tagline: "Fans & Appliances",
    shopUrl: "/shop?brand=orient",
    featured: true,
    productCount: null,
  },
  {
    id: "legrand",
    name: "Legrand",
    logoUrl: "/brands/Legrand-logo.jpg",
    tagline: "Switches & Sockets",
    shopUrl: "/shop?brand=legrand",
    featured: true,
    productCount: null,
  },
  {
    id: "schneider",
    name: "Schneider Electric",
    logoUrl: "/brands/schneider_electric.jfif",
    tagline: "Energy Management",
    shopUrl: "/shop?brand=schneider",
    featured: true,
    productCount: null,
  },
  {
    id: "smarten",
    name: "Smarten",
    logoUrl: "/brands/smarten.svg",
    tagline: "Solar & Inverters",
    shopUrl: "/shop?brand=smarten",
    featured: true,
    productCount: null,
  },
  {
    id: "brilliant",
    name: "Brilliant",
    logoUrl: "/brands/Brilliant.svg",
    tagline: "Smart Home Lighting",
    shopUrl: "/shop?brand=brilliant",
    featured: true,
    productCount: null,
  },
  {
    id: "janaki",
    name: "Janaki Cable",
    logoUrl: "/brands/janakicable.png",
    tagline: "Wires & Cables",
    shopUrl: "/shop?brand=janaki",
    featured: true,
    productCount: null,
  },
  {
    id: "kangaro",
    name: "Kangaro",
    logoUrl: "/brands/Kangaro.png",
    tagline: "Office & Electrical",
    shopUrl: "/shop?brand=kangaro",
    featured: true,
    productCount: null,
  },
];

/** Get only the brands marked for the homepage spotlight. */
export function getFeaturedBrands(): Brand[] {
  return brands.filter((b) => b.featured);
}

/** Get a brand by its id. */
export function getBrandById(id: string): Brand | undefined {
  return brands.find((b) => b.id === id);
}
