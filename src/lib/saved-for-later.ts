/**
 * SAVED FOR LATER — ADS Wholesaler (client)
 * Cart lines the shopper parked with "Save for later", kept in localStorage.
 * Products are refreshed from the server on load so prices/stock stay current.
 */

import * as React from "react";
import { getStorefrontProductsByIds } from "@/lib/storefront-data";
import type { Product, ProductVariant } from "@/lib/products";

export type SavedItem = { product: Product; variant: ProductVariant | null };

const KEY = "lm_saved_for_later";
type Stored = { productId: string; variantId: string | null };

function read(): Stored[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Stored[];
  } catch {
    return [];
  }
}

export function useSavedForLater() {
  const [items, setItems] = React.useState<SavedItem[]>([]);

  React.useEffect(() => {
    const stored = read();
    if (stored.length === 0) return;
    getStorefrontProductsByIds({ data: [...new Set(stored.map((s) => s.productId))] })
      .then((products) => {
        const byId = new Map(products.map((p) => [p.id, p as Product]));
        setItems(
          stored.flatMap((s) => {
            const product = byId.get(s.productId);
            if (!product) return [];
            const variant = s.variantId
              ? (product.variants.find((v) => v.id === s.variantId) ?? null)
              : null;
            if (s.variantId && !variant) return [];
            return [{ product, variant }];
          }),
        );
      })
      .catch(() => {
        // keep storage as-is; try again next visit
      });
  }, []);

  const persist = (next: SavedItem[]) => {
    setItems(next);
    localStorage.setItem(
      KEY,
      JSON.stringify(
        next.map((i) => ({ productId: i.product.id, variantId: i.variant?.id ?? null })),
      ),
    );
  };

  const same = (a: SavedItem, productId: string, variantId: string | null | undefined) =>
    a.product.id === productId && (a.variant?.id ?? null) === (variantId ?? null);

  return {
    items,
    save: (item: SavedItem) =>
      persist([item, ...items.filter((i) => !same(i, item.product.id, item.variant?.id))]),
    remove: (productId: string, variantId: string | null | undefined) =>
      persist(items.filter((i) => !same(i, productId, variantId))),
  };
}
