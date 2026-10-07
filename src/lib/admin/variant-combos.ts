/**
 * Variant combination helpers for the admin product form (client-safe, tested).
 */

import type { AttributeValues, VariantRow } from "@/lib/admin/product-schema";

export const comboKey = (attrs: AttributeValues[], a: Record<string, string>) =>
  attrs.map((x) => a[x.name] ?? "").join("¦");

/** Every combination of the option values, in option/value order. */
export function combinations(attrs: AttributeValues[]): Record<string, string>[] {
  return attrs.reduce<Record<string, string>[]>(
    (acc, attr) =>
      acc.flatMap((combo) => attr.values.map((o) => ({ ...combo, [attr.name]: o.label }))),
    [{}],
  );
}

/** Options that are complete enough to build combinations from. */
export const usableOptions = (attrs: AttributeValues[]) =>
  attrs.every((a) => a.name.trim() && a.values.length > 0) ? attrs : null;

/**
 * Fill in combinations and keep rows grouped by option order (Pink 12w, Pink
 * 14w, Pink 15w, White 12w…).
 * - Rows missing a value for an option get its first value (adding "Watt" to
 *   existing colour rows makes them "… / 12w").
 * - `include` decides which missing combinations are created: all of them
 *   (Generate) or only those using newly added values — combinations the admin
 *   deleted on purpose are not brought back.
 * - New rows copy price, MRP and low-stock alert from the closest existing row
 *   (same colour first), never SKU or stock.
 */
export function fillCombinations(
  attrs: AttributeValues[],
  rows: VariantRow[],
  include: (combo: Record<string, string>) => boolean,
  fallbackPrice: number,
  fallbackCompare: number | null,
): VariantRow[] {
  const normalised = rows.map((v) => {
    const attributes = { ...v.attributes };
    for (const a of attrs) {
      if (!a.values.some((x) => x.label === attributes[a.name]))
        attributes[a.name] = a.values[0]!.label;
    }
    return { ...v, attributes };
  });
  const byKey = new Map<string, VariantRow>();
  for (const v of normalised) {
    const k = comboKey(attrs, v.attributes);
    if (!byKey.has(k)) byKey.set(k, v);
  }
  const template = (combo: Record<string, string>) => {
    let best: VariantRow | null = null;
    let bestScore = 0;
    for (const v of byKey.values()) {
      const score = attrs.reduce(
        (sum, a, i) => sum + (v.attributes[a.name] === combo[a.name] ? 2 ** (attrs.length - i) : 0),
        0,
      );
      if (score > bestScore) [best, bestScore] = [v, score];
    }
    return best as VariantRow | null;
  };
  const out: VariantRow[] = [];
  for (const combo of combinations(attrs)) {
    const have = byKey.get(comboKey(attrs, combo));
    if (have) out.push(have);
    else if (include(combo)) {
      const t = template(combo);
      out.push({
        attributes: combo,
        sku: null,
        barcode: null,
        price: t?.price ?? fallbackPrice,
        compareAtPrice: t ? t.compareAtPrice : fallbackCompare,
        stockQty: null,
        lowStockThreshold: t?.lowStockThreshold ?? null,
        weightKg: t?.weightKg ?? null,
        isActive: true,
        imageUrls: [],
      });
    }
  }
  return out;
}
