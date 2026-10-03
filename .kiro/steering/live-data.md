---
inclusion: always
---

# Live Data & Realtime Synchronization

## The Core Requirement

**When an admin changes any data — product, category, brand, banner, homepage section, promo strip, order, review, settings — the public storefront must reflect that change without requiring a manual code deployment or a server restart.**

This is the fundamental contract that separates a real admin panel from a content editor that writes to static files.

---

## How the Storefront Reads Live Data

### Phase 1: Environment-flagged bridge (migration period)

During the static-to-DB migration, the storefront data helpers use an environment flag:

```ts
// src/lib/products.ts — the bridge pattern
export async function getPublishedProducts(): Promise<Product[]> {
  if (process.env["USE_DB"] === "true") {
    return getPublishedProductsFromDB(); // DB path — live data
  }
  return products.filter((p) => p.isPublished); // static fallback — dev only
}
```

The same bridge applies to brands, categories, and banners.

Once `USE_DB=true` is set in production, the static arrays are only used as a dev fallback. They must never be the data source in production.

### Phase 2: Full DB (steady state)

After all data is in the DB and the storefront reads from it, the static arrays in `src/lib/products.ts`, `src/lib/brands.ts`, and the config files become redundant. They are kept as dev fallbacks only. Production always reads from the DB.

---

## Cache Invalidation Strategy

### TanStack Query on the storefront

The public storefront uses TanStack Query for data fetching. Query keys must be structured so that admin writes can invalidate them:

```ts
// Query key conventions
[
  "products",
  "list",
  { category, page, sort },
] // product listing
[
  ("products", "detail", productId)
] // product detail page
[
  ("categories", "tree")
] // navigation categories
[
  ("brands", "featured")
] // homepage brands
[
  ("banners", "hero")
] // hero carousel
[
  ("banners", "promo")
] // promo strip
[
  ("sections", "featured")
] // featured product sections
[("settings", "store")]; // store config
```

### Invalidation on admin writes

Every admin server function that mutates data must increment a version counter or return a cache-busting signal that the client can use to invalidate its TanStack Query cache.

For the initial implementation, **polling is the default strategy**:

| Data type                             | Storefront refetch interval |
| ------------------------------------- | --------------------------- |
| Products / categories / brands        | 60 seconds                  |
| Hero banners / promo strip / sections | 120 seconds                 |
| Store settings                        | 300 seconds                 |
| Orders (admin panel only)             | 30 seconds                  |
| Low-stock alerts (admin panel only)   | 60 seconds                  |

Configure `refetchInterval` on TanStack Query `useQuery` calls in storefront data hooks. This ensures content changes appear on the storefront within the interval without any extra infrastructure.

### On-demand invalidation (Phase 4+)

When polling latency is too high for content changes, use TanStack Start's Server-Sent Events (SSE) to push an invalidation signal:

1. Admin writes a product → server increments a `last_updated` timestamp in `store_settings`.
2. SSE route streams the current `last_updated` value to connected storefront clients every 10 seconds.
3. Storefront client compares the received timestamp to the last-known value.
4. On mismatch, call `queryClient.invalidateQueries()` for the affected query keys.

This requires no new infrastructure — only a new TanStack Start streaming route.

---

## No Fake Data Rules

These rules apply in every session, to every file, for the lifetime of this project.

### Prohibited patterns

```ts
// ❌ NEVER — fake static stats
const totalOrders = 142;
const revenue = 84000;

// ❌ NEVER — hardcoded admin demo content
const recentOrders = [{ id: "LM-20260930-DEMO1", status: "pending", total: 2450 }];

// ❌ NEVER — mock API responses in production paths
const products = USE_MOCK ? mockProducts : await fetchProducts();

// ❌ NEVER — localStorage as business data source
const orders = JSON.parse(localStorage.getItem("orders") ?? "[]");
```

### Required patterns

```ts
// ✅ CORRECT — real DB query, real data
const { totalOrders, revenue } = await getDashboardStats();
// where getDashboardStats() runs COUNT(*) and SUM(order_total) against the DB

// ✅ CORRECT — real order list from DB
const orders = await listOrders({ page: 1, limit: 20 });

// ✅ CORRECT — data fetched from server
const { data: products } = useQuery({
  queryKey: ["products", "list", filters],
  queryFn: () => getProducts({ data: filters }),
});
```

### Empty states are real states

When the DB returns zero rows (no orders yet, no products yet, no reviews pending), show a proper empty state component. Do not fill empty states with fake placeholder data.

```tsx
// ✅ CORRECT — honest empty state
{
  orders.length === 0 && (
    <EmptyState
      title="No orders yet"
      description="Orders placed by customers will appear here."
      icon={<ShoppingBag />}
    />
  );
}
```

### Loading states must reflect real async operations

Every data-fetching component must show a loading skeleton while the TanStack Query request is in-flight. Never show a "loaded" state before the data has actually arrived.

---

## Order Status Synchronization

When an admin changes an order status (e.g. `pending` → `confirmed` → `shipped`):

1. The server function writes the new status to `orders.status`.
2. A new row is inserted into `order_status_history`.
3. An audit log entry is written.
4. The order's `updated_at` is set to `now`.

The customer's order history page (`/account/orders`) reads live from the DB. The customer sees the updated status on next page load or within the polling interval — no separate notification system is required in Phase 1.

---

## Settings Synchronization

Store settings managed in `/admin/settings/general` (name, tagline, currency, contact, social, shipping thresholds, tax rates, etc.) are stored in the `store_settings` DB table as key/value rows.

The storefront reads settings by calling a server function (or loaderFn) that queries `store_settings` at request time — it does not import from `src/config/store.ts` in production.

The `src/config/store.ts` `storeConfig` object remains as:

1. The TypeScript type contract for what settings exist.
2. The dev fallback when `USE_DB` is not set.
3. The source of default values used in the seed script.

The `storeConfig` object is never the authoritative source in production.

---

## Inventory Synchronization

When an order is placed:

1. `order_items` are inserted.
2. `products.stock_qty` (and `product_variants.stock_qty` where applicable) is decremented in the same DB transaction.
3. An `inventory_logs` entry is written with `reason: 'sale'`, `reference: orderId`.

When an admin manually adjusts stock in `/admin/inventory`:

1. The server function validates the new quantity.
2. `products.stock_qty` is updated.
3. An `inventory_logs` entry is written with `reason: 'adjustment'`, `reference: 'manual'`, `changed_by: adminId`.

The storefront product detail page reads `stock_qty` from the DB at render time. Low-stock badges on the storefront reflect real DB inventory.
