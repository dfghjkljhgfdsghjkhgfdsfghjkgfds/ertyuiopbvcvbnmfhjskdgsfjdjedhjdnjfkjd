# FEAT-002 & FEAT-003 Implementation Plan

> Written after full state inspection. Every item is grounded in files actually read.
> FEAT-001 completed: tsconfig aliases, include paths, directory scaffolding, shared/* files,
> database/* mirrors, scripts/db/seed.ts, package.json db:seed script.

---

## Current State Summary (what FEAT-001 already completed)

**Already done — skip these entirely:**

- `tsconfig.json` — ✅ all 4 new aliases (@frontend, @backend, @shared, @database) + include paths
- `package.json` — ✅ `db:seed` already points to `scripts/db/seed.ts`
- `scripts/db/seed.ts` — ✅ exists (full content)
- `shared/utils/cn.ts` — ✅ real content (clsx + twMerge)
- `shared/utils/index.ts` — ✅ exists
- `shared/types/auth.types.ts` — ✅ exists
- `shared/types/admin-auth.types.ts` — ✅ exists
- `shared/types/index.ts` — ✅ exists
- `shared/constants/permission-labels.ts` — ✅ real content
- `shared/constants/store.config.ts` — ✅ mirror (`export * from "@/config/store"`)
- `shared/constants/categories.config.ts` — ✅ mirror
- `shared/constants/banners.config.ts` — ✅ mirror
- `shared/constants/index.ts` — ✅ exists
- `database/client/index.ts` — ✅ mirror
- `database/utils/errors.ts` — ✅ mirror
- `database/schema/*.ts` — ✅ all mirrors + README.md
- `database/seeds/README.md` — ✅ exists
- `database/migrations/README.md` — ✅ exists
- `src/lib/utils.ts` — ✅ already a shim (`export * from "@shared/utils/cn"`)
- `src/lib/auth-types.ts` — ✅ already a shim (`export * from "@shared/types/auth.types"`)
- `src/lib/admin/auth-types.ts` — ✅ already a shim (`export * from "@shared/types/admin-auth.types"`)
- `src/lib/admin/permission-labels.ts` — ✅ already a shim (`export * from "@shared/constants/permission-labels"`)
- All directory scaffolding — ✅ `frontend/`, `backend/` subdirs all exist

**NOT done — this plan covers all of it:**

- `backend/` files: zero files exist (only empty dirs)
- `frontend/` files: zero files exist (only empty dirs)
- `src/lib/db/repositories/*.repo.ts` — still original full implementations, not shims
- `src/components/admin/**/*.tsx` — still original full implementations, not shims
- `src/hooks/use-mobile.tsx` — still original, not a shim
- `src/providers/AuthProvider.tsx` — still original, not a shim
- `src/lib/admin/use-admin.ts` — still original, not a shim
- `src/components/account/AddressBook.tsx` — still original, not a shim
- `docs/FEATURE_OWNERSHIP.md` — does not exist

---

## TASK 1 — src/ files that still need to become shims

All 4 target files are already shims. **No work needed.**

- `src/lib/utils.ts` — ✅ done
- `src/lib/auth-types.ts` — ✅ done
- `src/lib/admin/auth-types.ts` — ✅ done
- `src/lib/admin/permission-labels.ts` — ✅ done

---

## TASK 2 — Backend service mirror files to create

These are mirror/re-export files in `backend/` pointing to canonical `src/lib/` files.
None exist yet; all must be created.

### 2a. backend/auth/ mirrors (4 files)

```
backend/auth/auth.ts
  → export * from "@/lib/auth";

backend/auth/auth-server.ts
  → export * from "@/lib/auth-server";

backend/auth/auth-impl.server.ts
  → export * from "@/lib/auth-impl.server";

backend/auth/session.server.ts
  → export * from "@/lib/session.server";

backend/auth/admin-auth.server.ts
  → export * from "@/lib/admin/auth.server";
```

### 2b. backend/api/admin/ mirrors (10 files)

```
backend/api/admin/login.fn.ts
  → export * from "@/lib/admin/login-fn";

backend/api/admin/logout.fn.ts
  → export * from "@/lib/admin/logout-fn";

backend/api/admin/session.fn.ts
  → export * from "@/lib/admin/session";

backend/api/admin/dashboard.fn.ts
  → export * from "@/lib/admin/dashboard";

backend/api/admin/media.fn.ts
  → export * from "@/lib/admin/media-fn";

backend/api/admin/product-schema.ts
  → export * from "@/lib/admin/product-schema";

backend/api/admin/promotions.fn.ts
  → export * from "@/lib/admin/promo-fn";

backend/api/admin/settings.fn.ts
  → export * from "@/lib/admin/settings-fn";

backend/api/admin/settings-schema.ts
  → export * from "@/lib/admin/settings-schema";

backend/api/admin/shipping.fn.ts
  → export * from "@/lib/admin/shipping-fn";

backend/api/admin/team.fn.ts
  → export * from "@/lib/admin/team-fn";

backend/api/admin/inventory.fn.ts
  → export * from "@/lib/admin/inventory-fn";
```

(12 files total in backend/api/admin/)

### 2c. backend/api/delivery/ mirrors (1 file)

```
backend/api/delivery/delivery.fn.ts
  → export * from "@/lib/delivery-fn";
```

### 2d. backend/services/ mirrors (16 files)

```
backend/services/checkout/checkout.service.ts
  → export * from "@/lib/checkout";

backend/services/checkout/payments.service.ts
  → export * from "@/lib/payments";

backend/services/delivery/delivery-location.service.ts
  → export * from "@/lib/delivery-location";

backend/services/delivery/delivery.server.ts
  → export * from "@/lib/delivery.server";

backend/services/orders/fulfilment.service.ts
  → export * from "@/lib/fulfilment";

backend/services/orders/orders.service.ts
  → export * from "@/lib/orders";

backend/services/products/listing.service.ts
  → export * from "@/lib/listing";

backend/services/products/listing-schema.ts
  → export * from "@/lib/listingSchema";

backend/services/products/products.service.ts
  → export * from "@/lib/products";

backend/services/products/brands.service.ts
  → export * from "@/lib/brands";

backend/services/promotions/promo.server.ts
  → export * from "@/lib/promo.server";

backend/services/reviews/review-photos.server.ts
  → export * from "@/lib/review-photos.server";

backend/services/reviews/reviews.server.ts
  → export * from "@/lib/reviews.server";

backend/services/cart/saved-for-later.service.ts
  → export * from "@/lib/saved-for-later";

backend/services/storefront/storefront-data.service.ts
  → export * from "@/lib/storefront-data";

backend/services/addresses/addresses.server.ts
  → export * from "@/lib/addresses.server";
```

### 2e. backend/services/media/ mirrors (1 file)

```
backend/services/media/media.service.ts
  → export * from "@/lib/admin/media.server";
```

### 2f. backend/services/variants/ mirrors (2 files)

```
backend/services/variants/variants.service.ts
  → export * from "@/lib/variants";

backend/services/variants/variant-combos.ts
  → export * from "@/lib/admin/variant-combos";
```

NOTE: `src/lib/admin/variant-combos.ts` stays canonical (test imports via relative path).
The `backend/` file is a mirror only, pointing back to src/. Do NOT make variant-combos.ts a shim.

### 2g. backend/errors/ mirrors (2 files)

```
backend/errors/error-capture.ts
  → export * from "@/lib/error-capture";

backend/errors/error-page.ts
  → export * from "@/lib/error-page";
```

### 2h. backend/utils/ mirrors (1 file)

```
backend/utils/sitemap.ts
  → export * from "@/lib/sitemap";
```

**Total new backend files: 5 (auth) + 12 (api/admin) + 1 (api/delivery) + 16 (services) + 1 (media) + 2 (variants) + 2 (errors) + 1 (utils) = 40 files**

---

## TASK 3 — Repository moves

The 13 repository files in `src/lib/db/repositories/*.repo.ts` must be **physically moved**
(copy full content to new location, replace original with re-export shim).

All current repo files are full implementations — confirmed by reading `admin-users.repo.ts`.

**Important**: shim uses `export * from "@backend/repositories/..."` — NOT a relative path.
The `@backend` alias is resolved by vite-tsconfig-paths during the app build.
Test files do NOT import repositories via relative paths (tests only use relative imports for
`src/lib/admin/product-schema`, `src/lib/admin/variant-combos`, `src/lib/delivery.server`,
`src/lib/fulfilment`, `src/lib/variants`, `src/lib/review-photos.server`, `src/lib/products`,
`src/config/store` — none are repos). So repo shims using `@backend/` are safe.

### Files to move (13 total):

| Source                                          | Destination                                            |
| ----------------------------------------------- | ------------------------------------------------------ |
| `src/lib/db/repositories/admin-users.repo.ts`   | `backend/repositories/admin-users/admin-users.repo.ts` |
| `src/lib/db/repositories/audit.repo.ts`         | `backend/repositories/audit/audit.repo.ts`             |
| `src/lib/db/repositories/brands.repo.ts`        | `backend/repositories/brands/brands.repo.ts`           |
| `src/lib/db/repositories/catalog-write.repo.ts` | `backend/repositories/catalog/catalog-write.repo.ts`   |
| `src/lib/db/repositories/categories.repo.ts`    | `backend/repositories/categories/categories.repo.ts`   |
| `src/lib/db/repositories/dashboard.repo.ts`     | `backend/repositories/dashboard/dashboard.repo.ts`     |
| `src/lib/db/repositories/homepage.repo.ts`      | `backend/repositories/homepage/homepage.repo.ts`       |
| `src/lib/db/repositories/media.repo.ts`         | `backend/repositories/media/media.repo.ts`             |
| `src/lib/db/repositories/orders.repo.ts`        | `backend/repositories/orders/orders.repo.ts`           |
| `src/lib/db/repositories/products.repo.ts`      | `backend/repositories/products/products.repo.ts`       |
| `src/lib/db/repositories/settings.repo.ts`      | `backend/repositories/settings/settings.repo.ts`       |
| `src/lib/db/repositories/shipping.repo.ts`      | `backend/repositories/shipping/shipping.repo.ts`       |
| `src/lib/db/repositories/users.repo.ts`         | `backend/repositories/users/users.repo.ts`             |

### For each moved repo file:

1. Copy full content to destination path — no import changes needed (all internal imports use `@/lib/db/...` which resolves via the existing `@/` alias)
2. Replace source file with shim:
   ```ts
   // SHIM — canonical location moved to backend/repositories/<domain>/<name>.repo.ts
   export * from "@backend/repositories/<domain>/<name>.repo";
   ```

### Barrel file to create:

```
backend/repositories/index.ts
```

Content:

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

---

## TASK 4 — Admin component moves

The 14 admin component files must be physically moved to `frontend/admin/`, with
shims left at original `src/components/admin/` paths.

**Default export check**: Searched all 14 `.tsx` files — ZERO have `export default`.
All use named exports only. Shim pattern: `export * from "@frontend/admin/..."` is sufficient.
No `export { default } from` needed.

**Import update policy**: The moved files' internal imports can stay exactly as-is.
All `@/lib/...`, `@/components/ui/...`, `@/config/...` paths remain valid via the `@/` alias.
No import paths need updating inside moved component files.

### Files to move (14 total):

| Source                                             | Destination                                  |
| -------------------------------------------------- | -------------------------------------------- |
| `src/components/admin/layout/AdminLayout.tsx`      | `frontend/admin/layout/AdminLayout.tsx`      |
| `src/components/admin/layout/AdminSidebar.tsx`     | `frontend/admin/layout/AdminSidebar.tsx`     |
| `src/components/admin/layout/AdminTopbar.tsx`      | `frontend/admin/layout/AdminTopbar.tsx`      |
| `src/components/admin/layout/AdminBreadcrumb.tsx`  | `frontend/admin/layout/AdminBreadcrumb.tsx`  |
| `src/components/admin/shared/AdminPageHeader.tsx`  | `frontend/admin/shared/AdminPageHeader.tsx`  |
| `src/components/admin/shared/AdminStates.tsx`      | `frontend/admin/shared/AdminStates.tsx`      |
| `src/components/admin/shared/ConfirmDialog.tsx`    | `frontend/admin/shared/ConfirmDialog.tsx`    |
| `src/components/admin/shared/StatsCard.tsx`        | `frontend/admin/shared/StatsCard.tsx`        |
| `src/components/admin/media/ImageField.tsx`        | `frontend/admin/media/ImageField.tsx`        |
| `src/components/admin/media/MediaPicker.tsx`       | `frontend/admin/media/MediaPicker.tsx`       |
| `src/components/admin/products/FulfilmentTabs.tsx` | `frontend/admin/products/FulfilmentTabs.tsx` |
| `src/components/admin/products/VariantsEditor.tsx` | `frontend/admin/products/VariantsEditor.tsx` |
| `src/components/admin/settings/SettingsForm.tsx`   | `frontend/admin/settings/SettingsForm.tsx`   |
| `src/components/admin/settings/SettingsTabs.tsx`   | `frontend/admin/settings/SettingsTabs.tsx`   |

### Shim content for each (replace original file):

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

### Barrel files to create (5):

**`frontend/admin/layout/index.ts`**:

```ts
export * from "./AdminLayout";
export * from "./AdminSidebar";
export * from "./AdminTopbar";
export * from "./AdminBreadcrumb";
```

**`frontend/admin/shared/index.ts`**:

```ts
export * from "./AdminPageHeader";
export * from "./AdminStates";
export * from "./ConfirmDialog";
export * from "./StatsCard";
export * from "./use-admin";
```

**`frontend/admin/media/index.ts`**:

```ts
export * from "./ImageField";
export * from "./MediaPicker";
```

**`frontend/admin/products/index.ts`**:

```ts
export * from "./FulfilmentTabs";
export * from "./VariantsEditor";
```

**`frontend/admin/settings/index.ts`**:

```ts
export * from "./SettingsForm";
export * from "./SettingsTabs";
```

---

## TASK 5 — Other frontend file moves

### 5a. AuthProvider

**Source**: `src/providers/AuthProvider.tsx`
**Destination**: `frontend/app/providers/AuthProvider.tsx`

- Copy full content to `frontend/app/providers/AuthProvider.tsx` — no import changes needed
  (imports `@/lib/auth-server` and `@/lib/auth-types` which both still resolve via `@/`)
- Replace `src/providers/AuthProvider.tsx` with shim:
  ```ts
  // SHIM — canonical location moved to frontend/app/providers/AuthProvider.tsx
  export * from "@frontend/app/providers/AuthProvider";
  ```

**Constraint check**: `src/routes/__root.tsx` (frozen) imports:

```ts
import { AuthProvider } from "@/providers/AuthProvider";
```

The shim `export * from "@frontend/..."` will re-export the named `AuthProvider` function.
Since AuthProvider uses `export function AuthProvider(...)` (confirmed: named export, not default),
`export *` covers it. ✅ No `export { default }` needed.

The `useAuth` named export is also re-exported. ✅

### 5b. use-mobile hook

**Source**: `src/hooks/use-mobile.tsx`
**Destination**: `frontend/shared/hooks/use-mobile.tsx`

- Copy full content to `frontend/shared/hooks/use-mobile.tsx`
- Replace `src/hooks/use-mobile.tsx` with shim:
  ```ts
  // SHIM — canonical location moved to frontend/shared/hooks/use-mobile.tsx
  export * from "@frontend/shared/hooks/use-mobile";
  ```

### 5c. use-admin hook

**Source**: `src/lib/admin/use-admin.ts`
**Destination**: `frontend/admin/shared/use-admin.ts`

- Copy full content to `frontend/admin/shared/use-admin.ts` — no import changes needed
  (uses `@tanstack/react-router` only, no `@/lib/` imports)
- Replace `src/lib/admin/use-admin.ts` with shim:
  ```ts
  // SHIM — canonical location moved to frontend/admin/shared/use-admin.ts
  export * from "@frontend/admin/shared/use-admin";
  ```

### 5d. AddressBook component

**Source**: `src/components/account/AddressBook.tsx`
**Destination**: `frontend/features/addresses/components/AddressBook.tsx`

- Copy full content to destination — no import changes needed
  (`@/lib/delivery-fn`, `@/components/location/LocationFields`, `@/lib/utils`, `@/components/ui/...`
  all resolve via `@/` alias)
- Replace `src/components/account/AddressBook.tsx` with shim:
  ```ts
  // SHIM — canonical location moved to frontend/features/addresses/components/AddressBook.tsx
  export * from "@frontend/features/addresses/components/AddressBook";
  ```

Note: `AddressBook` uses `export function AddressBook(...)` (named export, confirmed). ✅

### Barrel files to create (1):

**`frontend/features/addresses/components/index.ts`**:

```ts
export * from "./AddressBook";
```

---

## TASK 6 — Barrel index files to create

Remaining barrels not yet covered in Tasks 3-5:

**`frontend/app/providers/index.ts`**:

```ts
export * from "./AuthProvider";
```

**`frontend/shared/hooks/index.ts`**:

```ts
export * from "./use-mobile";
```

**`frontend/admin/shared/index.ts`** (also includes use-admin which moves in Task 5c):

```ts
export * from "./AdminPageHeader";
export * from "./AdminStates";
export * from "./ConfirmDialog";
export * from "./StatsCard";
export * from "./use-admin";
```

Note: The `frontend/admin/shared/index.ts` barrel is listed under Task 4 but must include
`use-admin` (moved in Task 5c). Write it after both moves are done.

---

## TASK 7 — scripts/db/seed.ts

`scripts/db/seed.ts` — ✅ **already exists with full content**. No updates needed.
`package.json` db:seed script — ✅ **already updated**. No changes needed.

---

## TASK 8 — docs/FEATURE_OWNERSHIP.md

Does not exist. Must be created.

**File**: `docs/FEATURE_OWNERSHIP.md`

The file should map each feature/domain to its canonical directory after the restructure:

```markdown
# Feature Ownership Map

Maps each LightMart feature domain to its canonical directory in the restructured codebase.

## Frontend (UI Components)

| Feature                   | Canonical Path                            | Src shim                         |
| ------------------------- | ----------------------------------------- | -------------------------------- |
| Admin layout              | `frontend/admin/layout/`                  | `src/components/admin/layout/`   |
| Admin shared components   | `frontend/admin/shared/`                  | `src/components/admin/shared/`   |
| Admin media components    | `frontend/admin/media/`                   | `src/components/admin/media/`    |
| Admin products components | `frontend/admin/products/`                | `src/components/admin/products/` |
| Admin settings components | `frontend/admin/settings/`                | `src/components/admin/settings/` |
| Auth context provider     | `frontend/app/providers/`                 | `src/providers/`                 |
| Address book              | `frontend/features/addresses/components/` | `src/components/account/`        |
| Mobile hook               | `frontend/shared/hooks/`                  | `src/hooks/`                     |
| Admin permission hook     | `frontend/admin/shared/use-admin.ts`      | `src/lib/admin/use-admin.ts`     |

## Backend (Repositories)

| Feature            | Canonical Path                      | Src shim                                        |
| ------------------ | ----------------------------------- | ----------------------------------------------- |
| Admin users repo   | `backend/repositories/admin-users/` | `src/lib/db/repositories/admin-users.repo.ts`   |
| Audit log repo     | `backend/repositories/audit/`       | `src/lib/db/repositories/audit.repo.ts`         |
| Brands repo        | `backend/repositories/brands/`      | `src/lib/db/repositories/brands.repo.ts`        |
| Catalog write repo | `backend/repositories/catalog/`     | `src/lib/db/repositories/catalog-write.repo.ts` |
| Categories repo    | `backend/repositories/categories/`  | `src/lib/db/repositories/categories.repo.ts`    |
| Dashboard repo     | `backend/repositories/dashboard/`   | `src/lib/db/repositories/dashboard.repo.ts`     |
| Homepage repo      | `backend/repositories/homepage/`    | `src/lib/db/repositories/homepage.repo.ts`      |
| Media repo         | `backend/repositories/media/`       | `src/lib/db/repositories/media.repo.ts`         |
| Orders repo        | `backend/repositories/orders/`      | `src/lib/db/repositories/orders.repo.ts`        |
| Products repo      | `backend/repositories/products/`    | `src/lib/db/repositories/products.repo.ts`      |
| Settings repo      | `backend/repositories/settings/`    | `src/lib/db/repositories/settings.repo.ts`      |
| Shipping repo      | `backend/repositories/shipping/`    | `src/lib/db/repositories/shipping.repo.ts`      |
| Users repo         | `backend/repositories/users/`       | `src/lib/db/repositories/users.repo.ts`         |

## Backend (Services — mirror navigation only)

These files remain canonical in `src/lib/`. The `backend/services/` paths are mirrors for developer navigation.

| Feature         | Canonical Path                                               |
| --------------- | ------------------------------------------------------------ |
| Auth            | `src/lib/auth.ts`, `src/lib/auth-server.ts`, etc.            |
| Checkout        | `src/lib/checkout.ts`                                        |
| Payments        | `src/lib/payments.ts`                                        |
| Orders          | `src/lib/orders.ts`                                          |
| Products        | `src/lib/products.ts`                                        |
| Delivery        | `src/lib/delivery.server.ts`, `src/lib/delivery-location.ts` |
| Promotions      | `src/lib/promo.server.ts`                                    |
| Reviews         | `src/lib/reviews.server.ts`                                  |
| Variants        | `src/lib/variants.ts`, `src/lib/admin/variant-combos.ts`     |
| Saved for later | `src/lib/saved-for-later.ts`                                 |
| Storefront data | `src/lib/storefront-data.ts`                                 |
| Brands          | `src/lib/brands.ts`                                          |
| Sitemap         | `src/lib/sitemap.ts`                                         |

## Shared (Types + Utilities — canonical)

| Feature           | Canonical Path                          | Src shim                             |
| ----------------- | --------------------------------------- | ------------------------------------ |
| cn() utility      | `shared/utils/cn.ts`                    | `src/lib/utils.ts`                   |
| Auth types        | `shared/types/auth.types.ts`            | `src/lib/auth-types.ts`              |
| Admin auth types  | `shared/types/admin-auth.types.ts`      | `src/lib/admin/auth-types.ts`        |
| Permission labels | `shared/constants/permission-labels.ts` | `src/lib/admin/permission-labels.ts` |

## Frozen (Never Modify)

- `src/routes/` — TanStack Start routing (all routes)
- `src/styles.css`, `src/routes/__root.tsx`
- `src/components/cart/`, `checkout/`, `header/`, `home/`, `shop/`, `category/`, `product/`
- `src/providers/StoreProvider.tsx`, `src/lib/cart.tsx`, `src/lib/wishlist.tsx`
- `src/lib/db/schema/`, `src/lib/db/migrations/`
- `src/lib/delivery-location.ts` (imported by frozen ProductBuyBox.tsx)

## Where to Put New Code

| New code type                    | Where to create it                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------------------- |
| New admin UI component           | `frontend/admin/<domain>/`                                                                |
| New storefront feature component | `frontend/features/<feature>/components/`                                                 |
| New React hook                   | `frontend/shared/hooks/` or `frontend/admin/shared/`                                      |
| New repository                   | `backend/repositories/<domain>/`                                                          |
| New server-side service          | `backend/services/<domain>/` (then add to tsconfig include is auto via `backend/**/*.ts`) |
| New API server function          | `backend/api/admin/` or `backend/api/delivery/`                                           |
| New shared type                  | `shared/types/`                                                                           |
| New shared constant              | `shared/constants/`                                                                       |
| New DB schema change             | `src/lib/db/schema/` (drizzle-kit requirement)                                            |
```

---

## TASK 9 — TypeScript verification plan

Run these commands in order, fixing any errors before proceeding to the next:

### Step 1 — after TASK 2 (backend mirrors created)

```
bunx tsc --noEmit
```

Expected: 0 errors. The mirror files are pure re-exports; if any fail, it means an `@/lib/` import path is wrong in a mirror.

### Step 2 — after TASK 3 (repos moved, shims in place)

```
bunx tsc --noEmit
```

Expected: 0 errors. All consumers of `src/lib/db/repositories/*.repo.ts` still resolve via shims.

### Step 3 — after TASK 4 + TASK 5 (all frontend moves done)

```
bunx tsc --noEmit
```

Expected: 0 errors. All admin component consumers still resolve via shims.

### Step 4 — full build

```
bun run build
```

Expected: exits 0.

### Step 5 — tests

```
bun run test
```

Expected: all tests pass. Key test file `tests/phase1.test.ts` uses relative imports for:

- `../src/lib/admin/product-schema` — stays canonical in src/
- `../src/lib/admin/variant-combos` — stays canonical in src/ (NOT moved, only mirrored)
- `../src/lib/delivery.server` — stays canonical in src/
- `../src/lib/fulfilment` — stays canonical in src/
- `../src/lib/variants` — stays canonical in src/
- `../src/lib/review-photos.server` — stays canonical in src/
- `../src/lib/products` — stays canonical in src/
- `../src/config/store` — stays canonical in src/

None of these files are moved. All tests should pass without modification.

---

## Execution Order

Execute in this order. Each task leaves the codebase buildable.

1. **TASK 2** — Create all 40 backend mirror files (pure additions, nothing breaks)
   Verify: `bunx tsc --noEmit`

2. **TASK 3** — Move 13 repo files to backend/repositories/, replace originals with shims,
   create `backend/repositories/index.ts` barrel
   Verify: `bunx tsc --noEmit`

3. **TASK 4** — Move 14 admin components to frontend/admin/, replace originals with shims,
   create 5 barrel index files
   Verify: `bunx tsc --noEmit`

4. **TASK 5** — Move AuthProvider, use-mobile, use-admin, AddressBook to frontend/;
   replace originals with shims; create `frontend/features/addresses/components/index.ts`
   Verify: `bunx tsc --noEmit`

5. **TASK 6** — Create remaining barrel index files:
   `frontend/app/providers/index.ts`, `frontend/shared/hooks/index.ts`
   (note: `frontend/admin/shared/index.ts` must include use-admin from Task 5 — write it last)
   Verify: `bunx tsc --noEmit`

6. **TASK 8** — Create `docs/FEATURE_OWNERSHIP.md`
   No verification needed (documentation only)

7. **Final verification** — `bun run build` then `bun run test`

---

## Files NOT to Touch

These stay exactly as they are:

- `src/lib/admin/variant-combos.ts` — stays canonical (test relative import)
- `src/lib/admin/product-schema.ts` — stays canonical (test relative import)
- `src/lib/delivery-location.ts` — stays canonical (frozen storefront component import)
- `src/lib/fulfilment.ts` — stays canonical (test + frozen storefront)
- `src/lib/products.ts` — stays canonical (test + storefront routes)
- `src/lib/variants.ts` — stays canonical (test)
- `src/lib/delivery.server.ts` — stays canonical (test)
- `src/lib/review-photos.server.ts` — stays canonical (test)
- All `src/routes/**` — frozen
- All `src/components/` non-admin files — frozen
- `src/providers/StoreProvider.tsx` — frozen
- `src/lib/cart.tsx`, `src/lib/wishlist.tsx` — frozen
- `tsconfig.json` — already done
- `package.json` — already done
- `scripts/db/seed.ts` — already done
