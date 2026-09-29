/**
 * STORE PROVIDER
 * ─────────────────────────────────────────────────────────────────────────────
 * Single root wrapper that makes store config, cart, and wishlist available
 * everywhere in the component tree. Mount this once in __root.tsx.
 *
 * Usage:
 *   <StoreProvider>
 *     <App />
 *   </StoreProvider>
 *
 * To access values in any child component:
 *   const config = useStoreConfig();
 *   const { addItem, totalQty } = useCart();
 *   const { toggleItem, isWishlisted } = useWishlist();
 */

import { createContext, useContext, type ReactNode } from "react";
import { storeConfig, type StoreConfig } from "@/config/store";
import { CartProvider } from "@/lib/cart";
import { WishlistProvider } from "@/lib/wishlist";

// ─── Store Config Context ─────────────────────────────────────────────────────

const StoreConfigCtx = createContext<StoreConfig>(storeConfig);

/**
 * Access the store configuration from any component.
 * Returns the storeConfig object from src/config/store.ts.
 *
 * @example
 *   const { name, currencySymbol } = useStoreConfig();
 */
export function useStoreConfig(): StoreConfig {
  return useContext(StoreConfigCtx);
}

// ─── Provider ─────────────────────────────────────────────────────────────────

type StoreProviderProps = {
  children: ReactNode;
  /**
   * Optionally override the store config (useful for testing or white-labelling
   * multiple stores from a single codebase). Defaults to the exported
   * storeConfig from src/config/store.ts.
   */
  config?: StoreConfig;
};

export function StoreProvider({ children, config = storeConfig }: StoreProviderProps) {
  return (
    <StoreConfigCtx.Provider value={config}>
      <CartProvider>
        <WishlistProvider>
          {children}
        </WishlistProvider>
      </CartProvider>
    </StoreConfigCtx.Provider>
  );
}
