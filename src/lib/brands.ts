/**
 * BRAND DATA — store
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
 * store placeholder brands.
 *
 * These represent the types of brands a lighting & electrical store would carry.
 * Replace with real brand data once supplier relationships are established.
 * All logoUrl fields are null until real logo assets are available.
 */
export const brands: Brand[] = [
  {
    "id": "farmhouse-fresh",
    "name": "Farmhouse Fresh",
    "logoUrl": null,
    "tagline": "Farm-direct produce",
    "shopUrl": "/shop?brand=farmhouse-fresh",
    "featured": true,
    "productCount": null
  },
  {
    "id": "prairie-dairy",
    "name": "Prairie Dairy",
    "logoUrl": null,
    "tagline": "Dairy & eggs",
    "shopUrl": "/shop?brand=prairie-dairy",
    "featured": true,
    "productCount": null
  },
  {
    "id": "lone-star-pantry",
    "name": "Lone Star Pantry",
    "logoUrl": null,
    "tagline": "Texas pantry staples",
    "shopUrl": "/shop?brand=lone-star-pantry",
    "featured": true,
    "productCount": null
  },
  {
    "id": "golden-harvest",
    "name": "Golden Harvest",
    "logoUrl": null,
    "tagline": "Rice, grains & pasta",
    "shopUrl": "/shop?brand=golden-harvest",
    "featured": true,
    "productCount": null
  },
  {
    "id": "casa-del-sol",
    "name": "Casa del Sol",
    "logoUrl": null,
    "tagline": "Latin & Mediterranean",
    "shopUrl": "/shop?brand=casa-del-sol",
    "featured": true,
    "productCount": null
  },
  {
    "id": "gulf-coast-catch",
    "name": "Gulf Coast Catch",
    "logoUrl": null,
    "tagline": "Wild-caught seafood",
    "shopUrl": "/shop?brand=gulf-coast-catch",
    "featured": true,
    "productCount": null
  },
  {
    "id": "sunrise-bakery",
    "name": "Sunrise Bakery",
    "logoUrl": null,
    "tagline": "Baked fresh daily",
    "shopUrl": "/shop?brand=sunrise-bakery",
    "featured": true,
    "productCount": null
  },
  {
    "id": "hill-country-roasters",
    "name": "Hill Country Roasters",
    "logoUrl": null,
    "tagline": "Coffee & tea",
    "shopUrl": "/shop?brand=hill-country-roasters",
    "featured": true,
    "productCount": null
  },
  {
    "id": "clearspring",
    "name": "ClearSpring",
    "logoUrl": null,
    "tagline": "Spring water",
    "shopUrl": "/shop?brand=clearspring",
    "featured": true,
    "productCount": null
  },
  {
    "id": "brightclean",
    "name": "BrightClean",
    "logoUrl": null,
    "tagline": "Cleaning & paper",
    "shopUrl": "/shop?brand=brightclean",
    "featured": true,
    "productCount": null
  }
];

/** Get only the brands marked for the homepage spotlight. */
export function getFeaturedBrands(): Brand[] {
  return brands.filter((b) => b.featured);
}

/** Get a brand by its id. */
export function getBrandById(id: string): Brand | undefined {
  return brands.find((b) => b.id === id);
}
