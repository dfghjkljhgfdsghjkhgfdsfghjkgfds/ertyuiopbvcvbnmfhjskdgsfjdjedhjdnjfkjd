# LightMart — Architecture Guide

> This document explains how the project is structured for reuse across multiple stores.
> Read this before making changes to core components or data models.

---

## Overview

LightMart is built on a **configuration-driven template** pattern. Every
store-specific value (name, logo, currency, categories, banners, products) lives
in dedicated config/data files. UI components read those values through React
context — they contain zero hard-coded brand strings or currency symbols.

To deploy the same codebase for a different store, you change config and data
files only. You do not touch components.

---

## Tech Stack

| Layer         | Technology                                |
| ------------- | ----------------------------------------- |
| Framework     | React 19                                  |
| Routing + SSR | TanStack Router + TanStack Start          |
| Styling       | Tailwind CSS v4 (custom design tokens)    |
| State         | React Context (no external state library) |
| Data fetching | TanStack Query (wired, ready for API use) |
| Build         | Vite 8 + Bun                              |
| Type checking | TypeScript 5                              |
| UI primitives | Radix UI + shadcn/ui components           |

---

## Directory Structure

```
src/
├── config/                  ← STORE-SPECIFIC CONFIGURATION (change per store)
│   ├── store.ts             ← Brand, currency, locale, shipping, tax, display
│   ├── categories.ts        ← Category + subcategory tree
│   └── banners.ts           ← Hero banners, promo strips, featured sections
│
├── lib/                     ← SHARED LOGIC
│   ├── products.ts          ← Product type + catalogue data + lookup helpers
│   ├── cart.ts              ← Cart state: CartItem type, CartProvider, useCart()
│   ├── wishlist.ts          ← Wishlist state: WishlistProvider, useWishlist()
│   └── utils.ts             ← cn() class-merge utility
│
├── providers/
│   └── StoreProvider.tsx    ← Root context wrapper: config + cart + wishlist
│
├── components/
│   └── shop/                ← Reusable UI components (read from context, no hard-coding)
│       ├── ProductCard.tsx  ← Product grid card
│       ├── DesktopNav.tsx   ← Desktop header nav
│       ├── BottomNav.tsx    ← Mobile bottom tab bar
│       └── PageHeader.tsx   ← Mobile inner-page header with back button
│
├── routes/                  ← TanStack file-based routes
│   ├── __root.tsx           ← Root layout: mounts StoreProvider, nav, Outlet
│   ├── index.tsx            ← Homepage: hero, categories, top products
│   ├── shop.tsx             ← Product listing with category filters
│   ├── product.$id.tsx      ← Product detail page
│   ├── pages.tsx            ← Wishlist page
│   ├── notifications.tsx    ← Notifications page
│   └── settings.tsx         ← Account settings page
│
└── assets/                  ← Static images (replace per store)
```

---

## Configuration Files

### `src/config/store.ts`

The **single source of truth** for all brand and business settings.

```ts
export const storeConfig: StoreConfig = {
  name: "Light Mart",
  tagline: "...",
  currencyCode: "NPR",
  currencySymbol: "Rs.",
  currencyPosition: "prefix",
  locale: "en-NP",
  contact: { email: null, phone: null, address: null },
  social: { facebook: null, instagram: null, ... },
  shipping: { freeShippingThreshold: null, defaultShippingCost: null },
  tax: { pricesIncludeTax: true, defaultRate: null },
  display: { productsPerPage: 20, relatedProductsCount: 4, lowStockThreshold: 5 },
};
```

`null` fields are placeholders — components must handle `null` gracefully
(hide the UI element or show a fallback). This prevents crashes when a new
store hasn't configured every field yet.

**Helper:** `formatPrice(amount, config)` formats a number using the store's
locale, symbol, and position. Import it from `@/config/store`.

### `src/config/categories.ts`

Defines the full category tree used in navigation, filter pills, and routing.

```ts
export const categories: Category[] = [
  {
    slug: "lighting",         // used in URL: /shop?cat=lighting
    label: "Lighting",
    icon: "lightbulb",        // mapped to Lucide icon in index.tsx
    subcategories: [
      { slug: "led-bulbs", label: "LED Bulbs" },
      ...
    ],
  },
  ...
];
```

**Icon keys** are typed as `CategoryIconKey`. The component that renders
category grids (`routes/index.tsx`) maintains the `icon key → LucideIcon`
mapping — update both when adding a new category icon.

### `src/config/banners.ts`

Controls all promotional content: hero carousel slides, promo strip items,
and featured product sections.

```ts
export const heroBanners: HeroBanner[]; // carousel slides
export const promoBanners: PromoBanner[]; // selling-point strip
export const featuredSections: FeaturedSection[]; // product section config
```

`FeaturedSection.strategy` supports: `"manual"` | `"category"` | `"newest"` |
`"best-selling"` | `"on-sale"` — the section component resolves products
accordingly using helpers from `lib/products.ts`.

---

## Data Model

### `Product` (`src/lib/products.ts`)

The full product type supports the complete WooCommerce-style feature set.
Key fields:

| Field            | Type                 | Purpose                              |
| ---------------- | -------------------- | ------------------------------------ |
| `id`             | `string`             | URL slug, used in `/product/:id`     |
| `categorySlug`   | `string`             | Must match a slug in `categories.ts` |
| `price`          | `number`             | Selling price in store currency      |
| `compareAtPrice` | `number \| null`     | Crossed-out "was" price              |
| `images`         | `ProductImage[]`     | One must have `isPrimary: true`      |
| `attributes`     | `ProductAttribute[]` | e.g. Wattage, Colour                 |
| `variants`       | `ProductVariant[]`   | Specific attribute combinations      |
| `stockQty`       | `number \| null`     | `null` = not tracked                 |
| `isPublished`    | `boolean`            | `false` = hidden draft               |
| `isFeatured`     | `boolean`            | Pinned to featured sections          |

**Lookup helpers exported:**

- `getProduct(id)` — by id
- `getPublishedProducts()` — all visible
- `getProductsByCategory(slug)` — filtered
- `getFeaturedProducts(limit?)` — featured
- `getBestSellingProducts(limit?)` — sorted by soldCount
- `getNewestProducts(limit?)` — sorted by createdAt
- `getOnSaleProducts(limit?)` — compareAtPrice > price
- `getRelatedProducts(product, limit?)` — same category, different id
- `getPrimaryImage(product)` — primary image URL
- `getDiscountPercent(product)` — calculated or explicit %

---

## State Management

All app-wide state runs through React context. No Redux, Zustand, or other
external state library is required.

### `StoreProvider` tree

```
<StoreProvider>              ← src/providers/StoreProvider.tsx
  <CartProvider>             ← src/lib/cart.ts
    <WishlistProvider>       ← src/lib/wishlist.ts
      {children}
    </WishlistProvider>
  </CartProvider>
</StoreProvider>
```

Mounted once in `__root.tsx` wrapping the entire app body.

### Hooks

| Hook               | Import from                 | Returns                                               |
| ------------------ | --------------------------- | ----------------------------------------------------- |
| `useStoreConfig()` | `@/providers/StoreProvider` | Full `StoreConfig` object                             |
| `useCart()`        | `@/lib/cart`                | `CartContext` (items, totalQty, subtotal, addItem, …) |
| `useWishlist()`    | `@/lib/wishlist`            | `WishlistContext` (items, count, toggleItem, …)       |

---

## Adding a New Store

To deploy this template for a different business:

1. **`src/config/store.ts`** — update all brand fields, currency, locale.
2. **`src/config/categories.ts`** — replace the category tree.
3. **`src/config/banners.ts`** — replace hero images and promotional content.
4. **`src/lib/products.ts`** — replace `products[]` with the new store's
   catalogue, or wire the lookup helpers to an API/database.
5. **`src/assets/logo.png`** — replace with the new logo.
6. **`src/styles.css`** — update the `--primary`, `--brand-green`, and other
   colour tokens to match the new brand palette.
7. (Optional) **`src/providers/StoreProvider.tsx`** — pass a different config
   object via the `config` prop to support multiple stores from one build.

No component files need to change.

---

## Routing

TanStack Router uses **file-based routing**. Route files live in `src/routes/`.
The generated `src/routeTree.gen.ts` is auto-updated by the Vite plugin — do
not edit it manually.

| Route            | File                | Notes                                               |
| ---------------- | ------------------- | --------------------------------------------------- |
| `/`              | `index.tsx`         | Homepage                                            |
| `/shop`          | `shop.tsx`          | Search param: `?cat=<slug>`                         |
| `/product/:id`   | `product.$id.tsx`   | Loader throws `notFound()` for missing ids          |
| `/pages`         | `pages.tsx`         | Wishlist (currently named "pages" in the file tree) |
| `/notifications` | `notifications.tsx` |                                                     |
| `/settings`      | `settings.tsx`      |                                                     |

---

## Planned Features (not yet implemented)

The architecture is ready to support all of these without structural changes:

- **Cart drawer / sheet** — `useCart().isOpen` + `openCart()`/`closeCart()` already wired
- **Checkout flow** — new route `/checkout`, reads from `useCart()`
- **Order management** — new routes under `/account/orders`
- **Authentication** — add `AuthProvider` alongside `StoreProvider`
- **Search** — `useSearch()` in `shop.tsx` already accepts `?cat=` param; extend with `?q=`
- **Product filtering & sorting** — extend `shop.tsx` search schema
- **Reviews** — add `reviews` array to `Product` type
- **Admin dashboard** — separate route tree under `/admin`
- **API/database** — replace static `products[]` array with TanStack Query fetchers
- **Payment methods** — add to `StoreConfig.payment`
- **Shipping zones** — add to `StoreConfig.shipping`
- **Persistent cart** — swap `useState` in `CartProvider` for `useLocalStorage`
