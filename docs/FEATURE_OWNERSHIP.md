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

| New code type                    | Where to create it                                   |
| -------------------------------- | ---------------------------------------------------- |
| New admin UI component           | `frontend/admin/<domain>/`                           |
| New storefront feature component | `frontend/features/<feature>/components/`            |
| New React hook                   | `frontend/shared/hooks/` or `frontend/admin/shared/` |
| New repository                   | `backend/repositories/<domain>/`                     |
| New server-side service          | `backend/services/<domain>/`                         |
| New API server function          | `backend/api/admin/` or `backend/api/delivery/`      |
| New shared type                  | `shared/types/`                                      |
| New shared constant              | `shared/constants/`                                  |
| New DB schema change             | `src/lib/db/schema/` (drizzle-kit requirement)       |
