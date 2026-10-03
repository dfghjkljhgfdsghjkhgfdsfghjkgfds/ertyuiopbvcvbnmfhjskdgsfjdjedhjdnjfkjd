---
inclusion: always
---

# LightMart Admin Panel — Project Overview & Non-Negotiables

## Project Goal

Build a **production-grade admin panel** integrated into the existing LightMart e-commerce codebase.

The admin panel gives store operators full control over products, categories, brands, banners, orders, customers, reviews, vouchers, inventory, shipping, tax, payment methods, and store settings — all of which immediately reflect on the live public storefront without requiring a code deployment.

---

## Tech Stack (locked)

| Layer            | Technology                                                       |
| ---------------- | ---------------------------------------------------------------- |
| Framework        | React 19 + TanStack Start                                        |
| Routing          | TanStack Router (file-based, `src/routes/admin/`)                |
| Database         | libSQL / Turso (SQLite-compatible) via Drizzle ORM               |
| ORM              | Drizzle ORM — schema in `src/lib/db/schema.ts`                   |
| Auth             | JWT (existing `jose` + `bcryptjs`) extended with `role` claim    |
| Server functions | `createServerFn()` — same pattern as storefront                  |
| Styling          | Tailwind CSS v4 + existing design tokens (no new CSS frameworks) |
| UI primitives    | Existing Radix UI + shadcn/ui components                         |
| Media storage    | Cloudflare R2 in production; `public/uploads/` in development    |
| Charts           | `recharts` (already installed)                                   |
| Tables           | `@tanstack/react-table`                                          |
| File uploads     | `react-dropzone`                                                 |

Do not introduce a different database, ORM, CSS framework, or state management library without an explicit decision to do so.

---

## Admin Route Namespace

All admin routes live under `/admin/*`. The admin panel has its own root layout (`src/routes/admin/__root.tsx`) with sidebar navigation, breadcrumbs, and a top bar. It shares **no layout components** with the public storefront.

The public storefront routes (`/`, `/shop`, `/product/:id`, `/cart`, `/checkout`, `/auth`, etc.) are untouched.

---

## Non-Negotiables

These rules apply to every task, every file, and every session. They override convenience shortcuts.

### Storefront

- **Never redesign, restyle, replace, or unnecessarily modify the existing public storefront.**
- Never remove existing storefront features, routes, or components.
- Never change the storefront's visual language, typography, color tokens, or responsive behavior.
- The only permitted storefront changes are minimal data-layer wiring so DB-managed content appears on the live site.

### Data integrity

- **Admin changes must update the real shared database.**
- The public storefront must read from the same production database that the admin panel writes to.
- No fake in-memory production data (the existing in-memory `userStore`, `orderStore`, `inventoryDeltas` Maps must be replaced by the DB in production).
- No hardcoded admin-only sample data in production code paths.
- No `localStorage` as the source of truth for any business data (cart UX is acceptable; order history, product data, settings — never).
- No mock APIs in production paths. Mocks are acceptable only in test files.

### Statistics & dashboards

- **No fake dashboard statistics.** Every metric on the admin dashboard must be calculated from real database queries.
- Never hardcode numbers like "Total Orders: 142" or "Revenue: Rs. 84,000" into components.
- All KPI cards, charts, and reports must have a clear data source (a named server function that queries the DB).

---

## Implementation Phases

| Phase                   | Scope                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1 — Foundation          | Drizzle schema, migrations, seed from static data, DB-backed auth + orders, admin auth guard, admin layout scaffold |
| 2 — Admin Core          | Admin login, dashboard KPIs, product CRUD, image upload, category/brand management                                  |
| 3 — Orders & Customers  | Order list + status management, inventory log, customer list + order history                                        |
| 4 — Content Management  | Hero banners, promo strip, featured sections, category spotlights, storefront DB cutover                            |
| 5 — Commerce Features   | Vouchers, review moderation, shipping zones, tax rules, payment config                                              |
| 6 — Reports & Hardening | Sales reports, audit log viewer, staff management, E2E tests, security review                                       |

Work through phases in order. Do not start a later phase if an earlier phase has unresolved broken functionality.

---

## File Ownership

| Path                          | Owner                      | Rules                                                        |
| ----------------------------- | -------------------------- | ------------------------------------------------------------ |
| `src/routes/` (non-admin)     | Storefront — frozen        | No changes except data-layer wiring                          |
| `src/components/` (non-admin) | Storefront — frozen        | No changes                                                   |
| `src/config/`                 | Shared — careful           | Only add DB-fallback paths, never remove static fallbacks    |
| `src/lib/`                    | Shared — extend carefully  | Add new files; modify existing only when explicitly required |
| `src/lib/db/`                 | Admin project — owns fully | All Drizzle schema, client, migrations, seed                 |
| `src/routes/admin/`           | Admin project — owns fully | All admin routes                                             |
| `src/components/admin/`       | Admin project — owns fully | All admin UI components                                      |
| `.kiro/steering/`             | Documentation — permanent  | Update when architecture decisions change; never delete      |
