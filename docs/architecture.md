# LightMart — Architecture Overview

## Directory Structure

```
lightmart/
├── src/                          ← TanStack Start canonical source (framework-constrained)
│   ├── routes/                   ← All routes STAY here (TanStack routing requirement — never move)
│   ├── components/               ← Storefront components (frozen) + shims for moved admin components
│   │   ├── admin/                ← Shims → frontend/admin/ (canonical)
│   │   ├── cart/, checkout/, header/, home/, product/, shop/, category/  ← FROZEN storefront
│   │   ├── account/              ← Shim → frontend/features/addresses/
│   │   ├── location/, seo/       ← Stay (used by frozen components)
│   │   └── ui/                   ← shadcn/ui primitives (never moves)
│   ├── lib/                      ← Service files; some canonical, some are shims
│   │   ├── admin/                ← Admin lib files (canonical; backend/ has mirrors)
│   │   ├── db/
│   │   │   ├── schema/           ← CANONICAL Drizzle schema (drizzle-kit reads here — never move)
│   │   │   ├── migrations/       ← Immutable migration files
│   │   │   ├── repositories/     ← Shims → backend/repositories/ (canonical)
│   │   │   ├── client.ts         ← Canonical DB client
│   │   │   └── errors.ts         ← Canonical DB errors
│   │   ├── utils.ts              ← SHIM → shared/utils/cn
│   │   ├── auth-types.ts         ← SHIM → shared/types/auth.types
│   │   └── [other lib files]     ← Canonical; backend/ has navigation mirrors
│   ├── config/                   ← Canonical config; shared/constants/ has mirrors
│   ├── hooks/                    ← Shim for use-mobile → frontend/shared/hooks/
│   ├── providers/                ← Shim for AuthProvider → frontend/app/providers/
│   ├── server.ts, start.ts       ← Server entry points (stay at src/)
│   └── styles.css                ← FROZEN
│
├── frontend/                     ← NEW: UI logic organized by feature (canonical for new UI)
│   ├── app/
│   │   ├── providers/            ← AuthProvider (canonical new location)
│   │   ├── routes/               ← (empty; for future route-level UI components)
│   │   └── layouts/              ← (empty; for future layout components)
│   ├── admin/
│   │   ├── layout/               ← AdminLayout, AdminSidebar, AdminTopbar, AdminBreadcrumb (canonical)
│   │   ├── shared/               ← Shared admin components, use-admin hook (canonical)
│   │   ├── media/                ← ImageField, MediaPicker (canonical)
│   │   ├── products/             ← FulfilmentTabs, VariantsEditor (canonical)
│   │   └── settings/             ← SettingsForm, SettingsTabs (canonical)
│   ├── features/
│   │   ├── addresses/components/ ← AddressBook (canonical)
│   │   ├── products/             ← (future: product detail components)
│   │   ├── cart/                 ← (future: cart components)
│   │   ├── checkout/             ← (future: checkout components)
│   │   └── [others]              ← (future feature modules)
│   └── shared/
│       └── hooks/                ← use-mobile hook (canonical)
│
├── backend/                      ← NEW: Server-side logic organized by domain
│   ├── auth/                     ← Mirror re-exports → src/lib/auth* files
│   ├── api/
│   │   ├── admin/                ← Mirror re-exports → src/lib/admin/*-fn.ts files
│   │   └── delivery/             ← Mirror re-export → src/lib/delivery-fn.ts
│   ├── repositories/             ← CANONICAL home for new repo files
│   │   ├── admin-users/          ← admin-users.repo.ts (canonical)
│   │   ├── audit/                ← audit.repo.ts (canonical)
│   │   ├── brands/               ← brands.repo.ts (canonical)
│   │   ├── catalog/              ← catalog-write.repo.ts (canonical)
│   │   ├── categories/           ← categories.repo.ts (canonical)
│   │   ├── dashboard/            ← dashboard.repo.ts (canonical)
│   │   ├── homepage/             ← homepage.repo.ts (canonical)
│   │   ├── media/                ← media.repo.ts (canonical)
│   │   ├── orders/               ← orders.repo.ts (canonical)
│   │   ├── products/             ← products.repo.ts (canonical)
│   │   ├── settings/             ← settings.repo.ts (canonical)
│   │   ├── shipping/             ← shipping.repo.ts (canonical)
│   │   └── users/                ← users.repo.ts (canonical)
│   ├── services/                 ← Mirror re-exports → src/lib/ service files
│   ├── errors/                   ← Mirror re-exports → src/lib/error-*.ts
│   └── utils/                    ← Mirror re-exports → src/lib/sitemap.ts etc.
│
├── shared/                       ← NEW: Shared types, constants, utilities (cross-layer)
│   ├── types/
│   │   ├── auth.types.ts         ← UserRole, User, PublicUser, AuthTokens, JWTPayload (CANONICAL)
│   │   └── admin-auth.types.ts   ← AdminSession, ADMIN_ROLE_VALUES, isAdminRole (CANONICAL)
│   ├── constants/
│   │   ├── permission-labels.ts  ← PERMISSION_GROUPS, PERMISSION_LABELS (CANONICAL)
│   │   ├── store.config.ts       ← Mirror → src/config/store.ts
│   │   ├── categories.config.ts  ← Mirror → src/config/categories.ts
│   │   └── banners.config.ts     ← Mirror → src/config/banners.ts
│   └── utils/
│       └── cn.ts                 ← cn() Tailwind class merging utility (CANONICAL)
│
├── database/                     ← NEW: Navigation mirrors for DB layer
│   ├── schema/                   ← Mirror re-exports → src/lib/db/schema/ (navigation only)
│   ├── client/                   ← Mirror re-export → src/lib/db/client.ts
│   ├── utils/                    ← Mirror re-export → src/lib/db/errors.ts
│   ├── migrations/README.md      ← Points to src/lib/db/migrations/
│   └── seeds/README.md           ← Points to scripts/db/seed.ts
│
├── scripts/
│   └── db/
│       └── seed.ts               ← Canonical seed entry point (copy of src/lib/db/seed.ts)
│
└── docs/                         ← Architecture and convention docs
```

---

## The Shim Pattern

When a file moves to a new canonical location, the **original path keeps working** via a shim — a one-line re-export file:

```ts
// src/lib/utils.ts — SHIM (original path, now a re-export)
export * from "@shared/utils/cn";
```

This means:

- All existing code that imports from `@/lib/utils` continues to work with zero changes.
- New code should import from `@shared/utils/cn` or `@shared/utils`.
- The build bundles only one copy of the actual code.

---

## Mirror vs Canonical

| Term          | Meaning                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------ |
| **Canonical** | The file that contains the actual implementation. Edit here.                               |
| **Shim**      | Original path, re-exports from canonical. Exists so old imports keep working.              |
| **Mirror**    | New path, re-exports from canonical. Exists for developer navigation in the new structure. |

In `database/`, `backend/api/`, `backend/auth/`, and `backend/services/`, most files are **mirrors** — they re-export from `src/lib/`. The actual implementations remain in `src/lib/` because frozen storefront files and tests depend on those exact paths.

In `shared/types/`, `shared/utils/`, `shared/constants/permission-labels.ts`, and `backend/repositories/`, the new location IS canonical — the original `src/lib/` path is now the shim.

---

## Where to Put New Code

| New code type                                  | Where it lives                                          |
| ---------------------------------------------- | ------------------------------------------------------- |
| New admin UI component                         | `frontend/admin/<section>/`                             |
| New storefront UI component                    | `src/components/<feature>/` (per storefront rules)      |
| New shared React hook                          | `frontend/shared/hooks/`                                |
| New admin hook                                 | `frontend/admin/shared/`                                |
| New shared TypeScript type                     | `shared/types/`                                         |
| New shared constant                            | `shared/constants/`                                     |
| New utility function                           | `shared/utils/`                                         |
| New DB repository                              | `backend/repositories/<domain>/`                        |
| New server function wrapper (`*-fn.ts`)        | `src/lib/admin/` (must stay importable by routes)       |
| New server-only implementation (`*.server.ts`) | `src/lib/admin/` or `backend/services/<domain>/`        |
| New TanStack route                             | `src/routes/` (framework requirement — never elsewhere) |

---

## What Cannot Change

- `src/routes/` — TanStack Start routing, never reorganize
- `src/lib/db/schema/` — drizzle-kit reads from here, never move or rename
- `src/lib/db/migrations/` — immutable migration files
- `src/components/ui/` — shadcn/ui primitives, referenced by `components.json`
- `src/styles.css`, `src/routes/__root.tsx`, `src/providers/StoreProvider.tsx` — frozen storefront
- `src/lib/cart.tsx`, `src/lib/wishlist.tsx`, `src/lib/lovable-error-reporting.ts` — frozen

---

## TypeScript Path Aliases

| Alias         | Resolves to    |
| ------------- | -------------- |
| `@/*`         | `./src/*`      |
| `@frontend/*` | `./frontend/*` |
| `@backend/*`  | `./backend/*`  |
| `@shared/*`   | `./shared/*`   |
| `@database/*` | `./database/*` |

`vite-tsconfig-paths` (already installed via `@lovable.dev/vite-tanstack-config`) reads these aliases automatically from `tsconfig.json`.

**Do not modify `vite.config.ts`** — the wrapper handles alias resolution.
