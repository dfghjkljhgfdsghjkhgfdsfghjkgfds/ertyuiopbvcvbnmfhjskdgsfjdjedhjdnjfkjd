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
 *     taxAmount      — tax on the subtotal (if pricesIncludeTax = false)
 *     orderTotal     — subtotal − discounts + taxAmount (delivery not included)
 *
 *   Delivery charges depend on the destination and on admin-configured zones,
 *   so they are never computed here: components use useCartQuote()
 *   (src/lib/use-cart-quote.ts), which asks the server.
 *
 * STOCK GUARD
 *   addItem enforces available stock — it will not add more units than
 *   the product/variant stockQty (when trackInventory is true).
 */

import { isAdminBrowserPath } from "@/lib/admin-path";
import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import type { Product, ProductVariant } from "@/lib/products";
import { storeConfig as defaultStoreConfig, type StoreConfig } from "@/config/store";
import { getStorefrontProductsByIds } from "@/lib/storefront-data";
import { getDiscountPercent } from "@/lib/products";
import { useAuth } from "@/providers/AuthProvider";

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
  /** Tax payable when pricesIncludeTax === false. 0 when taxes are included. */
  taxAmount: number;
  /** Goods total payable before delivery: subtotal − discounts + taxAmount */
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

  /** Selection for checkout (Daraz-style checkboxes). New items start selected. */
  selectedItems: CartItem[];
  /** Totals for the selected items only */
  selectedTotals: CartTotals & { totalQty: number };
  isSelected: (productId: string, variantId?: string | null) => boolean;
  toggleSelected: (productId: string, variantId?: string | null) => void;
  setAllSelected: (selected: boolean) => void;
  /** Select just this line (used by "Buy now") */
  selectOnly: (productId: string, variantId?: string | null) => void;
  /** Remove every selected line (after a successful order) */
  removeSelected: () => void;

  /** false until the saved cart has been restored (don't show "empty" yet) */
  hydrated: boolean;

  /** true when the cart drawer/sheet is visible */
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
};

// ─── Storage key ─────────────────────────────────────────────────────────────

const STORAGE_KEY = "lm_cart_v1";
/** Line keys that are NOT selected (so new items are selected by default) */
const UNSELECTED_KEY = "lm_cart_unselected_v1";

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
  if (variant && variant.isActive === false) return 0;

  // Get safe values with defaults
  const trackInventory = product.trackInventory ?? true;
  const allowBackorder = product.fulfilment?.allowBackorder ?? false;

  if (!trackInventory || allowBackorder) return null;
  if (product.stockQty !== null && product.stockQty !== undefined && product.stockQty <= 0)
    return 0;
  return variant ? variant.stockQty : product.stockQty;
}

/** Compute all totals from the items array + store config. */
function computeTotals(
  items: CartItem[],
  storeConfig: Pick<StoreConfig, "tax">,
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
        const fakeCompare = Math.round((price / (1 - pct / 100)) * 100) / 100;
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

  // Tax (only added on top when prices do NOT include tax; applied on discounted amount)
  let taxAmount = 0;
  if (!storeConfig.tax.pricesIncludeTax && storeConfig.tax.defaultRate !== null) {
    taxAmount = Math.round(discountedSubtotal * storeConfig.tax.defaultRate * 100) / 100;
  }

  const orderTotal = discountedSubtotal + taxAmount;

  return { subtotal, discountTotal, taxAmount, orderTotal, totalQty };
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
  const { user, authResolved } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  // Latest items, so addItem/removeSelected can report & persist synchronously.
  const itemsRef = useRef<CartItem[]>([]);
  itemsRef.current = items;
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [unselected, setUnselected] = useState<Set<string>>(() => new Set());
  const unselectedRef = useRef(unselected);
  unselectedRef.current = unselected;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(UNSELECTED_KEY);
      if (raw) setUnselected(new Set(JSON.parse(raw) as string[]));
    } catch {
      // ignore
    }
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try {
      // Only remember keys that are still in the cart
      const keys = new Set(items.map((i) => lineKey(i.product.id, i.variant?.id)));
      localStorage.setItem(
        UNSELECTED_KEY,
        JSON.stringify([...unselected].filter((k) => keys.has(k))),
      );
    } catch {
      // ignore
    }
  }, [unselected, items, hydrated]);

  // ── Restore from localStorage once auth state is known ────────────────────
  // Products are re-fetched from the server so prices, stock and admin-created
  // products are current (the static catalogue doesn't know about DB products).
  // Guests cannot hold or view priced basket items.
  useEffect(() => {
    // The admin panel never shows the cart — don't fetch products for it there.
    if (isAdminBrowserPath(window.location.pathname)) return;
    if (!authResolved) return;
    if (!user) {
      itemsRef.current = [];
      setItems([]);
      setHydrated(true);
      return;
    }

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
          if (!product || !product.isPublished || product.priceHidden) continue;

          let variant: ProductVariant | null = null;
          if (s.variantId) {
            variant = product.variants.find((v) => v.id === s.variantId) ?? null;
            if (!variant || variant.isActive === false) continue;
          }

          // Re-validate stock
          const stock = maxStock(product, variant);
          const qty = stock !== null ? Math.min(s.quantity, stock) : s.quantity;
          if (qty <= 0) continue;

          restored.push({ product, variant, quantity: qty });
        }
        itemsRef.current = restored;
        setItems(restored);
        setHydrated(true);
      })
      .catch(() => {
        // Server unreachable: leave `hydrated` false so the saved cart in
        // localStorage isn't overwritten — it is restored on the next load.
      });
  }, [authResolved, user]);

  // ── Persist whenever items change (after hydration, for signed-in users) ──
  useEffect(() => {
    if (!hydrated || !user) return;
    saveCart(items);
  }, [items, hydrated, user]);

  // ── addItem ───────────────────────────────────────────────────────────────

  const addItem = useCallback(
    (
      product: Product,
      variant: ProductVariant | null = null,
      qty = 1,
    ): "ok" | "out_of_stock" | "max_reached" => {
      if (!user || product.priceHidden) return "out_of_stock";
      const stock = maxStock(product, variant);

      // Pre-flight: is anything available?
      if (stock !== null && stock <= 0) return "out_of_stock";

      const key = lineKey(product.id, variant?.id);
      const prev = itemsRef.current;
      const existing = prev.find((i) => lineKey(i.product.id, i.variant?.id) === key);
      const currentQty = existing?.quantity ?? 0;
      const clamped = stock !== null ? Math.min(currentQty + qty, stock) : currentQty + qty;
      if (clamped <= currentQty) return "max_reached";

      const next = existing
        ? prev.map((i) =>
            lineKey(i.product.id, i.variant?.id) === key ? { ...i, quantity: clamped } : i,
          )
        : [...prev, { product, variant, quantity: clamped }];
      itemsRef.current = next;
      setItems(next);
      saveCart(next);
      // Adding (again) selects the line for checkout
      setUnselected((u) => {
        if (!u.has(key)) return u;
        const n = new Set(u);
        n.delete(key);
        return n;
      });
      return "ok";
    },
    [user],
  );

  // ── removeItem ────────────────────────────────────────────────────────────

  const removeItem = useCallback((productId: string, variantId?: string | null) => {
    const key = lineKey(productId, variantId);
    const next = itemsRef.current.filter((i) => lineKey(i.product.id, i.variant?.id) !== key);
    itemsRef.current = next;
    setItems(next);
    saveCart(next);
  }, []);

  // ── updateQty ─────────────────────────────────────────────────────────────

  const updateQty = useCallback(
    (productId: string, variantId: string | null | undefined, qty: number) => {
      const key = lineKey(productId, variantId);
      const next =
        qty <= 0
          ? itemsRef.current.filter((i) => lineKey(i.product.id, i.variant?.id) !== key)
          : itemsRef.current.map((i) => {
              if (lineKey(i.product.id, i.variant?.id) !== key) return i;
              const stock = maxStock(i.product, i.variant);
              const clamped = stock !== null ? Math.min(qty, stock) : qty;
              return { ...i, quantity: clamped };
            });
      itemsRef.current = next;
      setItems(next);
      saveCart(next);
    },
    [],
  );

  const clearCart = useCallback(() => {
    itemsRef.current = [];
    setItems([]);
    setUnselected(new Set());
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(UNSELECTED_KEY);
      } catch {
        // ignore storage errors
      }
    }
  }, []);
  const isSelected = useCallback(
    (productId: string, variantId?: string | null) =>
      !unselected.has(lineKey(productId, variantId)),
    [unselected],
  );
  const toggleSelected = useCallback((productId: string, variantId?: string | null) => {
    const key = lineKey(productId, variantId);
    setUnselected((u) => {
      const n = new Set(u);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  }, []);
  const setAllSelected = useCallback((selected: boolean) => {
    setUnselected(
      selected
        ? new Set()
        : new Set(itemsRef.current.map((i) => lineKey(i.product.id, i.variant?.id))),
    );
  }, []);
  const selectOnly = useCallback((productId: string, variantId?: string | null) => {
    const keep = lineKey(productId, variantId);
    setUnselected(
      new Set(
        itemsRef.current.map((i) => lineKey(i.product.id, i.variant?.id)).filter((k) => k !== keep),
      ),
    );
  }, []);
  const removeSelected = useCallback(() => {
    const next = itemsRef.current.filter((i) =>
      unselectedRef.current.has(lineKey(i.product.id, i.variant?.id)),
    );
    itemsRef.current = next;
    setItems(next);
    if (next.length === 0) {
      setUnselected(new Set());
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(UNSELECTED_KEY);
        } catch {
          // ignore storage errors
        }
      }
    } else {
      saveCart(next);
      if (typeof window !== "undefined") {
        try {
          const keys = new Set(next.map((i) => lineKey(i.product.id, i.variant?.id)));
          localStorage.setItem(
            UNSELECTED_KEY,
            JSON.stringify([...unselectedRef.current].filter((k) => keys.has(k))),
          );
        } catch {
          // ignore storage errors
        }
      }
    }
  }, []);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  // ── Computed totals ───────────────────────────────────────────────────────

  const totals = computeTotals(items, config);
  const selectedItems = items.filter((i) => !unselected.has(lineKey(i.product.id, i.variant?.id)));
  const selectedTotals = computeTotals(selectedItems, config);

  const value: CartContext = {
    items,
    ...totals,
    addItem,
    removeItem,
    updateQty,
    clearCart,
    selectedItems,
    selectedTotals,
    isSelected,
    toggleSelected,
    setAllSelected,
    selectOnly,
    removeSelected,
    hydrated,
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
