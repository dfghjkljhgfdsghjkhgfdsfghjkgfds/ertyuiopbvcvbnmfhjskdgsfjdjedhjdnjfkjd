/**
 * CART STATE — context + hook
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides full cart state for the entire app via React context.
 * StoreProvider (src/providers/StoreProvider.tsx) mounts CartProvider at
 * the root, so any component can call useCart() without additional wiring.
 *
 * PERSISTENCE
 *   Cart is saved to localStorage under the key "lm_cart_v1".
 *   On mount the provider restores the last saved cart from localStorage so
 *   the cart survives page refreshes and navigation.
 *   When a backend auth system is added, upgrade this to sync the cart with
 *   the user's server-side cart on login.
 *
 * TOTALS
 *   The provider computes all order totals so components never duplicate logic:
 *     subtotal       — sum of line prices × qty (before any deductions)
 *     discountTotal  — total savings (compareAtPrice - price) across all lines
 *     shippingCost   — 0 if above freeShippingThreshold, else defaultShippingCost
 *     taxAmount      — tax on the subtotal (if pricesIncludeTax = false)
 *     orderTotal     — subtotal + shippingCost + taxAmount
 *
 * STOCK GUARD
 *   addItem enforces available stock — it will not add more units than
 *   the product/variant stockQty (when trackInventory is true).
 */

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import type { Product, ProductVariant } from "@/lib/products";
import { storeConfig as defaultStoreConfig, type StoreConfig } from "@/config/store";
import { getStorefrontProductsByIds } from "@/lib/storefront-data";
import { getDiscountPercent } from "@/lib/products";

// ─── Types ────────────────────────────────────────────────────────────────────

export type CartItem = {
  product: Product;
  variant: ProductVariant | null;
  quantity: number;
};

export type CartTotals = {
  /** Sum of (effective line price × qty) */
  subtotal: number;
  /** Total savings from compare-at prices across all lines */
  discountTotal: number;
  /** Shipping fee (0 when free shipping threshold is met or free shipping configured) */
  shippingCost: number;
  /** Tax payable when pricesIncludeTax === false. 0 when taxes are included. */
  taxAmount: number;
  /** Final amount payable: subtotal + shippingCost + taxAmount */
  orderTotal: number;
};

export type CartContext = CartTotals & {
  items: CartItem[];
  /** Total number of individual units across all line items */
  totalQty: number;

  /** Add a product (and optional variant) to the cart, or increment qty.
   *  Respects stockQty — will not exceed available inventory.
   *  Returns "ok" | "out_of_stock" | "max_reached" */
  addItem: (
    product: Product,
    variant?: ProductVariant | null,
    qty?: number,
  ) => "ok" | "out_of_stock" | "max_reached";

  /** Remove a line item entirely */
  removeItem: (productId: string, variantId?: string | null) => void;

  /** Update the quantity of a specific line item.
   *  qty ≤ 0 removes the item; qty is capped at available stock. */
  updateQty: (productId: string, variantId: string | null | undefined, qty: number) => void;

  /** Empty the cart */
  clearCart: () => void;

  /** true when the cart drawer/sheet is visible */
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
};

// ─── Storage key ─────────────────────────────────────────────────────────────

const STORAGE_KEY = "lm_cart_v1";

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Stable line-item key: "productId::variantId" or just "productId". */
function lineKey(productId: string, variantId?: string | null): string {
  return variantId ? `${productId}::${variantId}` : productId;
}

/** Resolve the effective selling price for a cart item. */
function linePrice(item: Omit<CartItem, "quantity">): number {
  return item.variant?.price ?? item.product.price;
}

/** Maximum addable qty for a product/variant (null = unlimited). */
function maxStock(product: Product, variant: ProductVariant | null): number | null {
  if (!product.trackInventory) return null;
  const stock = variant?.stockQty ?? product.stockQty;
  return stock;
}

/** Compute all totals from the items array + store config. */
function computeTotals(
  items: CartItem[],
  storeConfig: Pick<StoreConfig, "shipping" | "tax">,
): CartTotals & { totalQty: number } {
  let subtotal = 0; // original (pre-discount) price total
  let discountTotal = 0;
  let totalQty = 0;

  for (const item of items) {
    const price = linePrice(item);
    const compare = item.variant?.compareAtPrice ?? item.product.compareAtPrice;
    totalQty += item.quantity;

    if (compare !== null && compare > price) {
      // Use compareAtPrice as the original price
      subtotal += compare * item.quantity;
      discountTotal += (compare - price) * item.quantity;
    } else {
      // Use getDiscountPercent for products without compareAtPrice but with discountPercent
      const pct = getDiscountPercent(item.product);
      if (pct > 0) {
        const fakeCompare = Math.round(price / (1 - pct / 100));
        subtotal += fakeCompare * item.quantity;
        discountTotal += (fakeCompare - price) * item.quantity;
      } else {
        // No discount — original price equals selling price
        subtotal += price * item.quantity;
      }
    }
  }

  // Actual cost after discounts
  const discountedSubtotal = subtotal - discountTotal;

  // Shipping (threshold check uses the discounted amount customers actually pay)
  let shippingCost = 0;
  const freeThreshold = storeConfig.shipping.freeShippingThreshold;
  const defaultShip = storeConfig.shipping.defaultShippingCost;
  if (items.length > 0) {
    if (freeThreshold !== null && discountedSubtotal >= freeThreshold) {
      shippingCost = 0;
    } else if (defaultShip !== null) {
      shippingCost = defaultShip;
    }
    // If both are null, shipping is shown as "TBD" — cost stays 0 for total calc
  }

  // Tax (only added on top when prices do NOT include tax; applied on discounted amount)
  let taxAmount = 0;
  if (!storeConfig.tax.pricesIncludeTax && storeConfig.tax.defaultRate !== null) {
    taxAmount = Math.round(discountedSubtotal * storeConfig.tax.defaultRate);
  }

  // Total = subtotal - discount + shipping + tax
  const orderTotal = discountedSubtotal + shippingCost + taxAmount;

  return { subtotal, discountTotal, shippingCost, taxAmount, orderTotal, totalQty };
}

// ─── Persistence helpers ──────────────────────────────────────────────────────

/**
 * Serialize cart items to localStorage.
 * We store minimal data — only product.id, variant.id (if any), and quantity.
 * On restore we look up the full Product object from the product catalogue.
 */
type SerializedItem = {
  productId: string;
  variantId: string | null;
  quantity: number;
};

function saveCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    const data: SerializedItem[] = items.map((i) => ({
      productId: i.product.id,
      variantId: i.variant?.id ?? null,
      quantity: i.quantity,
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // localStorage may be unavailable (private browsing, storage full)
  }
}

function loadCart(): SerializedItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SerializedItem[];
  } catch {
    return [];
  }
}

// ─── Context ─────────────────────────────────────────────────────────────────

const CartCtx = createContext<CartContext | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function CartProvider({
  children,
  config = defaultStoreConfig,
}: {
  children: ReactNode;
  config?: StoreConfig | undefined;
}) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // ── Restore from localStorage on first mount ──────────────────────────────
  // Products are re-fetched from the server so prices, stock and admin-created
  // products are current (the static catalogue doesn't know about DB products).
  useEffect(() => {
    // The admin panel never shows the cart — don't fetch products for it there.
    if (window.location.pathname.startsWith("/admin")) return;
    const saved = loadCart();
    if (saved.length === 0) {
      setHydrated(true);
      return;
    }

    const ids = [...new Set(saved.map((s) => s.productId))];
    getStorefrontProductsByIds({ data: ids })
      .then((products) => {
        const byId = new Map(products.map((p) => [p.id, p as Product]));
        const restored: CartItem[] = [];
        for (const s of saved) {
          const product = byId.get(s.productId);
          if (!product || !product.isPublished) continue;

          let variant: ProductVariant | null = null;
          if (s.variantId) {
            variant = product.variants.find((v) => v.id === s.variantId) ?? null;
            if (!variant) continue;
          }

          // Re-validate stock
          const stock = maxStock(product, variant);
          const qty = stock !== null ? Math.min(s.quantity, stock) : s.quantity;
          if (qty <= 0) continue;

          restored.push({ product, variant, quantity: qty });
        }
        setItems(restored);
        setHydrated(true);
      })
      .catch(() => {
        // Server unreachable: leave `hydrated` false so the saved cart in
        // localStorage isn't overwritten — it is restored on the next load.
      });
  }, []);

  // ── Persist whenever items change (after hydration) ───────────────────────
  useEffect(() => {
    if (!hydrated) return;
    saveCart(items);
  }, [items, hydrated]);

  // ── addItem ───────────────────────────────────────────────────────────────

  const addItem = useCallback(
    (
      product: Product,
      variant: ProductVariant | null = null,
      qty = 1,
    ): "ok" | "out_of_stock" | "max_reached" => {
      const stock = maxStock(product, variant);

      // Pre-flight: is anything available?
      if (stock !== null && stock <= 0) return "out_of_stock";

      let result: "ok" | "out_of_stock" | "max_reached" = "ok";

      setItems((prev) => {
        const key = lineKey(product.id, variant?.id);
        const existing = prev.find((i) => lineKey(i.product.id, i.variant?.id) === key);
        const currentQty = existing?.quantity ?? 0;
        const desired = currentQty + qty;

        if (stock !== null && currentQty >= stock) {
          result = "max_reached";
          return prev;
        }

        const clamped = stock !== null ? Math.min(desired, stock) : desired;
        if (clamped <= currentQty) {
          result = "max_reached";
          return prev;
        }

        if (existing) {
          return prev.map((i) =>
            lineKey(i.product.id, i.variant?.id) === key ? { ...i, quantity: clamped } : i,
          );
        }
        return [...prev, { product, variant, quantity: clamped }];
      });

      return result;
    },
    [],
  );

  // ── removeItem ────────────────────────────────────────────────────────────

  const removeItem = useCallback((productId: string, variantId?: string | null) => {
    const key = lineKey(productId, variantId);
    setItems((prev) => prev.filter((i) => lineKey(i.product.id, i.variant?.id) !== key));
  }, []);

  // ── updateQty ─────────────────────────────────────────────────────────────

  const updateQty = useCallback(
    (productId: string, variantId: string | null | undefined, qty: number) => {
      const key = lineKey(productId, variantId);
      setItems((prev) => {
        if (qty <= 0) {
          return prev.filter((i) => lineKey(i.product.id, i.variant?.id) !== key);
        }
        return prev.map((i) => {
          if (lineKey(i.product.id, i.variant?.id) !== key) return i;
          const stock = maxStock(i.product, i.variant);
          const clamped = stock !== null ? Math.min(qty, stock) : qty;
          return { ...i, quantity: clamped };
        });
      });
    },
    [],
  );

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  // ── Computed totals ───────────────────────────────────────────────────────

  const totals = computeTotals(items, config);

  const value: CartContext = {
    items,
    ...totals,
    addItem,
    removeItem,
    updateQty,
    clearCart,
    isOpen,
    openCart,
    closeCart,
  };

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Access cart state and actions from any component.
 * Must be used inside <CartProvider> (mounted by <StoreProvider>).
 */
export function useCart(): CartContext {
  const ctx = useContext(CartCtx);
  if (!ctx) throw new Error("useCart() must be used inside <CartProvider>.");
  return ctx;
}
