/**
 * VARIANT HELPERS — ADS Wholesaler (client-safe)
 * Selection logic for products with any number of option types
 * (Colour × Storage × RAM × …). Only combinations the admin created exist —
 * not every theoretical combination has to.
 */

import type { Product, ProductImage, ProductVariant } from "@/lib/products";

export type Selections = Record<string, string>;
export type OptionState = "available" | "out_of_stock" | "unavailable";

export function hasVariants(product: Product): boolean {
  return product.attributes.length > 0 && product.variants.some((v) => v.isActive !== false);
}

/**
 * Admin "Out of Stock" on the product itself (stock 0 with inventory tracked)
 * is a master switch: the whole product is sold out, whatever its variants say.
 */
export function isMarkedOutOfStock(product: Product): boolean {
  return (
    !!product.trackInventory &&
    !product.fulfilment?.allowBackorder &&
    product.stockQty !== null &&
    product.stockQty !== undefined &&
    product.stockQty <= 0
  );
}

function inStock(product: Product, v: ProductVariant): boolean {
  if (!product.trackInventory || product.fulfilment?.allowBackorder) return true;
  if (isMarkedOutOfStock(product)) return false;
  return v.stockQty === null || v.stockQty > 0;
}

/** Nothing of this product can be bought right now. */
export function isProductOutOfStock(product: Product): boolean {
  if (isMarkedOutOfStock(product)) return true;
  const active = product.variants.filter((v) => v.isActive !== false);
  if (product.attributes.length === 0 || active.length === 0) return false;
  return active.every((v) => !inStock(product, v));
}

/** The exact variant for a full selection (null if incomplete or not offered). */
export function findVariant(product: Product, sel: Selections): ProductVariant | null {
  if (product.attributes.some((a) => !sel[a.slug])) return null;
  return (
    product.variants.find((v) =>
      product.attributes.every((a) => v.attributes[a.slug] === sel[a.slug]),
    ) ?? null
  );
}

/**
 * Can `value` be chosen for `slug` given the other current selections?
 *   available     — an active, in-stock combination exists
 *   out_of_stock  — combinations exist but are sold out
 *   unavailable   — no active combination with these choices
 */
export function optionState(
  product: Product,
  sel: Selections,
  slug: string,
  value: string,
): OptionState {
  const matches = product.variants.filter(
    (v) =>
      v.isActive !== false &&
      v.attributes[slug] === value &&
      product.attributes.every(
        (a) => a.slug === slug || !sel[a.slug] || v.attributes[a.slug] === sel[a.slug],
      ),
  );
  if (matches.length === 0) return "unavailable";
  return matches.some((v) => inStock(product, v)) ? "available" : "out_of_stock";
}

/**
 * Starting selection on the product page.
 *   • `preset` (from the URL, e.g. ?colour=Black — set by a split listing card)
 *     is applied first when it names a real, active option value
 *   • then any option left with a single possible value is pre-selected
 */
export function initialSelections(product: Product, preset?: Selections): Selections {
  const sel: Selections = {};
  if (preset) {
    for (const a of product.attributes) {
      const wanted = preset[a.slug];
      if (!wanted) continue;
      // Match the stored value, case-insensitively (URLs get lower-cased by people)
      const opt = a.options.find(
        (o) => o.value === wanted || o.value.toLowerCase() === wanted.toLowerCase(),
      );
      if (opt && optionState(product, sel, a.slug, opt.value) !== "unavailable")
        sel[a.slug] = opt.value;
    }
  }
  const active = product.variants.filter((v) => v.isActive !== false);
  for (const a of product.attributes) {
    if (sel[a.slug]) continue;
    const values = new Set(
      active
        .filter((v) =>
          product.attributes.every((b) => !sel[b.slug] || v.attributes[b.slug] === sel[b.slug]),
        )
        .map((v) => v.attributes[a.slug])
        .filter(Boolean),
    );
    if (values.size === 1) sel[a.slug] = [...values][0]!;
  }
  return sel;
}

/** React key for a listing card (split cards share the product id). */
export function cardKey(product: Product): string {
  return product.cardOption ? `${product.id}~${product.cardOption.value}` : product.id;
}

/** Search params that open the product page on a split card's option value. */
export function cardSearch(product: Product): Record<string, string> {
  return product.cardOption ? { [product.cardOption.slug]: product.cardOption.value } : {};
}

/**
 * Listing cards. A product whose admin chose "show variants as separate
 * products" (splitVariantsBy = option slug, e.g. "colour") becomes one card per
 * value of that option — "Lamp – Black", "Lamp – White" — each with that
 * value's photos, lowest price and stock. Everything else is unchanged.
 * The cards still point to the same product; see cardSearch().
 */
export function splitVariantCards(products: Product[]): Product[] {
  return products.flatMap((p) => {
    const slug = p.splitVariantsBy;
    if (!slug || p.cardOption) return [p];
    const attr = p.attributes.find((a) => a.slug === slug);
    const active = p.variants.filter((v) => v.isActive !== false);
    if (!attr || active.length === 0) return [p];
    const cards: Product[] = [];
    for (const opt of attr.options) {
      const own = active.filter((v) => v.attributes[slug] === opt.value);
      if (own.length === 0) continue;
      const cheapest = own.reduce((m, v) => (v.price < m.price ? v : m), own[0]!);
      const label = opt.label || opt.value;
      const urls =
        opt.images && opt.images.length > 0
          ? opt.images
          : (own.find((v) => (v.imageUrls?.length ?? 0) > 0)?.imageUrls ?? []);
      cards.push({
        ...p,
        name: `${p.name} – ${label}`,
        images:
          urls.length > 0
            ? urls.map((url, i) => ({ url, alt: `${p.name} ${label}`, isPrimary: i === 0 }))
            : p.images,
        price: cheapest.price,
        compareAtPrice:
          cheapest.compareAtPrice && cheapest.compareAtPrice > cheapest.price
            ? cheapest.compareAtPrice
            : null,
        discountPercent: null,
        // Only this value's variants → price range, "sold out" and stock are per card
        variants: own,
        cardOption: { slug, value: opt.value, label },
      });
    }
    return cards.length > 0 ? cards : [p];
  });
}

/**
 * After changing one option, drop other choices that no longer form a valid
 * combination (so the shopper never ends up on a non-existent variant).
 */
export function reconcile(product: Product, sel: Selections, changed: string): Selections {
  const next = { ...sel };
  for (const a of product.attributes) {
    if (a.slug === changed || !next[a.slug]) continue;
    if (optionState(product, next, a.slug, next[a.slug]!) === "unavailable") delete next[a.slug];
  }
  return next;
}

/**
 * Photos for the current choice: the exact variant's images, else the images
 * of a selected option value (e.g. the chosen colour), else null (product images).
 * Changing an option without images (e.g. storage) keeps the current photos.
 */
export function selectionImages(
  product: Product,
  variant: ProductVariant | null,
  sel: Selections,
): ProductImage[] | null {
  const toImages = (urls: string[]) =>
    urls.map((url, i) => ({ url, alt: product.name, isPrimary: i === 0 }));
  if (variant?.imageUrls && variant.imageUrls.length > 0) return toImages(variant.imageUrls);
  for (const a of product.attributes) {
    const opt = a.options.find((o) => o.value === sel[a.slug]);
    if (opt?.images && opt.images.length > 0) return toImages(opt.images);
  }
  // A sibling variant with photos that shares the leading choices (attribute
  // order — usually colour first): Black/256GB borrows Black/128GB's photos.
  const chosen = product.attributes.filter((a) => sel[a.slug]);
  for (let k = chosen.length; k >= 1; k--) {
    const prefix = chosen.slice(0, k);
    const sibling = product.variants.find(
      (v) =>
        v.isActive !== false &&
        (v.imageUrls?.length ?? 0) > 0 &&
        prefix.every((a) => v.attributes[a.slug] === sel[a.slug]),
    );
    if (sibling) return toImages(sibling.imageUrls!);
  }
  return null;
}

export function variantLabel(product: Product, variant: ProductVariant): string {
  return product.attributes
    .map(
      (a) =>
        a.options.find((o) => o.value === variant.attributes[a.slug])?.label ??
        variant.attributes[a.slug],
    )
    .filter(Boolean)
    .join(" · ");
}

/**
 * Photo for one option value (e.g. colour "Blue"): the value's own photo,
 * else the first active variant with that value that has photos.
 */
export function optionImage(product: Product, slug: string, value: string): string | undefined {
  const attr = product.attributes.find((a) => a.slug === slug);
  const own = attr?.options.find((o) => o.value === value)?.images?.[0];
  if (own) return own;
  return product.variants.find(
    (v) => v.isActive !== false && v.attributes[slug] === value && (v.imageUrls?.length ?? 0) > 0,
  )?.imageUrls?.[0];
}
