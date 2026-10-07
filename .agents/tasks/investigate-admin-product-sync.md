# Investigation: Why Admin-Added Products Don't Appear on the Storefront

## Summary Answer

**Root cause: The DB has `USE_DB=true`, the admin panel correctly writes products to `dev.db`, the storefront correctly reads from `dev.db` via server functions — BUT there is a type/field shape mismatch between the DB product rows (`AssembledProduct` from `products.repo.ts`) and the static `Product` type from `src/lib/products.ts` that the storefront filtering/display code expects.**

When the storefront fetches products from the DB and passes them to `filterProducts()` in `src/lib/listing.ts`, the filter checks `p.categorySlug` and `p.brand` — fields that **do not exist** on DB rows. DB rows have `categoryId` and `brandId` instead. So category/brand filtering silently returns no results. On the homepage, sections using strategies like `"on-sale"` would work, but many sections won't show DB products correctly.

There are **two concrete problems**:

1. **Shape mismatch**: `AssembledProduct` (DB) has `categoryId`, `brandId`, `badgeTone`/`badgeLabel` (flat fields) — the static `Product` shape has `categorySlug`, `brand` (string name), and a nested `badge: { label, tone }` object, plus a nested `shipping: { weightKg, freeShipping }`. The storefront components and filter logic use the static shape. DB products are missing these fields so components and filters silently fail/skip them.

2. **staleTime caching**: The shop's `useQuery` uses `staleTime: 30_000` (30 seconds). After adding a product in the admin, the storefront won't refetch for up to 30 seconds. This is minor but can confuse testing.

---

## Evidence

### How the admin panel adds products

**File:** `src/routes/admin/products/$id.tsx` — `upsertProduct` server function (line ~180)

1. Calls `requireAdmin()` + `requirePermission(admin, "products.create")`
2. Calls `dbCreateProduct(payload)` from `src/lib/db/repositories/catalog-write.repo.ts`
3. `dbCreateProduct` writes to the `products` table in `dev.db` using Drizzle ORM
4. Writes audit log entry
5. Returns `{ success: true, id: created.id }`

The admin write is confirmed working: querying `dev.db` directly shows `smart-street-light` (id) / "Smart Street light" (name) added on `2026-10-03T11:52:37` with `is_published=1`.

### How the storefront fetches products

**File:** `src/routes/shop.tsx` — `getAllStorefrontProducts` server function (line ~36)

```ts
const getAllStorefrontProducts = createServerFn({ method: "GET" }).handler(async () => {
  const USE_DB = process.env["USE_DB"] === "true";
  if (!USE_DB) {
    const { getPublishedProducts } = await import("@/lib/products");
    return getPublishedProducts(); // static array
  }
  const { dbGetPublishedProducts } = await import("@/lib/db/repositories/products.repo");
  return dbGetPublishedProducts(); // ← DB path when USE_DB=true
});
```

**File:** `src/lib/storefront-data.ts` — same pattern for homepage `ProductSection` components. All storefront server functions check `USE_DB` and delegate to `products.repo.ts` when true.

### Database configuration

- **`.env` contains:** `USE_DB=true`, `DATABASE_URL=file:./dev.db`, `NODE_ENV=<set>`
- **`dev.db` exists** (761,856 bytes) at project root
- **DB product count:** 10 total (not deleted), 10 published — including the recently added `smart-street-light`

### The shape mismatch (the real bug)

**Static `Product` type** (`src/lib/products.ts`):

```ts
type Product = {
  id: string
  categorySlug: string          // ← used by filterProducts()
  subCategorySlug: string | null // ← used by filterProducts()
  brand: string | null          // ← used by filterProducts(), ProductCard
  badge: ProductBadge | null    // ← nested object { label, tone }
  shipping: ProductShipping     // ← nested object { weightKg, freeShipping }
  images: ProductImage[]        // ← array of { url, alt, isPrimary }
  ...
}
```

**DB `AssembledProduct` type** (`src/lib/db/repositories/products.repo.ts`):

```ts
type AssembledProduct = Product & {
  // ← Drizzle Product from schema, NOT lib/products.ts Product
  images: ProductImage[]; // DB image rows (has sortOrder, id, etc.)
  attributes: (ProductAttribute & { options: AttributeOption[] })[];
  variants: ProductVariant[];
};
```

The DB schema `Product` (inferred from `catalog.ts`) has:

- `categoryId` (not `categorySlug`)
- `brandId` (not `brand`)
- `badgeLabel` + `badgeTone` (flat, not nested `badge: { label, tone }`)
- `weightKg` + `freeShipping` (flat, not nested `shipping: { weightKg, freeShipping }`)
- `tags` as a JSON string (not `string[]`)

### Filter code that breaks with DB products

**File:** `src/lib/listing.ts` (used by `shop.tsx`)

```ts
// line 32 — looks for p.categorySlug — UNDEFINED on DB products
if (search.cat && p.categorySlug !== search.cat) return false;
// line 33
if (search.sub && p.subCategorySlug !== search.sub) return false;
// line 38 — looks for p.brand — UNDEFINED on DB products
if (brands.length > 0 && !brands.includes((p.brand ?? "").toLowerCase())) return false;
```

Since `p.categorySlug` is `undefined` on DB rows, `search.cat !== undefined` filters out ALL DB products when browsing a category page. Even on the `/shop` all-products page, `p.brand` being `undefined` means brand filtering breaks.

### getPrimaryImage also breaks

**File:** `src/lib/products.ts` — `getPrimaryImage(product)`:

```ts
export function getPrimaryImage(product: Product): string {
  const primary = product.images.find((img) => img.isPrimary);
  return primary?.url ?? product.images[0]?.url ?? "";
}
```

DB image rows from `products.repo.ts` have `isPrimary` as a boolean field — this part actually works. But since `ProductCard` types its `product` prop as `Product` (static type), TypeScript would normally catch this at compile time. In practice, because the server functions return `any`-compatible JSON, the type mismatch is invisible at runtime until a field is accessed.

### Homepage sections

**File:** `src/routes/index.tsx`

The homepage uses `featuredSections` from `src/config/banners.ts` (static config) and passes them to `<ProductSection config={...} />`. Inside `ProductSection`, it calls `getStorefrontBestSellingProducts()`, `getStorefrontNewestProducts()`, etc. — these correctly hit the DB via `storefront-data.ts`. However, these DB products are then passed into `<ProductCard product={p} />` which expects the static `Product` shape. The `badge` field will be `undefined` (should be `null` or `{ label, tone }`), `shipping` will be `undefined`, `categorySlug` will be `undefined`.

The cards might still render (JavaScript doesn't throw on missing fields for display), but they may show no badge, and the `getDiscountPercent` function will work since it uses `price`/`compareAtPrice`/`discountPercent` which ARE present on DB rows.

### Query staleTime

**File:** `src/routes/shop.tsx` line ~88:

```ts
staleTime: 30_000, // 30 seconds
```

After adding a product, the storefront won't refetch for 30 seconds. This is not the root cause but can make testing confusing.

---

## Conclusions

| #   | Problem                                                                                                                                                                                 | Severity     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 1   | **DB product rows have different field names** (`categoryId` vs `categorySlug`, `brandId` vs `brand`, flat badge/shipping vs nested) — filtering and some display logic silently breaks | **Critical** |
| 2   | `filterProducts()` in `listing.ts` uses `categorySlug`/`brand` which don't exist on DB rows — category-filtered pages return 0 results from DB                                          | **Critical** |
| 3   | `staleTime: 30_000` means newly added products may not appear for up to 30 seconds                                                                                                      | Minor        |

---

## Recommendations (do not implement — analysis only)

### Fix 1 — Adapt DB product shape to match static Product shape (correct approach)

In `src/lib/storefront-data.ts`, the server functions that return DB products should **map** the DB row fields to the static `Product` shape before returning:

```ts
// Example mapping needed in getStorefrontPublishedProducts:
return dbRows.map((p) => ({
  ...p,
  categorySlug: p.categoryId, // map categoryId → categorySlug
  subCategorySlug: p.subcategoryId, // map subcategoryId → subCategorySlug
  brand: p.brandId, // map brandId → brand (or do a join to get brand name)
  badge: p.badgeLabel ? { label: p.badgeLabel, tone: p.badgeTone } : null,
  shipping: { weightKg: p.weightKg, freeShipping: p.freeShipping },
  tags: (() => {
    try {
      return JSON.parse(p.tags);
    } catch {
      return [];
    }
  })(),
  images: p.images.map((i) => ({ url: i.url, alt: i.alt, isPrimary: i.isPrimary })),
}));
```

This mapping must be applied in **all** storefront server functions in `storefront-data.ts` and `shop.tsx`'s `getAllStorefrontProducts`.

### Fix 2 — Add a DB-to-storefront adapter function

Create `src/lib/db/repositories/products.adapter.ts` that exports a `toStorefrontProduct(row: AssembledProduct): Product` function. All storefront server functions call this adapter. This keeps the mapping in one place.

### Fix 3 — Reduce staleTime for faster feedback

For the storefront queries, reduce `staleTime` to `0` or `5_000` ms during development, or add `refetchOnWindowFocus: true` so that switching from the admin panel to the storefront tab triggers a refetch.

### Fix 4 — Consider brand name vs brand ID

The static `Product.brand` field holds the brand **name/id** string. The DB `products.brandId` is a FK to the `brands` table. When mapping, either join with the brands table to get `brand.name`, or store brand name in the product row. Currently `listing.ts` filter compares `p.brand` (brand id like `"philips"`) against filter params — so using `brandId` directly as the mapped `brand` value should work for filtering (assuming brand IDs match filter slugs), but the display in `ProductCard` might show the ID instead of the brand display name.

---

## Files Involved

| File                                            | Role                                  | Issue                                                      |
| ----------------------------------------------- | ------------------------------------- | ---------------------------------------------------------- |
| `src/lib/products.ts`                           | Static product type + static array    | Defines `Product` shape storefront components use          |
| `src/lib/storefront-data.ts`                    | Server functions bridging static↔DB   | Returns DB rows without mapping to `Product` shape         |
| `src/routes/shop.tsx`                           | Shop page, `getAllStorefrontProducts` | Returns DB rows without mapping; `staleTime: 30_000`       |
| `src/lib/listing.ts`                            | Filter/sort/paginate logic            | Uses `categorySlug`, `brand` — absent on DB rows           |
| `src/lib/db/repositories/products.repo.ts`      | DB queries                            | Returns `AssembledProduct` (DB shape, not `Product` shape) |
| `src/routes/admin/products/$id.tsx`             | Admin product form                    | Writes correctly to DB — not the problem                   |
| `src/lib/db/repositories/catalog-write.repo.ts` | DB write helpers                      | Works correctly — not the problem                          |
| `.env`                                          | Config                                | `USE_DB=true` is correctly set                             |
| `dev.db`                                        | SQLite database                       | Contains newly added products correctly                    |
