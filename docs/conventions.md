# LightMart — Code Conventions

## Import Conventions

### For new cross-layer imports, use the new aliases

```ts
// Shared types
import type { UserRole, PublicUser } from "@shared/types/auth.types";
import type { AdminSession } from "@shared/types/admin-auth.types";

// Shared utilities
import { cn } from "@shared/utils/cn";

// Shared constants
import { PERMISSION_LABELS } from "@shared/constants/permission-labels";

// Backend repositories (canonical location)
import { getProducts } from "@backend/repositories/products/products.repo";

// Frontend components (canonical location)
import { AdminLayout } from "@frontend/admin/layout/AdminLayout";
```

### For anything in `src/`, use `@/`

```ts
// Service files (canonical src/lib/)
import { requireAdmin } from "@/lib/admin/auth.server";
import { db } from "@/lib/db/client";
import { products } from "@/lib/db/schema/index";

// Config (canonical src/config/)
import { storeConfig } from "@/config/store";
```

### Use `@/` for existing imports — do not update them unless you have a reason

If existing code uses `@/lib/utils`, leave it. The shim makes it work. Only use `@shared/utils/cn` in new code you are writing.

---

## File Naming Conventions

| Type                       | Convention                                | Example                                   |
| -------------------------- | ----------------------------------------- | ----------------------------------------- |
| React components           | PascalCase                                | `ProductForm.tsx`, `OrderTable.tsx`       |
| Server functions (wrapper) | camelCase + `-fn.ts` suffix               | `product-fn.ts`, `order-fn.ts`            |
| Server implementations     | camelCase + `.server.ts` suffix           | `product.server.ts`                       |
| Repositories               | camelCase + `.repo.ts` suffix             | `products.repo.ts`                        |
| DB schema files            | lowercase                                 | `catalog.ts`, `commerce.ts`               |
| Zod schemas                | camelCase + `-schema.ts` suffix           | `product-schema.ts`, `settings-schema.ts` |
| Service files              | camelCase + `.service.ts` suffix          | `listing.service.ts`                      |
| Hooks                      | camelCase + `use-` prefix                 | `use-admin.ts`, `use-mobile.tsx`          |
| Type files                 | camelCase + `.types.ts` suffix            | `auth.types.ts`                           |
| Constants                  | camelCase + `.config.ts` or `*-labels.ts` | `store.config.ts`, `permission-labels.ts` |
| Test files                 | `<name>.test.ts`                          | `orders.test.ts`                          |

---

## Component Conventions

### Named exports only (no default exports in admin components)

```ts
// ✅ CORRECT
export function AdminLayout({ children }: AdminLayoutProps) { ... }

// ❌ WRONG
export default function AdminLayout(...) { ... }
```

### Props type co-located with component

```ts
type AdminLayoutProps = {
  children: React.ReactNode;
};

export function AdminLayout({ children }: AdminLayoutProps) { ... }
```

---

## Server Function Pattern

Every admin mutation follows this pattern:

```ts
export const updateProduct = createServerFn({ method: "POST" })
  .validator(updateProductSchema)
  .handler(async ({ data }) => {
    // 1. Auth check (ALWAYS first)
    const admin = await requireAdmin();
    await requirePermission(admin, "products", "edit");

    // 2. Business logic
    const result = await db.transaction(async (tx) => {
      // ...
    });

    // 3. Audit log
    await writeAuditLog({ ... });

    // 4. Typed return — never throw for business errors
    return { success: true, product: result };
  });
```

---

## Repository Pattern

```ts
// backend/repositories/products/products.repo.ts
import { db } from "@/lib/db/client";
import { products } from "@/lib/db/schema/index";
import { isNull, eq } from "drizzle-orm";

export async function getPublishedProducts() {
  return db.select().from(products).where(isNull(products.deletedAt)).orderBy(products.createdAt);
}
```

---

## Where Does New Code Go?

### Adding a new admin page/feature

1. Create the TanStack route at `src/routes/admin/<feature>.tsx`
2. Create server functions at `src/lib/admin/<feature>-fn.ts`
3. Create server implementation at `src/lib/admin/<feature>.server.ts` (or in `backend/services/<domain>/`)
4. Create the repo at `backend/repositories/<domain>/<feature>.repo.ts` + shim at `src/lib/db/repositories/<feature>.repo.ts`
5. Create UI components at `frontend/admin/<section>/<Component>.tsx`

### Adding a new shared type

- Put it in `shared/types/` and export from `shared/types/index.ts`
- Import in new code via `@shared/types/<filename>`

### Adding a new shared utility

- Put it in `shared/utils/` and export from `shared/utils/index.ts`

### Adding a new storefront data-fetching hook

- Put it in `src/lib/use-<name>.ts` (stays in src/lib — used by frozen routes)
