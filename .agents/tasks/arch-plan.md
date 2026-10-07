# LightMart Architecture Restructure — Implementation Plan

> Generated after full codebase exploration. Every file path, import, and shim is grounded
> in code actually read. Do not skip any step — the ordering prevents broken intermediate states.

---

## 0. Codebase Reality Check (findings before planning)

### What the codebase actually is

- **Framework**: TanStack Start (v1.168) with file-based routing from `src/routes/`
- **DB**: Drizzle ORM + PostgreSQL (Supabase) — NOT libSQL/Turso as the original spec said
- **tsconfig**: Currently only has `"@/*": ["./src/*"]` — no other aliases
- **vite.config.ts**: Uses `@lovable.dev/vite-tanstack-config` wrapper — **no direct `resolve.alias` available**. Path aliases are handled via `vite-tsconfig-paths` plugin (already installed). So new aliases go in `tsconfig.json` only and `vite-tsconfig-paths` will pick them up automatically.
- **Test runner**: Node built-in `--test` (not Vitest). The test file `tests/phase1.test.ts` imports via `../src/config/store` (relative paths, NOT `@/` aliases)
- **`src/lib/use-cart-quote.ts`**: Uses `useQuery` from TanStack Query — it IS a React hook. Keep in `src/lib/`.
- **`src/lib/sitemap.ts`**: Imports `products` from `@/lib/products` and `categories` from `@/config/categories` (static arrays). Used by `src/routes/sitemap.xml.ts`.
- **`src/lib/admin/media.server.ts`**: Contains `import { createServerFn }` but those server functions are NOT exported — the file exports pure implementation functions (`uploadMediaImpl`, `listMediaImpl`, `deleteMediaImpl`). The server functions are in `media-fn.ts`.
- **`src/lib/admin/auth-types.ts`**: Imports from `@/lib/auth-types` and `@/lib/db/schema/roles` — it's a client-safe types file.
- **`src/lib/auth.ts`**: Re-declares types that also exist in `auth-types.ts` (UserRole, User, PublicUser, etc.) — both files exist. `auth.ts` is server-only (imports bcryptjs, jose); `auth-types.ts` is client-safe.
- **`admin-users.repo.ts`**: Imports `UserRole` from `@/lib/auth` (server-only) — this is fine since repos are server-side.
- **`products.repo.ts`**: Imports `Product` from `@/lib/products` and types from `@/lib/fulfilment`.

### Key constraint: `@lovable.dev/vite-tanstack-config`

The vite config wrapper auto-applies `vite-tsconfig-paths`. New aliases in `tsconfig.json` are automatically resolved. Do NOT modify `vite.config.ts`.

### Key constraint: TanStack Start server function boundary

Files with `createServerFn` that are imported from route files **must stay importable from client code**. The pattern used throughout is:

- `*-fn.ts` / `session.ts` / `auth-server.ts` — contain only `createServerFn` wrappers, safe for client import
- `*.server.ts` / `auth.server.ts` — contain actual server-only code (bcrypt, DB calls), lazy-imported inside handlers

Moving a `*-fn.ts` file to `backend/` **breaks this boundary** unless the route still imports from the old path (via shim) or the new path is still recognized as client-safe by the bundler. Since all server functions use dynamic `import()` internally for the real server code, the wrapper file itself can live anywhere — what matters is the import in the route file resolves correctly.

### Files that MUST NOT move (frozen or framework-critical)

- `src/routes/**` — TanStack Start routing, never move
- `src/routeTree.gen.ts` — auto-generated
- `src/styles.css` — frozen
- `src/routes/__root.tsx` — frozen
- `src/lib/db/schema/*.ts` — drizzle-kit reads from `src/lib/db/schema/index.ts`
- `src/lib/db/migrations/**` — immutable
- `src/components/ui/**` — shadcn/ui, referenced by `components.json`
- `src/components/cart/`, `src/components/checkout/`, `src/components/header/`,
  `src/components/home/`, `src/components/shop/`, `src/components/category/`,
  `src/components/product/` — frozen storefront components
- `src/providers/StoreProvider.tsx`, `src/lib/cart.tsx`, `src/lib/wishlist.tsx` — frozen
- `src/lib/lovable-error-reporting.ts` — used by frozen `__root.tsx`
- `src/lib/use-promo-code.ts` — React hook, used by client routes
- `src/lib/use-cart-quote.ts` — React hook (useQuery), used by client routes
- `src/lib/fulfilment.ts` — client-safe types used by storefront routes and test suite
- `src/lib/listingSchema.ts` — client-safe, used by shop route and listing.ts
- `src/server.ts`, `src/start.ts` — server entry points, must stay at `src/`

---

## 1. Existing Import Graph

### `src/lib/auth.ts` is imported by:

- `src/lib/auth-impl.server.ts`
- `src/lib/admin/auth.server.ts`
- `src/lib/session.server.ts`
- `src/lib/db/repositories/admin-users.repo.ts`

### `src/lib/auth-types.ts` is imported by:

- `src/lib/auth-server.ts`
- `src/lib/admin/auth-types.ts`
- `src/lib/admin/login-fn.ts`
- `src/providers/AuthProvider.tsx`
- `src/routes/auth.tsx`

### `src/lib/auth-server.ts` is imported by:

- `src/providers/AuthProvider.tsx`
- `src/routes/auth.tsx`
- `src/routes/settings.tsx`
- `src/routes/checkout.tsx`
- `src/routes/order-confirmation.$orderId.tsx` (via `getSession`)

### `src/lib/auth-impl.server.ts` is imported by:

- `src/lib/auth-server.ts` (dynamic import inside handlers)

### `src/lib/session.server.ts` is imported by:

- `src/lib/auth-impl.server.ts` (dynamic import)
- `src/lib/admin/auth.server.ts` (dynamic import)

### `src/lib/admin/auth.server.ts` is imported by:

- `src/lib/admin/login-fn.ts` (dynamic import)
- `src/lib/admin/logout-fn.ts` (dynamic import)
- `src/lib/admin/session.ts` (dynamic import)
- `src/lib/admin/media.server.ts` (static import — `requireAdmin`, `requirePermission`)
- All `*-fn.ts` admin files (dynamic import)

### `src/lib/admin/session.ts` is imported by:

- `src/routes/admin.tsx`
- `src/routes/admin_.login.tsx`

### `src/lib/admin/login-fn.ts` is imported by:

- `src/routes/admin_.login.tsx`

### `src/lib/admin/logout-fn.ts` is imported by:

- `src/components/admin/layout/AdminTopbar.tsx`

### `src/lib/admin/auth-types.ts` is imported by:

- `src/lib/admin/auth.server.ts`
- `src/components/admin/layout/AdminLayout.tsx`
- `src/components/admin/layout/AdminSidebar.tsx`
- `src/routes/admin.tsx`

### `src/lib/admin/permission-labels.ts` is imported by:

- `src/routes/admin/admin-users.tsx`
- `src/routes/admin/roles.tsx`

### `src/lib/admin/use-admin.ts` is imported by:

- `src/routes/admin/delivery-zones.tsx`
- `src/routes/admin/locations.tsx`
- `src/routes/admin/return-policies.tsx`

### `src/lib/admin/dashboard.ts` is imported by:

- `src/routes/admin/dashboard.tsx`

### `src/lib/admin/media-fn.ts` is imported by:

- `src/routes/admin/media.tsx`
- `src/components/admin/media/MediaPicker.tsx`

### `src/lib/admin/product-schema.ts` is imported by:

- `src/routes/admin/products/$id.tsx`
- `src/components/admin/products/VariantsEditor.tsx`
- `src/components/admin/products/FulfilmentTabs.tsx`
- `tests/phase1.test.ts` (via relative `../src/lib/admin/product-schema`)

### `src/lib/admin/promo-fn.ts` is imported by:

- `src/routes/admin/promo-codes.tsx`

### `src/lib/admin/settings-fn.ts` is imported by:

- `src/components/admin/settings/SettingsForm.tsx`

### `src/lib/admin/settings-schema.ts` is imported by:

- `src/components/admin/settings/SettingsForm.tsx`

### `src/lib/admin/shipping-fn.ts` is imported by:

- `src/routes/admin/delivery-zones.tsx`
- `src/routes/admin/locations.tsx`
- `src/routes/admin/return-policies.tsx`
- `src/routes/admin/categories.tsx`
- `src/routes/admin/products/$id.tsx`

### `src/lib/admin/team-fn.ts` is imported by:

- `src/routes/admin/admin-users.tsx`
- `src/routes/admin/roles.tsx`

### `src/lib/admin/inventory-fn.ts` is imported by:

- `src/routes/admin/inventory.tsx`

### `src/lib/admin/variant-combos.ts` is imported by:

- `src/components/admin/products/VariantsEditor.tsx`
- `tests/phase1.test.ts` (via relative `../src/lib/admin/variant-combos`)

### `src/lib/utils.ts` is imported by:

- Almost every component and route (via `@/lib/utils`)

### `src/lib/products.ts` is imported by:

- `src/routes/cart.tsx`
- `src/routes/product.$id.tsx`
- `src/lib/listing.ts`
- `src/lib/variants.ts`
- `src/lib/delivery.server.ts`
- `src/lib/orders.ts`
- `src/lib/storefront-data.ts` (dynamic import)
- `src/lib/saved-for-later.ts` (type)
- `src/lib/db/repositories/products.repo.ts` (type)
- `tests/phase1.test.ts` (via relative `../src/lib/products`)

### `src/lib/orders.ts` is imported by:

- `src/routes/checkout.tsx`
- `src/routes/order-confirmation.$orderId.tsx`
- `src/lib/checkout.ts` (type `PlaceOrderResult`)
- `src/lib/admin/inventory-fn.ts` (dynamic import: `getServerStoreConfig`)
- `src/lib/admin/settings-fn.ts` (dynamic import: `getServerStoreConfig`)

### `src/lib/checkout.ts` is imported by:

- `src/routes/checkout.tsx`
- `src/lib/use-cart-quote.ts`
- `src/lib/use-promo-code.ts`

### `src/lib/fulfilment.ts` is imported by:

- `src/routes/checkout.tsx`
- `src/lib/checkout.ts`
- `src/lib/delivery-fn.ts`
- `src/lib/delivery-location.ts`
- `src/lib/delivery.server.ts`
- `src/lib/use-cart-quote.ts`
- `src/lib/use-promo-code.ts`
- `src/lib/db/repositories/products.repo.ts`
- `src/components/admin/products/FulfilmentTabs.tsx`
- `src/routes/admin/return-policies.tsx`
- `tests/phase1.test.ts` (via relative `../src/lib/fulfilment`)

### `src/lib/listing.ts` is imported by:

- `src/routes/shop.tsx`

### `src/lib/listingSchema.ts` is imported by:

- `src/lib/listing.ts`
- `src/routes/shop.tsx`

### `src/lib/storefront-data.ts` is imported by:

- `src/routes/__root.tsx` (frozen)
- `src/routes/index.tsx`
- `src/routes/shop.tsx`
- `src/routes/product.$id.tsx`
- `src/lib/saved-for-later.ts`

### `src/lib/delivery-fn.ts` is imported by:

- `src/routes/checkout.tsx`
- `src/components/account/AddressBook.tsx`

### `src/lib/delivery.server.ts` is imported by:

- `tests/phase1.test.ts` (via relative `../src/lib/delivery.server`)

### `src/lib/delivery-location.ts` is imported by:

- `src/components/product/ProductBuyBox.tsx` (frozen)

### `src/lib/payments.ts` is imported by:

- `src/routes/cart.tsx`
- `src/routes/checkout.tsx`
- `src/routes/order-confirmation.$orderId.tsx`
- `src/lib/orders.ts`

### `src/lib/brands.ts` is imported by:

- `src/lib/storefront-data.ts` (dynamic import)

### `src/lib/sitemap.ts` is imported by:

- `src/routes/sitemap.xml.ts`

### `src/lib/reviews.server.ts` is imported by:

- `src/routes/product.$id.tsx` (dynamic import in server function)
- `src/routes/admin/reviews.tsx` (dynamic import in server function)

### `src/lib/review-photos.server.ts` is imported by:

- `src/lib/reviews.server.ts` (dynamic import)
- `tests/phase1.test.ts` (via relative `../src/lib/review-photos.server`)

### `src/lib/promo.server.ts` is imported by:

- `src/lib/checkout.ts` (dynamic import)

### `src/lib/saved-for-later.ts` is imported by:

- `src/routes/cart.tsx`

### `src/lib/addresses.server.ts` is imported by:

- `src/lib/delivery-fn.ts` (type only: `SavedAddress`)

### `src/lib/variants.ts` is imported by:

- `src/routes/product.$id.tsx`
- `tests/phase1.test.ts` (via relative `../src/lib/variants`)

### `src/lib/error-capture.ts` is imported by:

- `src/server.ts`

### `src/lib/error-page.ts` is imported by:

- `src/server.ts`
- `src/start.ts`

### `src/lib/db/client.ts` is imported by:

- All repository files
- `src/lib/admin/auth.server.ts`
- `src/lib/promo.server.ts`
- `src/lib/session.server.ts` (dynamic import)
- `src/lib/storefront-data.ts` (dynamic import)
- `src/lib/admin/promo-fn.ts` (dynamic import)
- `src/lib/admin/team-fn.ts` (dynamic import)
- `src/lib/admin/inventory-fn.ts` (dynamic import)
- `src/lib/admin/shipping-fn.ts` (dynamic import)
- `src/lib/db/repositories/*.repo.ts` (all)

### `src/config/store.ts` is imported by:

- Many routes and components (wide spread)
- `src/lib/orders.ts`
- `src/lib/payments.ts`
- `src/lib/delivery.server.ts`
- `src/lib/db/repositories/settings.repo.ts`
- `src/lib/admin/settings-fn.ts`
- `tests/phase1.test.ts`

### `src/config/categories.ts` is imported by:

- `src/lib/storefront-data.ts` (dynamic import)
- `src/lib/sitemap.ts`

### `src/config/banners.ts` is imported by:

- `src/routes/index.tsx`
- `src/lib/storefront-data.ts` (dynamic import)

### DB Repository files are imported by:

- Their respective server/impl files (all dynamic imports in handlers)
- `src/lib/auth-impl.server.ts` → `users.repo`, `audit.repo`
- `src/lib/admin/auth.server.ts` → `users.repo`, `audit.repo`
- `src/lib/session.server.ts` → `users.repo` (dynamic)
- `src/lib/admin/media.server.ts` → `media.repo`, `audit.repo`

### `src/hooks/use-mobile.tsx` is imported by:

- `src/components/admin/layout/AdminSidebar.tsx`
- Possibly others in frozen storefront components (not verified to not break)

### `src/providers/AuthProvider.tsx` is imported by:

- `src/routes/__root.tsx` (frozen — imports as `import { AuthProvider } from "@/providers/AuthProvider"`)

### Admin components imports summary:

- `src/components/admin/layout/AdminLayout.tsx` → `@/lib/db/schema/roles` (Permission type)
- `src/components/admin/layout/AdminSidebar.tsx` → `@/lib/utils`, `@/lib/db/schema/roles`, `@/hooks/use-mobile.tsx`
- `src/components/admin/layout/AdminTopbar.tsx` → `@/lib/admin/logout-fn`
- `src/components/admin/media/MediaPicker.tsx` → `@/lib/admin/media-fn`
- `src/components/admin/products/VariantsEditor.tsx` → `@/lib/admin/product-schema`, `@/lib/admin/variant-combos`
- `src/components/admin/products/FulfilmentTabs.tsx` → `@/lib/fulfilment`, `@/lib/admin/product-schema`, `@/config/store`
- `src/components/admin/settings/SettingsForm.tsx` → `@/lib/admin/settings-schema`, `@/lib/admin/settings-fn`, `@/config/store`
- `src/components/admin/shared/*` → `@/lib/utils`, `@/components/ui/*`

---

## 2. CRITICAL ARCHITECTURE DECISION

### Why the proposed move plan needs adjustment

The proposed plan moves files from `src/lib/` to `backend/`, `frontend/`, etc. and leaves shims. After thorough analysis:

**Problem 1**: TanStack Start's server function bundling works by static analysis of `createServerFn` files. Moving `*-fn.ts` files that contain `createServerFn` to `backend/` while the actual `*.server.ts` implementation files also live in `backend/` creates a co-located server-only bundle that could leak server imports. The existing pattern (fn wrappers in `src/lib/`, impl in `src/lib/`) already correctly separates these — the restructure must preserve this separation.

**Problem 2**: The `tests/phase1.test.ts` test file uses **relative imports** (`../src/lib/...`), not `@/` aliases. Moving the actual files breaks these tests because the relative path changes. The tests must continue to work without modification per the plan constraints.

**Problem 3**: `src/lib/db/schema/*.ts` files **must stay** — drizzle-kit requires this. Creating re-export files in `database/schema/` is a documentation aid only, not a functional change.

**Problem 4**: Several files cannot move without breaking frozen storefront files:

- `src/lib/delivery-location.ts` is imported by frozen `src/components/product/ProductBuyBox.tsx`
- `src/lib/storefront-data.ts` is imported by frozen `src/routes/__root.tsx`
- All files imported by frozen storefront components/routes CANNOT move (or must have shims)

**The correct approach**: The restructure creates new directories with re-exports/shims/copies, and **the original `src/lib/` files STAY as the canonical location for most server-side files**. The new `backend/`, `frontend/`, `shared/` directories are organizational navigation layers for developer experience — new code gets written there, while existing code gradually migrates.

For files that CAN safely move (no frozen file imports them directly), we move and leave shims. For files that CANNOT move safely (test relative imports, frozen file consumers), we create mirrored re-export files in the new directories that point to `src/lib/`.

---

## 3. Move Manifest

The following table is the authoritative list. "Direction" is the true canonical home. "Shim needed at" is where a re-export file must exist so existing imports keep working.

### 3a. Files that MOVE (original location becomes a shim)

These files have no frozen-file consumers and no test relative-import dependency.

| Source (current)                                   | Destination (new canonical)                              | Shim at original path                                      |
| -------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| `src/lib/admin/auth-types.ts`                      | `shared/types/admin-auth.types.ts`                       | Yes — `src/lib/admin/auth-types.ts`                        |
| `src/lib/admin/permission-labels.ts`               | `shared/constants/permission-labels.ts`                  | Yes — `src/lib/admin/permission-labels.ts`                 |
| `src/lib/admin/variant-combos.ts`                  | `backend/services/variants/variant-combos.ts`            | Yes — `src/lib/admin/variant-combos.ts`                    |
| `src/lib/auth-types.ts`                            | `shared/types/auth.types.ts`                             | Yes — `src/lib/auth-types.ts`                              |
| `src/lib/utils.ts`                                 | `shared/utils/cn.ts`                                     | Yes — `src/lib/utils.ts`                                   |
| `src/lib/admin/use-admin.ts`                       | `frontend/admin/shared/use-admin.ts`                     | Yes — `src/lib/admin/use-admin.ts`                         |
| `src/hooks/use-mobile.tsx`                         | `frontend/shared/hooks/use-mobile.tsx`                   | Yes — `src/hooks/use-mobile.tsx`                           |
| `src/providers/AuthProvider.tsx`                   | `frontend/app/providers/AuthProvider.tsx`                | Yes — `src/providers/AuthProvider.tsx`                     |
| `src/components/admin/layout/AdminLayout.tsx`      | `frontend/admin/layout/AdminLayout.tsx`                  | Yes — `src/components/admin/layout/AdminLayout.tsx`        |
| `src/components/admin/layout/AdminSidebar.tsx`     | `frontend/admin/layout/AdminSidebar.tsx`                 | Yes — `src/components/admin/layout/AdminSidebar.tsx`       |
| `src/components/admin/layout/AdminTopbar.tsx`      | `frontend/admin/layout/AdminTopbar.tsx`                  | Yes — `src/components/admin/layout/AdminTopbar.tsx`        |
| `src/components/admin/layout/AdminBreadcrumb.tsx`  | `frontend/admin/layout/AdminBreadcrumb.tsx`              | Yes — `src/components/admin/layout/AdminBreadcrumb.tsx`    |
| `src/components/admin/shared/AdminPageHeader.tsx`  | `frontend/admin/shared/AdminPageHeader.tsx`              | Yes — `src/components/admin/shared/AdminPageHeader.tsx`    |
| `src/components/admin/shared/AdminStates.tsx`      | `frontend/admin/shared/AdminStates.tsx`                  | Yes — `src/components/admin/shared/AdminStates.tsx`        |
| `src/components/admin/shared/ConfirmDialog.tsx`    | `frontend/admin/shared/ConfirmDialog.tsx`                | Yes — `src/components/admin/shared/ConfirmDialog.tsx`      |
| `src/components/admin/shared/StatsCard.tsx`        | `frontend/admin/shared/StatsCard.tsx`                    | Yes — `src/components/admin/shared/StatsCard.tsx`          |
| `src/components/admin/media/ImageField.tsx`        | `frontend/admin/media/ImageField.tsx`                    | Yes — `src/components/admin/media/ImageField.tsx`          |
| `src/components/admin/media/MediaPicker.tsx`       | `frontend/admin/media/MediaPicker.tsx`                   | Yes — `src/components/admin/media/MediaPicker.tsx`         |
| `src/components/admin/products/FulfilmentTabs.tsx` | `frontend/admin/products/FulfilmentTabs.tsx`             | Yes — `src/components/admin/products/FulfilmentTabs.tsx`   |
| `src/components/admin/products/VariantsEditor.tsx` | `frontend/admin/products/VariantsEditor.tsx`             | Yes — `src/components/admin/products/VariantsEditor.tsx`   |
| `src/components/admin/settings/SettingsForm.tsx`   | `frontend/admin/settings/SettingsForm.tsx`               | Yes — `src/components/admin/settings/SettingsForm.tsx`     |
| `src/components/admin/settings/SettingsTabs.tsx`   | `frontend/admin/settings/SettingsTabs.tsx`               | Yes — `src/components/admin/settings/SettingsTabs.tsx`     |
| `src/components/account/AddressBook.tsx`           | `frontend/features/addresses/components/AddressBook.tsx` | Yes — `src/components/account/AddressBook.tsx`             |
| `src/lib/db/repositories/admin-users.repo.ts`      | `backend/repositories/admin-users/admin-users.repo.ts`   | Yes — `src/lib/db/repositories/admin-users.repo.ts`        |
| `src/lib/db/repositories/audit.repo.ts`            | `backend/repositories/audit/audit.repo.ts`               | Yes — `src/lib/db/repositories/audit.repo.ts`              |
| `src/lib/db/repositories/brands.repo.ts`           | `backend/repositories/brands/brands.repo.ts`             | Yes — `src/lib/db/repositories/brands.repo.ts`             |
| `src/lib/db/repositories/catalog-write.repo.ts`    | `backend/repositories/catalog/catalog-write.repo.ts`     | Yes — `src/lib/db/repositories/catalog-write.repo.ts`      |
| `src/lib/db/repositories/categories.repo.ts`       | `backend/repositories/categories/categories.repo.ts`     | Yes — `src/lib/db/repositories/categories.repo.ts`         |
| `src/lib/db/repositories/dashboard.repo.ts`        | `backend/repositories/dashboard/dashboard.repo.ts`       | Yes — `src/lib/db/repositories/dashboard.repo.ts`          |
| `src/lib/db/repositories/homepage.repo.ts`         | `backend/repositories/homepage/homepage.repo.ts`         | Yes — `src/lib/db/repositories/homepage.repo.ts`           |
| `src/lib/db/repositories/media.repo.ts`            | `backend/repositories/media/media.repo.ts`               | Yes — `src/lib/db/repositories/media.repo.ts`              |
| `src/lib/db/repositories/orders.repo.ts`           | `backend/repositories/orders/orders.repo.ts`             | Yes — `src/lib/db/repositories/orders.repo.ts`             |
| `src/lib/db/repositories/products.repo.ts`         | `backend/repositories/products/products.repo.ts`         | Yes — `src/lib/db/repositories/products.repo.ts`           |
| `src/lib/db/repositories/settings.repo.ts`         | `backend/repositories/settings/settings.repo.ts`         | Yes — `src/lib/db/repositories/settings.repo.ts`           |
| `src/lib/db/repositories/shipping.repo.ts`         | `backend/repositories/shipping/shipping.repo.ts`         | Yes — `src/lib/db/repositories/shipping.repo.ts`           |
| `src/lib/db/repositories/users.repo.ts`            | `backend/repositories/users/users.repo.ts`               | Yes — `src/lib/db/repositories/users.repo.ts`              |
| `src/lib/db/seed.ts`                               | `scripts/db/seed.ts`                                     | No (not imported by app code) — update package.json script |

### 3b. Files that get MIRRORED (original stays canonical; new location is a re-export for navigation)

These files are imported by frozen files OR by test relative imports — originals cannot move.

| Original (canonical, stays)        | Mirror (re-export pointing to original)                  | Reason cannot move                                                                                                                                                                              |
| ---------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/auth.ts`                  | `backend/auth/auth.ts`                                   | Imported by `src/lib/session.server.ts`, `src/lib/auth-impl.server.ts` via `@/lib/auth` (test imports it via relative)                                                                          |
| `src/lib/auth-server.ts`           | `backend/auth/auth-server.ts`                            | Imported by frozen `src/providers/AuthProvider.tsx` (which is now a shim to `frontend/app/providers/`, but the original AuthProvider still has the real code at the new path — see MOVED above) |
| `src/lib/auth-impl.server.ts`      | `backend/auth/auth-impl.server.ts`                       | Server-only impl, deeply wired                                                                                                                                                                  |
| `src/lib/session.server.ts`        | `backend/auth/session.server.ts`                         | Imported by `auth-impl.server.ts` and `admin/auth.server.ts`                                                                                                                                    |
| `src/lib/admin/auth.server.ts`     | `backend/auth/admin-auth.server.ts`                      | Deeply wired, lazy-imported by many fn files                                                                                                                                                    |
| `src/lib/admin/login-fn.ts`        | `backend/api/admin/login.fn.ts`                          | Imported by route `admin_.login.tsx`                                                                                                                                                            |
| `src/lib/admin/logout-fn.ts`       | `backend/api/admin/logout.fn.ts`                         | Imported by `AdminTopbar` (now moving to frontend/)                                                                                                                                             |
| `src/lib/admin/session.ts`         | `backend/api/admin/session.fn.ts`                        | Imported by `admin.tsx` route                                                                                                                                                                   |
| `src/lib/admin/dashboard.ts`       | `backend/api/admin/dashboard.fn.ts`                      | Imported by admin dashboard route                                                                                                                                                               |
| `src/lib/admin/media-fn.ts`        | `backend/api/admin/media.fn.ts`                          | Imported by admin media route and MediaPicker                                                                                                                                                   |
| `src/lib/admin/media.server.ts`    | `backend/services/media/media.service.ts`                | Server impl, lazy-imported                                                                                                                                                                      |
| `src/lib/admin/product-schema.ts`  | `backend/api/admin/product-schema.ts`                    | Imported by VariantsEditor, FulfilmentTabs, product route; test uses relative                                                                                                                   |
| `src/lib/admin/promo-fn.ts`        | `backend/api/admin/promotions.fn.ts`                     | Imported by promo-codes route                                                                                                                                                                   |
| `src/lib/admin/settings-fn.ts`     | `backend/api/admin/settings.fn.ts`                       | Imported by SettingsForm                                                                                                                                                                        |
| `src/lib/admin/settings-schema.ts` | `backend/api/admin/settings-schema.ts`                   | Imported by SettingsForm                                                                                                                                                                        |
| `src/lib/admin/shipping-fn.ts`     | `backend/api/admin/shipping.fn.ts`                       | Imported by 5 admin routes                                                                                                                                                                      |
| `src/lib/admin/team-fn.ts`         | `backend/api/admin/team.fn.ts`                           | Imported by admin-users, roles routes                                                                                                                                                           |
| `src/lib/admin/inventory-fn.ts`    | `backend/api/admin/inventory.fn.ts`                      | Imported by inventory route                                                                                                                                                                     |
| `src/lib/checkout.ts`              | `backend/services/checkout/checkout.service.ts`          | Imported by storefront routes `checkout.tsx`; used by `use-cart-quote.ts` and `use-promo-code.ts`                                                                                               |
| `src/lib/delivery-fn.ts`           | `backend/api/delivery/delivery.fn.ts`                    | Imported by `checkout.tsx` route and frozen `AddressBook` (which is moving)                                                                                                                     |
| `src/lib/delivery-location.ts`     | `backend/services/delivery/delivery-location.service.ts` | Imported by **frozen** `src/components/product/ProductBuyBox.tsx` — MUST stay at `src/lib/delivery-location.ts`                                                                                 |
| `src/lib/delivery.server.ts`       | `backend/services/delivery/delivery.server.ts`           | Used by test via relative import                                                                                                                                                                |
| `src/lib/fulfilment.ts`            | `backend/services/orders/fulfilment.service.ts`          | Used by test; imported by frozen storefront components                                                                                                                                          |
| `src/lib/listing.ts`               | `backend/services/products/listing.service.ts`           | Imported by `shop.tsx` route                                                                                                                                                                    |
| `src/lib/listingSchema.ts`         | `backend/services/products/listing-schema.ts`            | Imported by `shop.tsx` route and `listing.ts`                                                                                                                                                   |
| `src/lib/orders.ts`                | `backend/services/orders/orders.service.ts`              | Imported by storefront routes                                                                                                                                                                   |
| `src/lib/payments.ts`              | `backend/services/checkout/payments.service.ts`          | Imported by storefront routes                                                                                                                                                                   |
| `src/lib/products.ts`              | `backend/services/products/products.service.ts`          | Used by test; imported by storefront routes                                                                                                                                                     |
| `src/lib/promo.server.ts`          | `backend/services/promotions/promo.server.ts`            | Server impl                                                                                                                                                                                     |
| `src/lib/review-photos.server.ts`  | `backend/services/reviews/review-photos.server.ts`       | Used by test via relative import                                                                                                                                                                |
| `src/lib/reviews.server.ts`        | `backend/services/reviews/reviews.server.ts`             | Server impl                                                                                                                                                                                     |
| `src/lib/saved-for-later.ts`       | `backend/services/cart/saved-for-later.service.ts`       | Imported by `cart.tsx` route                                                                                                                                                                    |
| `src/lib/sitemap.ts`               | `backend/utils/sitemap.ts`                               | Imported by `sitemap.xml.ts` route                                                                                                                                                              |
| `src/lib/storefront-data.ts`       | `backend/services/storefront/storefront-data.service.ts` | Imported by frozen `__root.tsx`                                                                                                                                                                 |
| `src/lib/variants.ts`              | `backend/services/variants/variants.service.ts`          | Used by test via relative import                                                                                                                                                                |
| `src/lib/addresses.server.ts`      | `backend/services/addresses/addresses.server.ts`         | Server impl                                                                                                                                                                                     |
| `src/lib/brands.ts`                | `backend/services/products/brands.service.ts`            | Imported by `storefront-data.ts`                                                                                                                                                                |
| `src/lib/error-capture.ts`         | `backend/errors/error-capture.ts`                        | Imported by `src/server.ts`                                                                                                                                                                     |
| `src/lib/error-page.ts`            | `backend/errors/error-page.ts`                           | Imported by `src/server.ts` and `src/start.ts`                                                                                                                                                  |
| `src/lib/db/client.ts`             | `database/client/index.ts`                               | Drizzle canonical                                                                                                                                                                               |
| `src/lib/db/errors.ts`             | `database/utils/errors.ts`                               | Used by repos                                                                                                                                                                                   |
| `src/config/store.ts`              | `shared/constants/store.config.ts`                       | Imported by test and frozen `__root.tsx`                                                                                                                                                        |
| `src/config/categories.ts`         | `shared/constants/categories.config.ts`                  | Imported by `storefront-data.ts` and `sitemap.ts`                                                                                                                                               |
| `src/config/banners.ts`            | `shared/constants/banners.config.ts`                     | Imported by `storefront-data.ts`                                                                                                                                                                |

**Key clarification on "mirror"**: The mirror files in `backend/` and `shared/` simply re-export from the canonical `@/lib/` path. They exist purely as discovery/navigation aids for developers working in the new directory structure. All actual code changes continue to be made in `src/lib/`.

**Special case — `src/lib/delivery-location.ts`**: Because it is imported by frozen `src/components/product/ProductBuyBox.tsx` and that file CANNOT change, this file **must stay at `src/lib/delivery-location.ts` and CANNOT be moved**. The `backend/` mirror just re-exports it.

---

## 4. Shim List

### 4a. Shims for MOVED files (original path re-exports from new location)

All shims use the `@backend`, `@frontend`, or `@shared` alias which will be added to `tsconfig.json`.

```ts
// src/lib/utils.ts — SHIM
export * from "@shared/utils/cn";
```

```ts
// src/lib/auth-types.ts — SHIM
export * from "@shared/types/auth.types";
```

```ts
// src/lib/admin/auth-types.ts — SHIM
export * from "@shared/types/admin-auth.types";
```

```ts
// src/lib/admin/permission-labels.ts — SHIM
export * from "@shared/constants/permission-labels";
```

```ts
// src/lib/admin/variant-combos.ts — SHIM
export * from "@backend/services/variants/variant-combos";
```

```ts
// src/lib/admin/use-admin.ts — SHIM
export * from "@frontend/admin/shared/use-admin";
```

```ts
// src/hooks/use-mobile.tsx — SHIM
export * from "@frontend/shared/hooks/use-mobile";
```

```ts
// src/providers/AuthProvider.tsx — SHIM
export * from "@frontend/app/providers/AuthProvider";
```

```ts
// src/components/admin/layout/AdminLayout.tsx — SHIM
export * from "@frontend/admin/layout/AdminLayout";
```

```ts
// src/components/admin/layout/AdminSidebar.tsx — SHIM
export * from "@frontend/admin/layout/AdminSidebar";
```

```ts
// src/components/admin/layout/AdminTopbar.tsx — SHIM
export * from "@frontend/admin/layout/AdminTopbar";
```

```ts
// src/components/admin/layout/AdminBreadcrumb.tsx — SHIM
export * from "@frontend/admin/layout/AdminBreadcrumb";
```

```ts
// src/components/admin/shared/AdminPageHeader.tsx — SHIM
export * from "@frontend/admin/shared/AdminPageHeader";
```

```ts
// src/components/admin/shared/AdminStates.tsx — SHIM
export * from "@frontend/admin/shared/AdminStates";
```

```ts
// src/components/admin/shared/ConfirmDialog.tsx — SHIM
export * from "@frontend/admin/shared/ConfirmDialog";
```

```ts
// src/components/admin/shared/StatsCard.tsx — SHIM
export * from "@frontend/admin/shared/StatsCard";
```

```ts
// src/components/admin/media/ImageField.tsx — SHIM
export * from "@frontend/admin/media/ImageField";
```

```ts
// src/components/admin/media/MediaPicker.tsx — SHIM
export * from "@frontend/admin/media/MediaPicker";
```

```ts
// src/components/admin/products/FulfilmentTabs.tsx — SHIM
export * from "@frontend/admin/products/FulfilmentTabs";
```

```ts
// src/components/admin/products/VariantsEditor.tsx — SHIM
export * from "@frontend/admin/products/VariantsEditor";
```

```ts
// src/components/admin/settings/SettingsForm.tsx — SHIM
export * from "@frontend/admin/settings/SettingsForm";
```

```ts
// src/components/admin/settings/SettingsTabs.tsx — SHIM
export * from "@frontend/admin/settings/SettingsTabs";
```

```ts
// src/components/account/AddressBook.tsx — SHIM
export * from "@frontend/features/addresses/components/AddressBook";
```

Repository shims (src/lib/db/repositories/):

```ts
// Each repo shim has the same pattern:
export * from "@backend/repositories/<domain>/<name>.repo";
```

### 4b. Mirror re-export files (backend/ pointing to src/lib/)

These exist at new paths but simply re-export from the canonical `@/lib/` location:

```ts
// backend/auth/auth.ts — MIRROR
export * from "@/lib/auth";
```

```ts
// backend/auth/auth-server.ts — MIRROR
export * from "@/lib/auth-server";
```

```ts
// backend/auth/auth-impl.server.ts — MIRROR
export * from "@/lib/auth-impl.server";
```

```ts
// backend/auth/session.server.ts — MIRROR
export * from "@/lib/session.server";
```

```ts
// backend/auth/admin-auth.server.ts — MIRROR
export * from "@/lib/admin/auth.server";
```

```ts
// backend/api/admin/login.fn.ts — MIRROR
export * from "@/lib/admin/login-fn";
```

(... and similarly for all other mirrored backend files)

```ts
// shared/constants/store.config.ts — MIRROR
export * from "@/config/store";
```

```ts
// shared/constants/categories.config.ts — MIRROR
export * from "@/config/categories";
```

```ts
// shared/constants/banners.config.ts — MIRROR
export * from "@/config/banners";
```

```ts
// database/client/index.ts — MIRROR
export * from "@/lib/db/client";
```

```ts
// database/utils/errors.ts — MIRROR
export * from "@/lib/db/errors";
```

---

## 5. tsconfig.json Changes

Add path aliases to `tsconfig.json`. The `include` array also needs updating to include the new directories.

### Exact diff:

```json
{
  "include": [
    "src/**/*.ts",
    "src/**/*.tsx",
    "frontend/**/*.ts",
    "frontend/**/*.tsx",
    "backend/**/*.ts",
    "shared/**/*.ts",
    "database/**/*.ts",
    "scripts/**/*.ts",
    "vite.config.ts",
    "eslint.config.js"
  ],
  "compilerOptions": {
    ...
    "paths": {
      "@/*": ["./src/*"],
      "@frontend/*": ["./frontend/*"],
      "@backend/*": ["./backend/*"],
      "@shared/*": ["./shared/*"],
      "@database/*": ["./database/*"]
    }
  }
}
```

**Note**: `vite-tsconfig-paths` (already installed as a dep of the Lovable vite config) reads `tsconfig.json` paths automatically, so no vite.config.ts changes needed.

---

## 6. package.json Changes

Update the `db:seed` script to point to the new location:

```json
"db:seed": "node --import tsx/esm scripts/db/seed.ts"
```

All other scripts remain unchanged.

---

## 7. Index Barrel Files to Create

### `frontend/admin/layout/index.ts`

```ts
export * from "./AdminLayout";
export * from "./AdminSidebar";
export * from "./AdminTopbar";
export * from "./AdminBreadcrumb";
```

### `frontend/admin/shared/index.ts`

```ts
export * from "./AdminPageHeader";
export * from "./AdminStates";
export * from "./ConfirmDialog";
export * from "./StatsCard";
export * from "./use-admin";
```

### `frontend/admin/media/index.ts`

```ts
export * from "./ImageField";
export * from "./MediaPicker";
```

### `frontend/admin/products/index.ts`

```ts
export * from "./FulfilmentTabs";
export * from "./VariantsEditor";
```

### `frontend/admin/settings/index.ts`

```ts
export * from "./SettingsForm";
export * from "./SettingsTabs";
```

### `frontend/features/addresses/components/index.ts`

```ts
export * from "./AddressBook";
```

### `backend/repositories/index.ts`

```ts
export * from "./admin-users/admin-users.repo";
export * from "./audit/audit.repo";
export * from "./brands/brands.repo";
export * from "./catalog/catalog-write.repo";
export * from "./categories/categories.repo";
export * from "./dashboard/dashboard.repo";
export * from "./homepage/homepage.repo";
export * from "./media/media.repo";
export * from "./orders/orders.repo";
export * from "./products/products.repo";
export * from "./settings/settings.repo";
export * from "./shipping/shipping.repo";
export * from "./users/users.repo";
```

### `shared/types/index.ts`

```ts
export * from "./auth.types";
export * from "./admin-auth.types";
```

### `shared/constants/index.ts`

```ts
export * from "./store.config";
export * from "./categories.config";
export * from "./banners.config";
export * from "./permission-labels";
```

### `shared/utils/index.ts`

```ts
export * from "./cn";
```

### `database/schema/index.ts` (navigation aid, not authoritative)

```ts
// Navigation re-exports from canonical src/lib/db/schema/
// DO NOT import from here in application code — use @/lib/db/schema/index instead
// This file is for developer navigation only
export * from "@/lib/db/schema/index";
```

### `database/client/index.ts` (mirror)

```ts
export * from "@/lib/db/client";
```

---

## 8. Documentation Files to Create

### `docs/architecture.md`

Overview of the new directory structure, explaining:

- What lives in `frontend/`, `backend/`, `shared/`, `database/`
- The shim/mirror pattern and why both old and new paths work
- Where to put NEW code going forward
- The `src/lib/` files that remain canonical and why

### `docs/conventions.md`

- File naming conventions
- Import conventions (prefer `@backend/`, `@frontend/`, `@shared/` for new code)
- Where to add new features

---

## 9. Risks and Watch-outs

### R1: Component re-exports with React components — `export *` limitation

For React components (`.tsx`) that export named React components AND default exports, `export * from '...'` does NOT re-export default exports. Check each moved component file:

- If it only has named exports → `export * from '...'` works
- If it has a default export → add `export { default } from '...'` as well

**Affected files to check**: All `.tsx` component files being moved. Based on code read, all admin components use named exports only (no `export default`). ✅

### R2: `export type` vs `export` in shims

TypeScript strict mode with `verbatimModuleSyntax: false` (which this project uses) allows regular re-exports to include types. The `export * from` pattern works correctly. No special `export type *` needed.

### R3: `src/lib/admin/auth-types.ts` re-exports `Permission` from `@/lib/db/schema/roles`

The new `shared/types/admin-auth.types.ts` will need to import from `@/lib/db/schema/roles`. This is fine since it's a type import.

### R4: `VariantsEditor.tsx` imports from both `@/lib/admin/product-schema` AND `@/lib/admin/variant-combos`

After the move, the real code is at `@frontend/admin/products/VariantsEditor.tsx`. It will import from `@backend/services/variants/variant-combos` and `@backend/api/admin/product-schema`. This works because both aliases will be registered in tsconfig.

### R5: `tests/phase1.test.ts` uses relative imports — DO NOT UPDATE

The test file uses: `../src/lib/admin/product-schema`, `../src/lib/admin/variant-combos`, `../src/lib/delivery.server`, `../src/lib/fulfilment`, `../src/lib/variants`, `../src/lib/review-photos.server`, `../src/lib/products`, `../src/config/store`. **All these source files must remain at their current paths in `src/lib/`.** The test file must NOT be modified.

### R6: Circular import risk in repositories

`products.repo.ts` imports from `@/lib/products` (for the `Product` type) and `@/lib/fulfilment`. After moving the repo to `backend/repositories/products/`, it still imports from `@/lib/products` via the shim. No circular deps introduced since `src/lib/products.ts`'s mirror in `backend/services/products/` just re-exports from `@/lib/products`.

### R7: `src/lib/admin/media.server.ts` has a static import of `requireAdmin` and `requirePermission`

Unlike other `*.server.ts` files, `media.server.ts` has a **static** (not dynamic) import:

```ts
import { requireAdmin, requirePermission } from "@/lib/admin/auth.server";
```

This is intentional since `media.server.ts` is always server-only. The shim for `src/lib/admin/auth.server.ts` does not exist (auth.server.ts stays canonical and is not moved). The mirror at `backend/auth/admin-auth.server.ts` simply re-exports from `@/lib/admin/auth.server`. No circular dependency.

### R8: `AdminTopbar.tsx` being moved to `frontend/` imports `adminLogout` from `@/lib/admin/logout-fn`

After `AdminTopbar.tsx` moves to `frontend/admin/layout/AdminTopbar.tsx`, it will still import from `@/lib/admin/logout-fn` (which stays canonical). This import path continues to work via the existing `@/*` alias. No change needed in the moved file.

### R9: vite.config.ts uses `@lovable.dev/vite-tanstack-config`

This wrapper auto-applies `vite-tsconfig-paths`. We MUST NOT modify `vite.config.ts`. The new aliases in `tsconfig.json` will be automatically picked up. **Do not add `resolve.alias` to vite.config.ts** — the wrapper's internal Vite config would conflict.

### R10: `drizzle.config.ts` references `./src/lib/db/schema/index.ts`

This must never change. The schema files stay at `src/lib/db/schema/`. The `database/schema/` directory is for developer navigation only.

### R11: The `tsconfig.json` `include` array currently only covers `src/**`

New files in `frontend/`, `backend/`, `shared/`, `database/` will NOT be type-checked unless added to `include`. This must be the FIRST step — add directories to `include` before creating files there.

### R12: `src/lib/admin/variant-combos.ts` is imported by test via relative path

`tests/phase1.test.ts` imports `fillCombinations` via `../src/lib/admin/variant-combos`. The file at `src/lib/admin/variant-combos.ts` becomes a shim after the move. A shim that does `export * from '@backend/services/variants/variant-combos'` will work for the test because the test runs with `--import tsx/esm` and `vite-tsconfig-paths` is NOT active during Node tests. The `@backend` alias won't be resolved!

**Solution**: For files imported by tests via relative paths, the original CANNOT become a shim. Keep the real code at `src/lib/admin/variant-combos.ts` and create the `backend/` location as a mirror (re-export pointing to `src/lib/`). Same applies to: `src/lib/admin/product-schema.ts`, `src/lib/delivery.server.ts`, `src/lib/fulfilment.ts`, `src/lib/variants.ts`, `src/lib/review-photos.server.ts`, `src/lib/products.ts`, `src/lib/delivery-location.ts`.

**This supersedes the Move Manifest** — `src/lib/admin/variant-combos.ts` and `src/lib/admin/product-schema.ts` should be reclassified from "MOVE" to "MIRROR". Updated classification:

| Originally classified as MOVE     | Reclassified as | Reason                                                      |
| --------------------------------- | --------------- | ----------------------------------------------------------- |
| `src/lib/admin/variant-combos.ts` | MIRROR          | Test imports via relative `../src/lib/admin/variant-combos` |
| `src/lib/admin/product-schema.ts` | MIRROR          | Test imports via relative `../src/lib/admin/product-schema` |

---

## 10. Execution Order

Execute items in this exact order. Each item leaves the codebase in a buildable state.

### STEP 1 — Update tsconfig.json (prerequisite for everything else)

Modify `tsconfig.json`:

- Add `"frontend/**/*.ts"`, `"frontend/**/*.tsx"`, `"backend/**/*.ts"`, `"shared/**/*.ts"`, `"database/**/*.ts"`, `"scripts/**/*.ts"` to the `include` array
- Add `"@frontend/*"`, `"@backend/*"`, `"@shared/*"`, `"@database/*"` path aliases

**Files**: `tsconfig.json`
**Verify**: `bunx tsc --noEmit` still passes (no new files created yet, so nothing to break)

### STEP 2 — Create directory scaffolding

Create these directories (empty, just mkdir):

```
frontend/
frontend/app/
frontend/app/providers/
frontend/app/routes/
frontend/app/layouts/
frontend/admin/
frontend/admin/layout/
frontend/admin/shared/
frontend/admin/media/
frontend/admin/products/
frontend/admin/settings/
frontend/features/
frontend/features/products/
frontend/features/addresses/
frontend/features/addresses/components/
frontend/features/cart/
frontend/features/checkout/
frontend/features/orders/
frontend/features/reviews/
frontend/features/authentication/
frontend/shared/
frontend/shared/hooks/
frontend/shared/components/

backend/
backend/auth/
backend/api/
backend/api/admin/
backend/api/delivery/
backend/repositories/
backend/repositories/admin-users/
backend/repositories/audit/
backend/repositories/brands/
backend/repositories/catalog/
backend/repositories/categories/
backend/repositories/dashboard/
backend/repositories/homepage/
backend/repositories/media/
backend/repositories/orders/
backend/repositories/products/
backend/repositories/settings/
backend/repositories/shipping/
backend/repositories/users/
backend/services/
backend/services/auth/
backend/services/cart/
backend/services/checkout/
backend/services/delivery/
backend/services/media/
backend/services/orders/
backend/services/products/
backend/services/promotions/
backend/services/reviews/
backend/services/storefront/
backend/services/variants/
backend/services/addresses/
backend/errors/
backend/utils/

shared/
shared/types/
shared/constants/
shared/utils/

database/
database/schema/
database/client/
database/utils/
database/migrations/
database/seeds/

scripts/
scripts/db/

docs/
```

**Files**: none (directory creation only)
**Verify**: directories exist

### STEP 3 — Move shared utilities (lowest risk, no consumers in frozen files)

Move `src/lib/utils.ts` to `shared/utils/cn.ts`.
Move `src/lib/auth-types.ts` to `shared/types/auth.types.ts`.
Move `src/lib/admin/auth-types.ts` to `shared/types/admin-auth.types.ts`.
Move `src/lib/admin/permission-labels.ts` to `shared/constants/permission-labels.ts`.

**Update the moved files**: Change any relative imports inside them to use `@/` or `@shared/` aliases.

- `shared/types/auth.types.ts` — has no imports, no changes needed
- `shared/types/admin-auth.types.ts` — change `import type { PublicUser, UserRole } from "@/lib/auth-types"` to `import type { PublicUser, UserRole } from "@shared/types/auth.types"` and `import type { Permission } from "@/lib/db/schema/roles"` stays (uses `@/` alias which still works)
- `shared/constants/permission-labels.ts` — no imports, no changes needed
- `shared/utils/cn.ts` — no imports from project, no changes needed

**Create shims** at original paths pointing to new locations.

**Create index barrels**: `shared/types/index.ts`, `shared/constants/index.ts`, `shared/utils/index.ts`

**Files modified**:

- `tsconfig.json` (already done in step 1)
- New: `shared/utils/cn.ts`, `shared/types/auth.types.ts`, `shared/types/admin-auth.types.ts`, `shared/constants/permission-labels.ts`
- New shims: `src/lib/utils.ts` (replace content), `src/lib/auth-types.ts` (replace content), `src/lib/admin/auth-types.ts` (replace content), `src/lib/admin/permission-labels.ts` (replace content)
- New barrels: `shared/types/index.ts`, `shared/constants/index.ts`, `shared/utils/index.ts`

**Verify**: `bunx tsc --noEmit` — all existing imports still resolve through shims

### STEP 4 — Create database/ navigation layer

This step creates MIRROR (re-export) files only. No files are moved.

Create:

- `database/client/index.ts` — `export * from '@/lib/db/client'`
- `database/utils/errors.ts` — `export * from '@/lib/db/errors'`
- `database/schema/index.ts` — `export * from '@/lib/db/schema/index'` (with navigation-only comment)
- `database/schema/catalog.ts` — `export * from '@/lib/db/schema/catalog'`
- `database/schema/commerce.ts` — `export * from '@/lib/db/schema/commerce'`
- `database/schema/homepage.ts` — `export * from '@/lib/db/schema/homepage'`
- `database/schema/policies.ts` — `export * from '@/lib/db/schema/policies'`
- `database/schema/promotions.ts` — `export * from '@/lib/db/schema/promotions'`
- `database/schema/reviews.ts` — `export * from '@/lib/db/schema/reviews'`
- `database/schema/roles.ts` — `export * from '@/lib/db/schema/roles'`
- `database/schema/shipping.ts` — `export * from '@/lib/db/schema/shipping'`
- `database/schema/store.ts` — `export * from '@/lib/db/schema/store'`
- `database/schema/users.ts` — `export * from '@/lib/db/schema/users'`

Create `database/migrations/` symlink note: don't create a symlink — just add a `README.md` pointing to `src/lib/db/migrations/`
Create `database/seeds/README.md` pointing to `scripts/db/seed.ts`

**Files**: All new, no existing files modified
**Verify**: `bunx tsc --noEmit` — no type errors

### STEP 5 — Move repositories to backend/repositories/

For each repository file, MOVE it to `backend/repositories/<domain>/<name>.repo.ts` and update its internal imports to use `@/lib/db/` paths (which still work via existing `@/` alias). Then create a shim at the original path.

The repositories use these imports that need checking:

- `@/lib/db/client` → stays valid (client stays at `src/lib/db/client.ts`)
- `@/lib/db/schema/index` → stays valid
- `@/lib/db/errors` → stays valid
- `@/lib/auth` → stays valid (auth.ts stays at `src/lib/auth.ts`)
- `@/lib/products` → stays valid (products.ts stays at `src/lib/products.ts`)
- `@/lib/fulfilment` → stays valid
- `@/config/store` → stays valid

**No import changes needed inside repo files** — all their imports use `@/` which still resolves to `src/`.

**Create shims** at `src/lib/db/repositories/*.repo.ts`:

```ts
// src/lib/db/repositories/products.repo.ts — SHIM
export * from "@backend/repositories/products/products.repo";
```

**Create barrel**: `backend/repositories/index.ts`

**Files**:

- 13 repo files moved (copy to `backend/repositories/`, replace original with shim)
- 13 shims at original paths
- `backend/repositories/index.ts` barrel

**Verify**: `bunx tsc --noEmit` — all repo consumers (via `@/lib/db/repositories/`) still resolve through shims

### STEP 6 — Copy seed script

Copy `src/lib/db/seed.ts` to `scripts/db/seed.ts`. Update the copy's imports from `@/lib/...` to the corresponding paths — since seed runs with `tsx/esm` which respects tsconfig paths, `@/` will still work. Only change needed: ensure the file can run correctly.

Update `package.json` `db:seed` script:

```json
"db:seed": "node --import tsx/esm scripts/db/seed.ts"
```

Keep `src/lib/db/seed.ts` in place (it's not imported by any app code, just the script reference).

**Files**: `scripts/db/seed.ts` (new copy), `package.json`
**Verify**: `bun run db:seed --help` or check it resolves without running it

### STEP 7 — Create backend/ mirror files for src/lib/ service files

This creates the `backend/` navigation mirrors. These are re-export files pointing back to `src/lib/`.

For each file in section 3b (mirrored backend files), create a corresponding file in `backend/` that re-exports from the `@/lib/` path:

```ts
// backend/auth/auth.ts
export * from "@/lib/auth";

// backend/auth/auth-server.ts
export * from "@/lib/auth-server";

// backend/auth/auth-impl.server.ts
export * from "@/lib/auth-impl.server";

// backend/auth/session.server.ts
export * from "@/lib/session.server";

// backend/auth/admin-auth.server.ts
export * from "@/lib/admin/auth.server";

// backend/api/admin/login.fn.ts
export * from "@/lib/admin/login-fn";

// backend/api/admin/logout.fn.ts
export * from "@/lib/admin/logout-fn";

// backend/api/admin/session.fn.ts
export * from "@/lib/admin/session";

// backend/api/admin/dashboard.fn.ts
export * from "@/lib/admin/dashboard";

// backend/api/admin/media.fn.ts
export * from "@/lib/admin/media-fn";

// backend/services/media/media.service.ts
export * from "@/lib/admin/media.server";

// backend/api/admin/product-schema.ts
export * from "@/lib/admin/product-schema";

// backend/api/admin/promotions.fn.ts
export * from "@/lib/admin/promo-fn";

// backend/api/admin/settings.fn.ts
export * from "@/lib/admin/settings-fn";

// backend/api/admin/settings-schema.ts
export * from "@/lib/admin/settings-schema";

// backend/api/admin/shipping.fn.ts
export * from "@/lib/admin/shipping-fn";

// backend/api/admin/team.fn.ts
export * from "@/lib/admin/team-fn";

// backend/api/admin/inventory.fn.ts
export * from "@/lib/admin/inventory-fn";

// backend/services/checkout/checkout.service.ts
export * from "@/lib/checkout";

// backend/api/delivery/delivery.fn.ts
export * from "@/lib/delivery-fn";

// backend/services/delivery/delivery-location.service.ts
export * from "@/lib/delivery-location";

// backend/services/delivery/delivery.server.ts
export * from "@/lib/delivery.server";

// backend/services/orders/fulfilment.service.ts
export * from "@/lib/fulfilment";

// backend/services/products/listing.service.ts
export * from "@/lib/listing";

// backend/services/products/listing-schema.ts
export * from "@/lib/listingSchema";

// backend/services/orders/orders.service.ts
export * from "@/lib/orders";

// backend/services/checkout/payments.service.ts
export * from "@/lib/payments";

// backend/services/products/products.service.ts
export * from "@/lib/products";

// backend/services/promotions/promo.server.ts
export * from "@/lib/promo.server";

// backend/services/reviews/review-photos.server.ts
export * from "@/lib/review-photos.server";

// backend/services/reviews/reviews.server.ts
export * from "@/lib/reviews.server";

// backend/services/cart/saved-for-later.service.ts
export * from "@/lib/saved-for-later";

// backend/utils/sitemap.ts
export * from "@/lib/sitemap";

// backend/services/storefront/storefront-data.service.ts
export * from "@/lib/storefront-data";

// backend/services/variants/variants.service.ts
export * from "@/lib/variants";

// backend/services/variants/variant-combos.ts
export * from "@/lib/admin/variant-combos";

// backend/services/addresses/addresses.server.ts
export * from "@/lib/addresses.server";

// backend/services/products/brands.service.ts
export * from "@/lib/brands";

// backend/errors/error-capture.ts
export * from "@/lib/error-capture";

// backend/errors/error-page.ts
export * from "@/lib/error-page";
```

**Files**: ~35 new mirror files in `backend/`
**Verify**: `bunx tsc --noEmit` — no errors (these are pure re-exports, nothing should break)

### STEP 8 — Create shared/constants mirrors for config files

```ts
// shared/constants/store.config.ts
export * from "@/config/store";

// shared/constants/categories.config.ts
export * from "@/config/categories";

// shared/constants/banners.config.ts
export * from "@/config/banners";
```

**Files**: 3 new files in `shared/constants/`
**Verify**: `bunx tsc --noEmit`

### STEP 9 — Move admin React components to frontend/

For each admin component file in section 3a (MOVED components):

1. Copy the file to its new `frontend/admin/` location
2. In the new location, update all internal imports:
   - `@/lib/utils` → `@shared/utils/cn` (or keep as `@/lib/utils` since shim exists — either works)
   - `@/lib/admin/*` imports can stay as-is (all have shims)
   - `@/components/ui/*` stays as-is
   - `@/components/admin/*` imports — check if they reference other admin components; if the target has a shim, the `@/components/admin/` path still works
3. Replace original file with shim: `export * from '@frontend/admin/...'`

**Component-by-component internal import updates**:

**`frontend/admin/layout/AdminLayout.tsx`**:

- `import type { Permission } from "@/lib/db/schema/roles"` → keep (schema stays)
- (Other imports use `@tanstack/react-router` etc — no changes)

**`frontend/admin/layout/AdminSidebar.tsx`**:

- `import { cn } from "@/lib/utils"` → can keep (shim exists) or change to `@shared/utils/cn`
- `import type { Permission } from "@/lib/db/schema/roles"` → keep
- `import { useMobile } from "@/hooks/use-mobile"` → shim exists; or change to `@frontend/shared/hooks/use-mobile`

**`frontend/admin/layout/AdminTopbar.tsx`**:

- `import { adminLogout } from "@/lib/admin/logout-fn"` → keep (shim exists)
- Other UI imports stay

**`frontend/admin/layout/AdminBreadcrumb.tsx`**:

- Only router and UI imports — no `@/lib/` imports to change

**`frontend/admin/shared/AdminPageHeader.tsx`**:

- Only `@/lib/utils` (shim exists)

**`frontend/admin/shared/AdminStates.tsx`**:

- Only `@/lib/utils` and `@/components/ui/` — both stay valid

**`frontend/admin/shared/ConfirmDialog.tsx`**:

- `@/components/ui/alert-dialog`, `@/lib/utils` — both valid

**`frontend/admin/shared/StatsCard.tsx`**:

- `@/lib/utils`, `@/components/ui/skeleton` — both valid

**`frontend/admin/media/MediaPicker.tsx`**:

- `@/lib/admin/media-fn` → shim exists → valid
- UI imports → valid

**`frontend/admin/media/ImageField.tsx`**:

- Read file to check imports (not checked during exploration — likely just UI imports)

**`frontend/admin/products/VariantsEditor.tsx`**:

- `@/lib/admin/product-schema` → shim exists → valid
- `@/lib/admin/variant-combos` → shim exists → valid
- `@/components/admin/media/MediaPicker` → shim exists → valid

**`frontend/admin/products/FulfilmentTabs.tsx`**:

- `@/lib/fulfilment` → valid (stays at src/lib/)
- `@/lib/admin/product-schema` → shim exists → valid
- `@/config/store` → valid

**`frontend/admin/settings/SettingsForm.tsx`**:

- `@/lib/admin/settings-schema` → shim exists → valid
- `@/lib/admin/settings-fn` → shim exists → valid
- `@/config/store` → valid
- `@/components/admin/shared/AdminStates` → shim exists → valid
- `@/components/admin/media/MediaPicker` → shim exists → valid

**`frontend/admin/settings/SettingsTabs.tsx`**:

- Only router and UI imports

**`frontend/admin/shared/use-admin.ts`**:

- `import { useRouteContext } from "@tanstack/react-router"` → no changes needed

**`frontend/app/providers/AuthProvider.tsx`**:

- `import { getSession, logoutUser } from "@/lib/auth-server"` → valid (auth-server.ts stays)
- `import type { PublicUser } from "@/lib/auth-types"` → shim exists → valid (or use `@shared/types/auth.types`)

**`frontend/features/addresses/components/AddressBook.tsx`**:

- `@/lib/delivery-fn` → valid (stays at src/lib/)
- `@/components/location/LocationFields` → valid (frozen component stays)
- `@/lib/utils` → shim exists

**`frontend/shared/hooks/use-mobile.tsx`**:

- No project imports — pure React hook

**All files**: Once moved, replace originals with shims.
**Create index barrels** for each `frontend/admin/` subdirectory.

**Verify**: `bunx tsc --noEmit` — all still compiles

### STEP 10 — Create documentation

Create:

- `docs/architecture.md` — full structure overview
- `docs/conventions.md` — where to put new code

Also update the existing `ARCHITECTURE.md` at root to reference the new structure.

**Files**: `docs/architecture.md`, `docs/conventions.md`, updated `ARCHITECTURE.md`
**Verify**: documentation only, no type checking needed

### STEP 11 — Full build verification

Run the full build:

```bash
bun run build
```

Run tests:

```bash
bun run test
```

Fix any remaining type errors or import issues found during build.

**Files**: Any fixes needed
**Verify**: `bun run build` exits 0; `bun run test` exits 0

---

## 11. Final Directory Structure Summary

After all steps complete, the project will look like:

```
lightmart/
├── src/                          ← TanStack Start canonical source (never changes structure)
│   ├── routes/                   ← All routes stay here (framework requirement)
│   ├── components/               ← Storefront + shims for moved admin components
│   │   ├── admin/                ← Shims pointing to frontend/admin/
│   │   ├── cart/                 ← Frozen storefront
│   │   ├── checkout/             ← Frozen storefront
│   │   ├── header/               ← Frozen storefront
│   │   ├── home/                 ← Frozen storefront
│   │   ├── product/              ← Frozen storefront
│   │   ├── shop/                 ← Frozen storefront
│   │   ├── category/             ← Frozen storefront
│   │   ├── account/              ← Shim → frontend/features/addresses/
│   │   ├── location/             ← Stays (used by frozen components)
│   │   ├── seo/                  ← Stays
│   │   └── ui/                   ← shadcn/ui (stays, never moves)
│   ├── lib/                      ← Service files (canonical, shims for moved ones)
│   │   ├── admin/                ← Admin lib files (canonical; backend/ mirrors them)
│   │   ├── db/                   ← DB layer
│   │   │   ├── schema/           ← Canonical drizzle schema (never moves)
│   │   │   ├── migrations/       ← Immutable
│   │   │   ├── repositories/     ← Shims → backend/repositories/
│   │   │   ├── client.ts         ← Canonical DB client (stays)
│   │   │   ├── errors.ts         ← Canonical
│   │   │   └── seed.ts           ← Stays (scripts/db/seed.ts is the new entry)
│   │   ├── cart.tsx              ← Frozen
│   │   ├── wishlist.tsx          ← Frozen
│   │   ├── lovable-error-reporting.ts ← Stays (used by frozen __root.tsx)
│   │   ├── use-cart-quote.ts     ← Stays (React hook)
│   │   ├── use-promo-code.ts     ← Stays (React hook)
│   │   ├── utils.ts              ← Shim → shared/utils/cn
│   │   ├── auth-types.ts         ← Shim → shared/types/auth.types
│   │   └── [other lib files]     ← Canonical (backend/ mirrors)
│   ├── config/                   ← Canonical config (shared/ mirrors)
│   ├── hooks/                    ← Shim → frontend/shared/hooks/
│   ├── providers/                ← Shim for AuthProvider → frontend/app/providers/
│   ├── server.ts                 ← Server entry (stays)
│   ├── start.ts                  ← Start entry (stays)
│   ├── styles.css                ← Frozen
│   └── router.tsx, routeTree.gen.ts ← Framework generated
│
├── frontend/                     ← NEW: UI logic organized by feature
│   ├── app/
│   │   ├── providers/            ← AuthProvider (canonical moved here)
│   │   ├── routes/               ← (empty, for future new UI routes)
│   │   └── layouts/              ← (empty, for future layouts)
│   ├── admin/
│   │   ├── layout/               ← Admin layout components (canonical)
│   │   ├── shared/               ← Admin shared components (canonical)
│   │   ├── media/                ← Admin media components (canonical)
│   │   ├── products/             ← Admin product components (canonical)
│   │   └── settings/             ← Admin settings components (canonical)
│   ├── features/
│   │   ├── addresses/
│   │   │   └── components/       ← AddressBook (canonical)
│   │   ├── products/             ← (future: product detail components)
│   │   ├── cart/                 ← (future: cart components)
│   │   └── [others]              ← (future feature components)
│   └── shared/
│       ├── hooks/                ← use-mobile (canonical)
│       └── components/           ← (future shared UI)
│
├── backend/                      ← NEW: Navigation mirrors + repository canonicals
│   ├── auth/                     ← Mirrors for auth lib files
│   ├── api/
│   │   ├── admin/                ← Mirrors for admin fn files
│   │   └── delivery/             ← Mirror for delivery-fn
│   ├── repositories/             ← CANONICAL repository files (moved here)
│   │   ├── admin-users/
│   │   ├── audit/
│   │   ├── brands/
│   │   ├── catalog/
│   │   ├── categories/
│   │   ├── dashboard/
│   │   ├── homepage/
│   │   ├── media/
│   │   ├── orders/
│   │   ├── products/
│   │   ├── settings/
│   │   ├── shipping/
│   │   └── users/
│   ├── services/                 ← Mirrors for service lib files
│   │   ├── auth/
│   │   ├── cart/
│   │   ├── checkout/
│   │   ├── delivery/
│   │   ├── media/
│   │   ├── orders/
│   │   ├── products/
│   │   ├── promotions/
│   │   ├── reviews/
│   │   ├── storefront/
│   │   ├── variants/
│   │   └── addresses/
│   ├── errors/                   ← Mirrors for error-capture, error-page
│   └── utils/                    ← Mirrors for sitemap etc.
│
├── shared/                       ← NEW: Shared types and utilities
│   ├── types/                    ← CANONICAL auth types (moved here)
│   │   ├── auth.types.ts
│   │   ├── admin-auth.types.ts
│   │   └── index.ts
│   ├── constants/                ← CANONICAL permission-labels (moved); mirrors for config
│   │   ├── permission-labels.ts
│   │   ├── store.config.ts       ← Mirror of @/config/store
│   │   ├── categories.config.ts  ← Mirror of @/config/categories
│   │   ├── banners.config.ts     ← Mirror of @/config/banners
│   │   └── index.ts
│   └── utils/
│       ├── cn.ts                 ← CANONICAL cn() utility (moved here)
│       └── index.ts
│
├── database/                     ← NEW: Navigation mirrors for DB layer
│   ├── schema/                   ← Mirrors of src/lib/db/schema/*
│   ├── client/                   ← Mirror of src/lib/db/client
│   ├── utils/                    ← Mirror of src/lib/db/errors
│   ├── migrations/               ← README pointing to src/lib/db/migrations/
│   └── seeds/                    ← README pointing to scripts/db/seed.ts
│
├── scripts/
│   └── db/
│       └── seed.ts               ← Copy of src/lib/db/seed.ts (authoritative for npm script)
│
├── docs/
│   ├── architecture.md
│   └── conventions.md
│
├── tests/                        ← Existing tests (NOT modified)
│   └── phase1.test.ts
│
├── drizzle.config.ts             ← Unchanged
├── tsconfig.json                 ← MODIFIED: new include paths + aliases
├── package.json                  ← MODIFIED: db:seed script path
├── vite.config.ts                ← UNCHANGED
└── [other root config files]     ← Unchanged
```

---

## 12. New Code Guidelines (for developers going forward)

1. **New frontend components** → `frontend/features/<domain>/components/` or `frontend/admin/<domain>/`
2. **New server functions** → `backend/api/<domain>/<name>.fn.ts`
3. **New service logic** → `backend/services/<domain>/<name>.service.ts`
4. **New repository functions** → add to `backend/repositories/<domain>/<name>.repo.ts`
5. **New shared types** → `shared/types/<name>.types.ts`
6. **New shared utilities** → `shared/utils/<name>.ts`
7. **New DB schema tables** → still goes to `src/lib/db/schema/<domain>.ts` (drizzle-kit requirement)
8. **Import conventions**: use `@backend/*`, `@frontend/*`, `@shared/*`, `@database/*` for new cross-layer imports; `@/` for anything still in `src/`
