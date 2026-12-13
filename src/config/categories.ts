/**
 * CATEGORY CONFIGURATION — grocery wholesale
 * ─────────────────────────────────────────────────────────────────────────────
 * Default department tree. It is seeded into the database (Admin → Categories
 * manages it afterwards) and doubles as the fallback when the DB is off.
 *
 *   Category  (top-level department)
 *     └── SubCategory[]  (aisles inside the department)
 */

export type SubCategory = {
  /** URL-safe slug: /shop?cat=<parent>&sub=<slug> */
  slug: string;
  /** Display name */
  label: string;
  /** Optional image URL (used in mega-menu image tiles) */
  image?: string;
};

export type Category = {
  /** URL-safe slug: /shop?cat=<slug> */
  slug: string;
  /** Display name shown in nav and category tiles */
  label: string;
  /** Icon key — see CATEGORY_ICONS in components/category/CategoryIcon.tsx */
  icon: CategoryIconKey;
  /** Optional category photo used by the homepage department grid */
  image?: string;
  /** Highlight this category with a special colour/badge */
  highlight?: boolean;
  /** Position in the navigation (ascending, left to right) */
  navOrder?: number;
  subcategories: SubCategory[];
};

/** Icon key (see CATEGORY_ICONS). Kept as a string so data stays framework-agnostic. */
export type CategoryIconKey = string;

const U = (id: string) => `https://images.unsplash.com/photo-${id}?w=600&q=80&auto=format&fit=crop`;

export const categories: Category[] = [
  {
    slug: "fruits-vegetables",
    label: "Fruits & Vegetables",
    icon: "produce",
    image: U("1610832958506-aa56368176cf"),
    navOrder: 1,
    subcategories: [
      { slug: "fresh-fruits", label: "Fresh Fruits" },
      { slug: "fresh-vegetables", label: "Fresh Vegetables" },
      { slug: "herbs-salad", label: "Herbs & Salad" },
    ],
  },
  {
    slug: "dairy-eggs",
    label: "Dairy & Eggs",
    icon: "dairy",
    image: U("1550583724-b2692b85b150"),
    navOrder: 2,
    subcategories: [
      { slug: "milk", label: "Milk" },
      { slug: "eggs", label: "Eggs" },
      { slug: "cheese", label: "Cheese" },
      { slug: "butter-cream", label: "Butter & Cream" },
      { slug: "yogurt", label: "Yogurt" },
    ],
  },
  {
    slug: "meat-seafood",
    label: "Meat & Seafood",
    icon: "meat",
    image: U("1607623814075-e51df1bdc82f"),
    navOrder: 3,
    subcategories: [
      { slug: "chicken", label: "Chicken & Poultry" },
      { slug: "beef-pork", label: "Beef & Pork" },
      { slug: "seafood", label: "Fish & Seafood" },
    ],
  },
  {
    slug: "bakery",
    label: "Bakery & Bread",
    icon: "bakery",
    image: U("1608198093002-ad4e005484ec"),
    navOrder: 4,
    subcategories: [
      { slug: "bread", label: "Bread" },
      { slug: "buns-rolls", label: "Buns & Rolls" },
      { slug: "tortillas", label: "Tortillas & Wraps" },
    ],
  },
  {
    slug: "pantry-staples",
    label: "Pantry Staples",
    icon: "pantry",
    image: U("1586201375761-83865001e31c"),
    navOrder: 5,
    subcategories: [
      { slug: "rice-grains", label: "Rice & Grains" },
      { slug: "pasta", label: "Pasta & Noodles" },
      { slug: "oils-vinegar", label: "Oils & Vinegar" },
      { slug: "canned-beans", label: "Canned Goods & Beans" },
      { slug: "flour-sugar", label: "Flour & Sugar" },
      { slug: "spices", label: "Spices & Seasoning" },
    ],
  },
  {
    slug: "beverages",
    label: "Beverages",
    icon: "beverages",
    image: U("1600271886742-f049cd451bba"),
    navOrder: 6,
    subcategories: [
      { slug: "water", label: "Water" },
      { slug: "juice", label: "Juice" },
      { slug: "soft-drinks", label: "Soft Drinks" },
      { slug: "coffee", label: "Coffee" },
      { slug: "tea", label: "Tea" },
    ],
  },
  {
    slug: "snacks-candy",
    label: "Snacks & Candy",
    icon: "snacks",
    image: U("1599490659213-e2b9527bd087"),
    navOrder: 7,
    subcategories: [
      { slug: "chips", label: "Chips & Crisps" },
      { slug: "candy-chocolate", label: "Candy & Chocolate" },
      { slug: "nuts-dried-fruit", label: "Nuts & Dried Fruit" },
    ],
  },
  {
    slug: "breakfast",
    label: "Breakfast & Cereal",
    icon: "breakfast",
    image: U("1521483451569-e33803c0330c"),
    navOrder: 8,
    subcategories: [
      { slug: "cereal", label: "Cereal & Oats" },
      { slug: "honey-spreads", label: "Honey & Spreads" },
    ],
  },
  {
    slug: "frozen",
    label: "Frozen Foods",
    icon: "frozen",
    image: U("1563636619-e9143da7973b"),
    navOrder: 9,
    subcategories: [
      { slug: "frozen-vegetables", label: "Frozen Vegetables" },
      { slug: "frozen-meals", label: "Frozen Meals" },
      { slug: "ice-cream", label: "Ice Cream" },
    ],
  },
  {
    slug: "household",
    label: "Household & Cleaning",
    icon: "household",
    image: U("1563453392212-326f5e854473"),
    navOrder: 10,
    subcategories: [
      { slug: "cleaning", label: "Cleaning Supplies" },
      { slug: "paper-goods", label: "Paper Goods" },
      { slug: "laundry", label: "Laundry" },
    ],
  },
  {
    slug: "personal-care",
    label: "Personal Care",
    icon: "personal",
    image: U("1584305574647-0cc949a2bb9f"),
    navOrder: 11,
    subcategories: [
      { slug: "bath-body", label: "Bath & Body" },
      { slug: "oral-care", label: "Oral Care" },
    ],
  },
  {
    slug: "international",
    label: "International Foods",
    icon: "international",
    image: U("1498837167922-ddd27525d352"),
    navOrder: 12,
    subcategories: [
      { slug: "mexican", label: "Mexican & Latin" },
      { slug: "asian", label: "Asian" },
      { slug: "indian", label: "Indian & Middle Eastern" },
    ],
  },
];

/**
 * Categories sorted by navOrder (ascending), then label (alphabetical).
 * Use this when rendering the navigation bar.
 */
export const sortedCategories: Category[] = [...categories].sort((a, b) => {
  const ao = a.navOrder ?? 50;
  const bo = b.navOrder ?? 50;
  if (ao !== bo) return ao - bo;
  return a.label.localeCompare(b.label);
});

/** Look up a category by slug. */
export function getCategoryBySlug(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}

/**
 * Look up a subcategory by its slug across all categories.
 * Returns both the parent category and the subcategory.
 */
export function getSubCategoryBySlug(
  subSlug: string,
): { category: Category; sub: SubCategory } | undefined {
  for (const category of categories) {
    const sub = category.subcategories.find((s) => s.slug === subSlug);
    if (sub) return { category, sub };
  }
  return undefined;
}
