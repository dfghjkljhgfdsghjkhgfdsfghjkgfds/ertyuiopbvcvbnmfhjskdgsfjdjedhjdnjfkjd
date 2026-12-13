/**
 * CATEGORY ICONS — grocery storefront
 * ─────────────────────────────────────────────────────────────────────────────
 * Colourful emoji icons for grocery departments. They need no network
 * requests and render crisply at any size.
 *
 * resolveCategoryIcon() picks the icon for a category:
 *   1. the icon key saved in admin (when it is one of these keys),
 *   2. keywords in the category's slug / label,
 *   3. a generic grocery basket.
 */

import { cn } from "@/lib/utils";

type IconDef = { label: string; emoji: string };

export const CATEGORY_ICONS = {
  "for-you": { label: "For You", emoji: "🛒" },
  produce: { label: "Fruits & Vegetables", emoji: "🥦" },
  fruit: { label: "Fruits", emoji: "🍎" },
  vegetables: { label: "Vegetables", emoji: "🥕" },
  dairy: { label: "Dairy & Eggs", emoji: "🥛" },
  eggs: { label: "Eggs", emoji: "🥚" },
  cheese: { label: "Cheese", emoji: "🧀" },
  meat: { label: "Meat & Poultry", emoji: "🥩" },
  poultry: { label: "Poultry", emoji: "🍗" },
  seafood: { label: "Seafood", emoji: "🐟" },
  bakery: { label: "Bakery & Bread", emoji: "🍞" },
  pantry: { label: "Pantry Staples", emoji: "🥫" },
  rice: { label: "Rice & Grains", emoji: "🍚" },
  pasta: { label: "Pasta & Noodles", emoji: "🍝" },
  oil: { label: "Oils & Condiments", emoji: "🫒" },
  spices: { label: "Spices & Seasoning", emoji: "🌶️" },
  snacks: { label: "Snacks & Chips", emoji: "🍿" },
  candy: { label: "Candy & Sweets", emoji: "🍫" },
  beverages: { label: "Beverages", emoji: "🥤" },
  water: { label: "Water", emoji: "💧" },
  coffee: { label: "Coffee & Tea", emoji: "☕" },
  breakfast: { label: "Breakfast & Cereal", emoji: "🥣" },
  frozen: { label: "Frozen Foods", emoji: "🧊" },
  deli: { label: "Deli", emoji: "🥪" },
  baby: { label: "Baby Care", emoji: "🍼" },
  household: { label: "Household & Cleaning", emoji: "🧽" },
  paper: { label: "Paper Goods", emoji: "🧻" },
  personal: { label: "Personal Care", emoji: "🧴" },
  pet: { label: "Pet Supplies", emoji: "🐾" },
  international: { label: "International Foods", emoji: "🌮" },
  organic: { label: "Organic", emoji: "🌿" },
  bulk: { label: "Bulk & Case Packs", emoji: "📦" },
  sale: { label: "Deals", emoji: "🏷️" },
  box: { label: "Grocery", emoji: "🧺" },
} satisfies Record<string, IconDef>;

export type CategoryIconKey = keyof typeof CATEGORY_ICONS;

/** Ordered keyword rules matched against "<slug> <label>". First match wins. */
const KEYWORDS: [RegExp, CategoryIconKey][] = [
  [/fruit.*veg|produce|fresh/, "produce"],
  [/fruit|apple|banana|berr/, "fruit"],
  [/veg|salad|greens/, "vegetables"],
  [/egg/, "eggs"],
  [/cheese/, "cheese"],
  [/dairy|milk|yogurt|butter/, "dairy"],
  [/seafood|fish|shrimp/, "seafood"],
  [/poultry|chicken|turkey/, "poultry"],
  [/meat|beef|pork/, "meat"],
  [/bakery|bread|bake/, "bakery"],
  [/rice|grain|flour|lentil|bean/, "rice"],
  [/pasta|noodle/, "pasta"],
  [/oil|condiment|sauce/, "oil"],
  [/spice|season|masala/, "spices"],
  [/snack|chip/, "snacks"],
  [/candy|sweet|chocolate/, "candy"],
  [/coffee|tea/, "coffee"],
  [/water/, "water"],
  [/beverage|drink|juice|soda/, "beverages"],
  [/breakfast|cereal/, "breakfast"],
  [/frozen|ice/, "frozen"],
  [/deli/, "deli"],
  [/baby/, "baby"],
  [/paper|tissue|towel/, "paper"],
  [/household|clean|laundry/, "household"],
  [/personal|beauty|health/, "personal"],
  [/pet|dog|cat/, "pet"],
  [/international|world|ethnic/, "international"],
  [/organic|natural/, "organic"],
  [/bulk|case|wholesale/, "bulk"],
  [/pantry|canned|staple/, "pantry"],
  [/sale|offer|deal|clearance/, "sale"],
];

export function resolveCategoryIcon(category: {
  icon?: string | null;
  slug?: string | null;
  label?: string | null;
}): CategoryIconKey {
  const explicit = (category.icon ?? "").trim().toLowerCase();
  if (explicit in CATEGORY_ICONS) return explicit as CategoryIconKey;
  const text = `${category.slug ?? ""} ${category.label ?? ""}`.toLowerCase().replace(/[-_]/g, " ");
  for (const [re, key] of KEYWORDS) if (re.test(text)) return key;
  return "box";
}

export function CategoryIcon({
  icon,
  className,
  title,
}: {
  icon: CategoryIconKey;
  className?: string;
  title?: string;
}) {
  const def = CATEGORY_ICONS[icon] ?? CATEGORY_ICONS.box;
  return (
    <span
      className={cn(
        "@container inline-grid size-8 shrink-0 place-items-center leading-none select-none",
        className,
      )}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <span className="text-[72cqw] leading-none">{def.emoji}</span>
    </span>
  );
}
