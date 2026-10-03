---
inclusion: always
---

# Code Quality & Conventions

## TypeScript

- **Strict mode is on and must stay on.** Do not add `@ts-ignore`, `@ts-expect-error`, or `as any` unless there is a genuine third-party type gap — and even then, add a comment explaining why.
- Prefer `type` over `interface` for data shapes (consistent with the existing codebase).
- Use explicit return types on all server functions and all exported component functions.
- Never use `any` as a function parameter type. Use `unknown` when the type is genuinely unknown, then narrow it.
- All Drizzle table types must be inferred from the schema: `type Product = typeof products.$inferSelect` — do not duplicate type definitions.
- Zod schemas and TypeScript types must be co-located: define the Zod schema first, then derive the TypeScript type with `z.infer<typeof schema>`.

---

## Components

### Use existing UI primitives

- Use existing Radix UI + shadcn/ui components (`Button`, `Dialog`, `Select`, `Input`, `Badge`, `Table`, `Tabs`, `Sheet`, etc.) for all admin UI.
- Do not install a separate admin component library (e.g. Ant Design, MUI, Chakra). The existing primitive set is sufficient.
- Use existing Tailwind design tokens (`bg-primary`, `text-muted-foreground`, `border-border`, `rounded-lg`, etc.) in all admin components. Do not add ad-hoc hex colors.

### Reusable over duplicated

- Any form pattern used more than once must be extracted into a shared component under `src/components/admin/shared/`.
- The `DataTable` component (`src/components/admin/shared/DataTable.tsx`) is the single implementation for all admin list views. Do not build bespoke tables per entity.
- The `ImagePicker` component is the single implementation for all image fields. Do not build one-off image upload UIs.
- The `ConfirmDialog` component is used for all destructive action confirmations. Do not use `window.confirm()`.
- The `StatsCard` component is used for all KPI cards on the dashboard. Do not build bespoke stat boxes.

### Component file conventions

```
src/components/admin/
├── layout/         ← AdminLayout, AdminSidebar, AdminTopbar, AdminBreadcrumb
├── shared/         ← DataTable, ConfirmDialog, ImagePicker, StatsCard, RichTextEditor, ...
├── products/       ← ProductForm, ProductTable, VariantEditor, ...
├── orders/         ← OrderTable, OrderDetail, StatusBadge, ...
├── content/        ← BannerForm, SectionEditor, DragSortList, ...
└── media/          ← MediaLibrary, MediaGrid, ...
```

---

## UI States — Required for Every Data-Fetching Component

Every component that loads data from the server must handle all four states:

### Loading

Show a skeleton placeholder that matches the shape of the loaded content. Use `LoadingSkeleton` components. Never show a spinner alone for a full-page data load.

```tsx
if (isLoading) return <ProductTableSkeleton />;
```

### Empty

Show a purposeful empty state with a title, description, and a primary action (e.g. "Create your first product").

```tsx
if (data.length === 0) return (
  <EmptyState
    title="No products yet"
    description="Add your first product to start selling."
    action={<Button onClick={...}>Add Product</Button>}
  />
);
```

### Error

Show a human-readable error message and a retry action. Never show a raw error stack trace in the UI.

```tsx
if (isError)
  return (
    <ErrorState
      title="Failed to load products"
      description="Check your connection and try again."
      onRetry={() => refetch()}
    />
  );
```

### Success

Show the data. Add success toasts for completed mutations using `sonner` (`toast.success(...)`).

---

## Forms

- All admin forms use `react-hook-form` with `zodResolver` — the pattern established in `src/routes/auth.tsx`.
- Every form field must have a visible label.
- Validation errors are displayed inline below the relevant field.
- Server-side errors are displayed in an alert banner at the top of the form.
- Submit buttons must show a loading spinner and be disabled while the mutation is pending.
- Forms must be reset to their default values after a successful create (not after edit).
- Rich text (product `longDescription`, banner subtext) uses the shared `RichTextEditor` component.

---

## Server Functions (Admin)

Pattern for every admin mutation:

```ts
export const createProduct = createServerFn({ method: "POST" })
  .validator(createProductSchema)
  .handler(
    async ({
      data,
    }): Promise<{ success: true; product: Product } | { success: false; error: string }> => {
      // 1. Auth check
      const admin = await requireAdmin();
      await requirePermission(admin, "products", "create");

      // 2. Business logic (DB transaction if multi-table)
      const product = await db.transaction(async (tx) => {
        // ...
      });

      // 3. Audit log
      await writeAuditLog({
        userId: admin.id,
        action: "create",
        resource: "products",
        resourceId: product.id,
        newValue: product,
      });

      // 4. Return typed result — never throw for business errors
      return { success: true, product };
    },
  );
```

- Return types are always explicit: `{ success: true; data } | { success: false; error: string }`.
- Never throw errors for expected business-logic failures (duplicate slug, out of stock, etc.) — return `{ success: false, error: '...' }`.
- Unexpected server errors are caught by the existing `errorMiddleware` in `src/start.ts`.

---

## Confirmation Dialogs for Destructive Actions

Any action that permanently deletes data or takes an irreversible action must use `ConfirmDialog` before proceeding:

- Delete product → "Delete Product? This action cannot be undone. The product will be soft-deleted and removed from the storefront."
- Cancel order → "Cancel Order #LM-...? The customer will need to be notified manually."
- Delete category that has products → show count of affected products in the warning.
- Bulk delete → show count: "Delete 14 products? This action cannot be undone."

The confirmation dialog must state exactly what will happen, not just ask "Are you sure?".

---

## Testing

### What requires tests

- All server-side order calculation logic in `src/lib/orders.ts` (already partially covered by the existing pure-function design).
- The `filterProducts`, `sortProducts`, `paginateProducts` functions in `src/lib/listing.ts`.
- The `requireAdmin()` and `requirePermission()` guards.
- JWT sign/verify utilities.
- The media upload MIME validation logic.
- The SVG sanitization logic.
- Voucher application logic (discount calculation, per-user limits, expiry checks).

### Test framework

- Use **Vitest** (already in the dev dependency ecosystem via Vite).
- Place test files adjacent to the files they test: `src/lib/orders.test.ts` alongside `src/lib/orders.ts`.
- Use in-memory SQLite (`:memory:`) with Drizzle for DB-layer tests — do not test against a real Turso instance in CI.

### E2E tests (Phase 6)

- Use **Playwright** for critical admin flows: login, create product, publish product, verify on storefront, update order status.
- E2E tests run against a seeded local DB instance.

### Coverage expectations

- Critical business logic (pricing, inventory, auth): 100% coverage target.
- Admin server functions: happy path + auth failure + validation failure test cases minimum.
- UI components: no coverage requirement beyond Playwright E2E flows.

---

## Naming Conventions

| Thing                 | Convention                       | Example                              |
| --------------------- | -------------------------------- | ------------------------------------ |
| React components      | PascalCase                       | `ProductForm`, `OrderTable`          |
| Server functions      | camelCase verb+noun              | `createProduct`, `updateOrderStatus` |
| DB table names        | snake_case plural                | `products`, `order_items`            |
| DB column names       | snake_case                       | `created_at`, `is_published`         |
| TypeScript types      | PascalCase                       | `Product`, `OrderStatus`             |
| Zod schemas           | camelCase + `Schema`             | `createProductSchema`                |
| Route files           | kebab-case (TanStack convention) | `$id.tsx`, `new.tsx`                 |
| Server function files | `admin-<entity>.ts`              | `admin-products.ts`                  |
| Test files            | `<name>.test.ts`                 | `orders.test.ts`                     |

---

## Code Review Checklist

Before considering any admin feature complete, verify:

- [ ] `requireAdmin()` is called at the top of every server function.
- [ ] Input is validated with a Zod schema in `.validator()`.
- [ ] Mutations are wrapped in a DB transaction when touching multiple tables.
- [ ] Destructive actions write to `audit_logs`.
- [ ] The UI shows loading, empty, error, and success states.
- [ ] Destructive UI actions use `ConfirmDialog`.
- [ ] No fake/hardcoded data anywhere in the code path.
- [ ] TypeScript compiles without errors (`tsc --noEmit`).
- [ ] The public storefront still renders correctly (smoke test).
