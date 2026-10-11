/**
 * VARIANT HELPERS — LightMart (client-safe)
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

/** Pre-select attributes that only have one possible value. */
export function initialSelections(product: Product): Selections {
  const sel: Selections = {};
  for (const a of product.attributes) {
    const values = new Set(
      product.variants
        .filter((v) => v.isActive !== false)
        .map((v) => v.attributes[a.slug])
        .filter(Boolean),
    );
    if (values.size === 1) sel[a.slug] = [...values][0]!;
  }
  return sel;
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
