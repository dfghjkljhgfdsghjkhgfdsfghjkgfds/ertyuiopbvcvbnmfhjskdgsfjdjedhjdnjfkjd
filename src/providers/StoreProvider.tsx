/**
 * STORE PROVIDER
 * ─────────────────────────────────────────────────────────────────────────────
 * Single root wrapper that makes store config, catalog meta (categories +
 * brands), cart, and wishlist available everywhere in the component tree.
 * Mount this once in __root.tsx.
 *
 * The root route loader fetches the DB-backed values (getStorefrontBootstrap)
 * and passes them in, so admin changes to settings, categories and brands show
 * up on the storefront. The static config files are only the fallback.
 *
 * To access values in any child component:
 *   const config = useStoreConfig();
 *   const { categories, getBrand } = useCatalog();
 *   const { addItem, totalQty } = useCart();
 *   const { toggleItem, isWishlisted } = useWishlist();
 */

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { storeConfig, type StoreConfig } from "@/config/store";
const defaultLogo = "/images/logoo.png";
import { imgUrl } from "@/lib/image-url";
import { CartProvider } from "@/lib/cart";
import { WishlistProvider } from "@/lib/wishlist";
import type { StorefrontBrand, StorefrontCategory } from "@/lib/storefront-data";

// ─── Store Config Context ─────────────────────────────────────────────────────

const StoreConfigCtx = createContext<StoreConfig>(storeConfig);

/**
 * Access the store configuration from any component.
 *
 * @example
 *   const { name, currencySymbol } = useStoreConfig();
 */
export function useStoreConfig(): StoreConfig {
  return useContext(StoreConfigCtx);
}

/**
 * Logo URL to render — the one uploaded in Admin → Store settings, or the
 * bundled logo when none has been set.
 */
export function useStoreLogo(): string {
  const { logoPath } = useStoreConfig();
  // Logos render at ≤ 64px — don't download the full-size upload
  return logoPath && logoPath !== storeConfig.logoPath && logoPath !== "/logo.svg" && logoPath !== "/images/logo.png" ? imgUrl(logoPath, 320) : defaultLogo;
}

// ─── Catalog Context ──────────────────────────────────────────────────────────

type CatalogValue = {
  categories: StorefrontCategory[];
  brands: StorefrontBrand[];
  getCategory: (slugOrId: string | null | undefined) => StorefrontCategory | undefined;
  getBrand: (id: string | null | undefined) => StorefrontBrand | undefined;
};

function buildCatalog(categories: StorefrontCategory[], brands: StorefrontBrand[]): CatalogValue {
  return {
    categories,
    brands,
    getCategory: (key) =>
      key ? categories.find((c) => c.slug === key || c.id === key) : undefined,
    getBrand: (id) => (id ? brands.find((b) => b.id === id) : undefined),
  };
}

const CatalogCtx = createContext<CatalogValue>(buildCatalog([], []));

/** Categories (with subcategories) and brands from the database. */
export function useCatalog(): CatalogValue {
  return useContext(CatalogCtx);
}

const NO_CATEGORIES: StorefrontCategory[] = [];
const NO_BRANDS: StorefrontBrand[] = [];

// ─── Provider ─────────────────────────────────────────────────────────────────

type StoreProviderProps = {
  children: ReactNode;
  /** Store config — defaults to the static storeConfig from src/config/store.ts. */
  config?: StoreConfig | undefined;
  categories?: StorefrontCategory[] | undefined;
  brands?: StorefrontBrand[] | undefined;
};

export function StoreProvider({
  children,
  config = storeConfig,
  categories = NO_CATEGORIES,
  brands = NO_BRANDS,
}: StoreProviderProps) {
  const catalog = useMemo(() => buildCatalog(categories, brands), [categories, brands]);

  return (
    <StoreConfigCtx.Provider value={config}>
      <CatalogCtx.Provider value={catalog}>
        <CartProvider config={config}>
          <WishlistProvider>{children}</WishlistProvider>
        </CartProvider>
      </CatalogCtx.Provider>
    </StoreConfigCtx.Provider>
  );
}
