/**
 * WISHLIST STATE — context + hook
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides wishlist state for the entire app via React context.
 * StoreProvider (src/providers/StoreProvider.tsx) mounts WishlistProvider at
 * the root, so any component can call useWishlist() without additional wiring.
 *
 * State is kept in memory only. To persist across page refreshes, swap the
 * useState calls below for a useLocalStorage hook or a server-side session.
 */

import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import type { Product } from "@/lib/products";

// ─── Types ────────────────────────────────────────────────────────────────────

export type WishlistContext = {
  /** All wishlisted products */
  items: Product[];
  /** Number of items in the wishlist */
  count: number;
  /** Add a product to the wishlist (no-op if already present) */
  addItem: (product: Product) => void;
  /** Remove a product from the wishlist */
  removeItem: (productId: string) => void;
  /** Toggle: add if absent, remove if present */
  toggleItem: (product: Product) => void;
  /** true if the product is in the wishlist */
  isWishlisted: (productId: string) => boolean;
  /** Empty the entire wishlist */
  clearWishlist: () => void;
};

// ─── Context ─────────────────────────────────────────────────────────────────

const WishlistCtx = createContext<WishlistContext | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Product[]>([]);

  const addItem = useCallback((product: Product) => {
    setItems((prev) =>
      prev.some((p) => p.id === product.id) ? prev : [...prev, product],
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((p) => p.id !== productId));
  }, []);

  const toggleItem = useCallback((product: Product) => {
    setItems((prev) =>
      prev.some((p) => p.id === product.id)
        ? prev.filter((p) => p.id !== product.id)
        : [...prev, product],
    );
  }, []);

  const isWishlisted = useCallback(
    (productId: string) => items.some((p) => p.id === productId),
    [items],
  );

  const clearWishlist = useCallback(() => setItems([]), []);

  const value: WishlistContext = {
    items,
    count: items.length,
    addItem,
    removeItem,
    toggleItem,
    isWishlisted,
    clearWishlist,
  };

  return <WishlistCtx.Provider value={value}>{children}</WishlistCtx.Provider>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Access wishlist state and actions from any component.
 * Must be used inside <WishlistProvider> (mounted by <StoreProvider>).
 */
export function useWishlist(): WishlistContext {
  const ctx = useContext(WishlistCtx);
  if (!ctx) {
    throw new Error("useWishlist() must be used inside <WishlistProvider>.");
  }
  return ctx;
}
