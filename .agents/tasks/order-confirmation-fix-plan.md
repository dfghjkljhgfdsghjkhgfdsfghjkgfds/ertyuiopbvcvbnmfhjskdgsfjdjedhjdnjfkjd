# Implementation Plan — Fix Order Confirmation Flash + Premium Success Animation

## Context (from codebase reading)

### Root cause confirmed
`src/routes/checkout.tsx` line 144: `clearCart()` is called synchronously **before** `navigate(...)`.
`clearCart()` is `setItems([])` — a synchronous React state dispatch. This immediately makes
`isEmpty = true` on the next render tick. `navigate()` is asynchronous: TanStack Router keeps
the checkout component **mounted** while the confirmation route's loader runs. So the checkout
`isEmpty` guard (lines 173–188) fires and renders "Your cart is empty" + "Browse Products" for
the entire loader round-trip — typically 1–4 seconds.

The confirmation route has no `pendingComponent`, so TanStack Router's default is to keep the
previous route (checkout) visible during loading — which compounds the flash.

### Key facts found in the code
- `clearCart()` signature: `() => void` (no args, synchronous `setItems([])`)
- `navigate()` from TanStack Router returns a `Promise<void>` that resolves when the new route
  has loaded and mounted. Awaiting it is the correct fix.
- `getConfirmationOrder` server fn calls `getOrder(id)` (which internally calls `dbGetOrder`) and
  then calls `dbGetOrder` again for the owner check — two identical DB reads.
- `mapDbOrder` is already exported from `src/lib/orders.ts` and does the `OrderWithItems → Order`
  mapping.
- `getCookie` and `verifyAccessToken` are imported in the confirmation route but never used.
- `/orders` route exists at `src/routes/orders.tsx` (maps to URL `/orders`) and shows order
  history. This is the correct "View My Orders" destination.
- `canvas-confetti` is NOT in package.json. `tw-animate-css ^1.3.4` IS installed.
- `OrderWithItems` is the type returned by `dbGetOrder`, exported from
  `@/lib/db/repositories/orders.repo` (which re-exports from `backend/repositories/orders/orders.repo.ts`).
- The `Order.id` field (`LM-YYYYMMDD-XXXXX`) is both the primary key and the human-readable order
  number — no separate translation needed.
- `order.delivery.estimatedFrom` and `order.delivery.estimatedTo` are ISO 8601 date strings
  (or null). `order.delivery.label` is a human-readable delivery promise string (or null).

---

## Change 1 — Fix `src/routes/checkout.tsx`

### What to change
In `handleValidForm`, await `navigate()` **before** calling `clearCart()`.

**Current code (lines 141–146):**
```tsx
if (result.success) {
  void qc.invalidateQueries({ queryKey: ["my-addresses"] });
  // Clear the cart before navigating so back-button doesn't show stale cart
  clearCart();
  navigate({ to: "/order-confirmation/$orderId", params: { orderId: result.order.id } });
}
```

**New code:**
```tsx
if (result.success) {
  void qc.invalidateQueries({ queryKey: ["my-addresses"] });
  // Navigate FIRST so the checkout component doesn't see an empty cart while
  // the confirmation route loader is in flight. Clear the cart only after the
  // new route has mounted — navigate() resolves when the loader completes.
  await navigate({ to: "/order-confirmation/$orderId", params: { orderId: result.order.id } });
  clearCart();
}
```

**Exact change:**
1. Remove the `clearCart()` call from before `navigate(...)`.
2. Add `await` to `navigate(...)`.
3. Add `clearCart()` on the line immediately after `await navigate(...)`.
4. `handleValidForm` is already `async`, so `await` is valid here.

**File:** `src/routes/checkout.tsx`  
**Lines affected:** 141–146 only. No other lines in this file change.

**Constraint:** Do NOT touch `src/providers/StoreProvider.tsx`, `src/lib/cart.tsx`,
`src/lib/wishlist.tsx`, or any other storefront component.

### Verify
`bunx tsc --noEmit` from `d:\aa Pranam Software\lightmart` — must pass with zero errors.

---

## Change 2 — Rewrite `src/routes/order-confirmation.$orderId.tsx`

This file is completely rewritten with:
1. Fixed server function (one DB read, no unused imports)
2. `pendingComponent` + `errorComponent` on the route
3. Premium `OrderConfirmationPage` with confetti + animations
4. `OrderConfirmationSkeleton` loading state

### 2a — Fix `getConfirmationOrder` server function

**Current problems:**
- Calls `getOrder(id)` (which calls `dbGetOrder` internally) then calls `dbGetOrder` again
  for the owner check — two DB reads for the same row.
- Imports `getCookie` and `verifyAccessToken` but never uses them.

**New implementation:**
```ts
const getConfirmationOrder = createServerFn({ method: "GET" })
  .validator((orderId: string) => orderId)
  .handler(async ({ data: orderId }): Promise<Order | null> => {
    const { dbGetOrder } = await import("@/lib/db/repositories/orders.repo");
    const { mapDbOrder } = await import("@/lib/orders");
    const dbOrder = await dbGetOrder(orderId);
    if (!dbOrder) return null;
    // Auth check: only the order owner can view their confirmation
    const owner = dbOrder.userId ?? null;
    if (owner) {
      const { readSession } = await import("@/lib/session.server");
      const payload = await readSession("customer");
      if (payload?.sub !== owner) return null;
    }
    return mapDbOrder(dbOrder);
  });
```

Key changes:
- Single `dbGetOrder` call replaces the double read.
- `mapDbOrder` called directly on the result.
- `getCookie` and `verifyAccessToken` imports removed entirely.
- Auth logic preserved exactly (owner check via `readSession`).

### 2b — Route definition with `pendingComponent` and `errorComponent`

```tsx
export const Route = createFileRoute("/order-confirmation/$orderId")({
  loader: async ({ params }) => {
    const order = await getConfirmationOrder({ data: params.orderId });
    if (!order) throw notFound();
    return { order };
  },
  pendingComponent: OrderConfirmationSkeleton,
  pendingMs: 200,       // only show skeleton if loader takes >200ms
  errorComponent: OrderConfirmationError,
  head: ({ loaderData }) => {
    const id = loaderData?.order?.id ?? "Order";
    return {
      meta: [
        { title: `Order Confirmed: ${id} — ${storeConfig.name}` },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: OrderConfirmationPage,
});
```

### 2c — `OrderConfirmationSkeleton` component

A skeleton that matches the real page shape — an animate-pulse placeholder. Must NOT contain
any cart-related content. Shape matches the real page (banner area, sections).

```tsx
function OrderConfirmationSkeleton() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 md:px-6 animate-pulse">
      {/* Success banner skeleton */}
      <div className="mb-8 h-56 rounded-2xl bg-muted" />
      {/* Section skeletons */}
      <div className="h-40 rounded-xl bg-muted mt-6" />
      <div className="h-32 rounded-xl bg-muted mt-6" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="h-36 rounded-xl bg-muted" />
        <div className="h-36 rounded-xl bg-muted" />
      </div>
      <div className="h-40 rounded-xl bg-muted mt-6" />
    </div>
  );
}
```

### 2d — `OrderConfirmationError` component

Shown when the loader throws (order not found, auth failure, network error).
Must NOT show "Your cart is empty".

```tsx
function OrderConfirmationError({ error }: { error: unknown }) {
  const isNotFound = error instanceof NotFoundError;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <div className="grid size-16 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <Package className="size-7" strokeWidth={1.5} />
      </div>
      <p className="text-lg font-bold text-foreground">
        {isNotFound ? "Order not found" : "Could not load order"}
      </p>
      <p className="text-sm text-muted-foreground">
        {isNotFound
          ? "This order does not exist or you don't have permission to view it."
          : "There was a problem loading your order details. Please try again."}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link
          to="/orders"
          className="rounded-xl border border-border bg-card px-6 py-2.5 text-sm font-bold text-foreground hover:bg-accent transition-colors"
        >
          My Orders
        </Link>
        <Link
          to="/shop"
          className="rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary-hover transition-colors"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}
```

Note: TanStack Router's error component receives `{ error: unknown }`. Import `NotFoundError`
from `@tanstack/react-router` to detect not-found throws.

### 2e — Premium `OrderConfirmationPage` component

#### Imports needed (full list)
```tsx
import * as React from "react";
import { createFileRoute, notFound, Link, NotFoundError } from "@tanstack/react-router";
import {
  CheckCircle2,
  Package,
  Truck,
  MapPin,
  CreditCard,
  Copy,
  ShoppingBag,
  PartyPopper,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { createServerFn } from "@tanstack/react-start";
import type { Order } from "@/lib/orders";
import { getPaymentMethod } from "@/lib/payments";
import { useStoreConfig } from "@/providers/StoreProvider";
import { storeConfig, formatPrice } from "@/config/store";
import confetti from "canvas-confetti";
```

#### Confetti effect — fires once on mount

```tsx
React.useEffect(() => {
  // Respect prefers-reduced-motion
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) return;

  // First burst — center burst with colors matching LightMart brand (blues + gold)
  const duration = 2500;
  const end = Date.now() + duration;

  const colors = ["#3b82f6", "#60a5fa", "#fbbf24", "#34d399", "#f472b6"];

  // Initial big burst
  void confetti({
    particleCount: 120,
    spread: 80,
    origin: { y: 0.5 },
    colors,
    zIndex: 9999,
  });

  // Continuous side cannons for the duration
  const frame = () => {
    if (Date.now() > end) return;
    void confetti({
      particleCount: 4,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.6 },
      colors,
      zIndex: 9999,
    });
    void confetti({
      particleCount: 4,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.6 },
      colors,
      zIndex: 9999,
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // canvas-confetti cleans itself up — no manual cleanup needed
}, []); // empty deps: fires exactly once when component mounts
```

Important rules for this effect:
- `[]` dep array — fires ONCE on mount, not on every re-render or refetch.
- `prefers-reduced-motion` check — skip entirely when OS requests reduced motion.
- No `clearInterval`/`clearTimeout` needed — `canvas-confetti` manages its own canvas.
- The `requestAnimationFrame` loop terminates naturally when `Date.now() > end`.

#### Copy order ID handler

```tsx
async function copyOrderId() {
  try {
    await navigator.clipboard.writeText(order.id);
  } catch {
    /* ignore — browser may deny clipboard access */
  }
}
```

#### Delivery estimate display

```tsx
// Only display if at least one date is available
const hasEstimate = order.delivery.estimatedFrom || order.delivery.estimatedTo;

// Format helper (inline, no external dep needed)
const fmtDate = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat(storeConfig.locale, { dateStyle: "medium" }).format(new Date(iso))
    : null;
```

Show in the success banner area:
```tsx
{hasEstimate && (
  <p className="mt-2 text-sm text-muted-foreground">
    Estimated delivery:{" "}
    {order.delivery.label ??
      [fmtDate(order.delivery.estimatedFrom), fmtDate(order.delivery.estimatedTo)]
        .filter(Boolean)
        .join(" – ")}
  </p>
)}
```

#### Full page JSX structure

The component renders inside the site's existing header/footer (it uses the root layout's
`<Header />` and `<BottomNav />` — no change needed). Content max-width: `max-w-3xl`.

Sections in order:
1. **Celebration banner** (rounded-2xl, animated):
   - Animated success checkmark (CSS scale + fade using tw-animate-css classes)
   - "Congratulations!" h1 headline
   - "Your Order Has Been Placed Successfully!" p subheading
   - Order ID pill with copy button
   - Order status badge (Confirmed / Payment Pending)
   - Order date
   - Total amount
   - Delivery estimate (if available)
2. **"What Happens Next"** section (COD vs non-COD steps) — existing logic preserved
3. **"Order Items"** section — existing layout preserved
4. **Two-column: Delivery Address + Payment** — existing layout preserved
5. **"Order Totals"** section — existing layout preserved
6. **CTAs:**
   - "View My Orders" → `to="/orders"` (exists in routeTree, confirmed)
   - "Continue Shopping" → `to="/shop"`

#### Celebration banner — animated checkmark

Use `tw-animate-css` classes for entrance animation. The package provides CSS animation
utilities via Tailwind classes like `animate-bounce-in`, `animate-fade-in`, etc.

Checkmark icon wrapper:
```tsx
<div className="mx-auto mb-4 grid size-20 place-items-center rounded-full bg-success/15 text-success
                animate-[scale-in_0.5s_ease-out]">
  <CheckCircle2 className="size-10" strokeWidth={1.75} />
</div>
```

For `tw-animate-css`, use the `animate-in` + `zoom-in` utility classes it provides:
```tsx
<div className="mx-auto mb-4 grid size-20 place-items-center rounded-full bg-success/15 text-success
                animate-in zoom-in-50 duration-500">
  <CheckCircle2 className="size-10" strokeWidth={1.75} />
</div>
```

Text elements use `animate-in fade-in slide-in-from-bottom-2` with `duration-500 delay-150`.

#### Full celebrity banner JSX
```tsx
<div className="mb-8 rounded-2xl bg-gradient-to-b from-success/10 to-primary/5
                border border-success/20 px-6 py-10 text-center">
  {/* Animated checkmark */}
  <div className="mx-auto mb-5 grid size-20 place-items-center rounded-full
                  bg-success/15 text-success animate-in zoom-in-50 duration-500">
    <CheckCircle2 className="size-10" strokeWidth={1.75} />
  </div>

  {/* Headline */}
  <div className="animate-in fade-in slide-in-from-bottom-2 duration-500 delay-150 fill-mode-both">
    <div className="flex items-center justify-center gap-2 mb-2">
      <PartyPopper className="size-5 text-warning" />
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground md:text-3xl">
        Congratulations!
      </h1>
      <PartyPopper className="size-5 text-warning" />
    </div>
    <p className="text-base text-muted-foreground font-medium">
      Your Order Has Been Placed Successfully!
    </p>
  </div>

  {/* Order ID pill */}
  <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-card
                  border border-border px-4 py-2.5
                  animate-in fade-in duration-500 delay-300 fill-mode-both">
    <span className="text-xs text-muted-foreground">Order ID:</span>
    <span className="font-mono text-sm font-bold text-foreground">{order.id}</span>
    <button type="button" onClick={copyOrderId} aria-label="Copy order ID"
      className="grid size-5 place-items-center rounded text-muted-foreground
                 hover:text-foreground transition-colors">
      <Copy className="size-3.5" />
    </button>
  </div>

  {/* Status badge + date + total */}
  <div className="mt-3 flex flex-wrap items-center justify-center gap-3
                  animate-in fade-in duration-500 delay-400 fill-mode-both">
    <span className={cn(
      "rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide",
      isConfirmed ? "bg-success/15 text-success" : "bg-warning/15 text-warning",
    )}>
      {isConfirmed ? "✓ Confirmed" : "⏳ Payment Pending"}
    </span>
    <span className="text-xs text-muted-foreground">
      {new Intl.DateTimeFormat(storeConfig.locale, {
        dateStyle: "medium", timeStyle: "short",
      }).format(new Date(order.createdAt))}
    </span>
    <span className="text-sm font-bold text-price tabular-nums">
      {formatPrice(order.orderTotal, storeConfig)}
    </span>
  </div>

  {/* Delivery estimate */}
  {hasEstimate && (
    <p className="mt-3 text-sm text-muted-foreground animate-in fade-in duration-500 delay-500 fill-mode-both">
      <Truck className="inline size-3.5 mr-1 align-middle" />
      Estimated delivery:{" "}
      {order.delivery.label ??
        [fmtDate(order.delivery.estimatedFrom), fmtDate(order.delivery.estimatedTo)]
          .filter(Boolean)
          .join(" – ")}
    </p>
  )}
</div>
```

#### CTAs section (replaces current two buttons)
```tsx
<div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
  <Link
    to="/orders"
    className={cn(
      "flex items-center justify-center gap-2 rounded-xl border border-border bg-card",
      "px-8 py-3 text-sm font-bold text-foreground",
      "hover:bg-accent transition-colors",
    )}
  >
    <ExternalLink className="size-4" />
    View My Orders
  </Link>
  <Link
    to="/shop"
    className={cn(
      "flex items-center justify-center gap-2 rounded-xl bg-primary px-8 py-3",
      "text-sm font-bold text-primary-foreground",
      "hover:bg-primary-hover active:scale-[0.98] transition-all shadow-[var(--shadow-sm)]",
    )}
  >
    <ShoppingBag className="size-4" />
    Continue Shopping
  </Link>
</div>
```

Note: The current "Back to Home" button is replaced by "View My Orders" → `/orders`.
The `/orders` route is confirmed to exist in `routeTree.gen.ts`.

#### `OrderConfirmationPage` full function signature
```tsx
function OrderConfirmationPage(): React.ReactElement {
  const { order } = Route.useLoaderData();
  const config = useStoreConfig();
  const paymentMethod = getPaymentMethod(order.paymentMethodId, config);
  const isCOD = order.paymentMethodId === "cash_on_delivery";
  const isConfirmed = order.status === "confirmed";
  const hasEstimate = Boolean(order.delivery.estimatedFrom || order.delivery.estimatedTo);

  const fmtDate = (iso: string | null): string | null =>
    iso
      ? new Intl.DateTimeFormat(storeConfig.locale, { dateStyle: "medium" }).format(new Date(iso))
      : null;

  // Confetti — fires once on mount
  React.useEffect(() => {
    // ... (confetti code from 2e above)
  }, []);

  async function copyOrderId() { ... }

  return ( /* JSX from sections above */ );
}
```

Return type is explicit (`React.ReactElement`) as required by quality rules.

#### Sub-components retained from original file
`Section`, `NextStep`, `TotalRow` — keep exactly as-is (they are correct).

#### Remove from the file
- The `Home` import from `lucide-react` (no longer used — replaced by ExternalLink)
- All unused imports after the rewrite

---

## Change 3 — Add `canvas-confetti` to `package.json`

Add to `"dependencies"` (pinned exact version):
```json
"canvas-confetti": "1.9.3"
```

Add to `"devDependencies"` (pinned exact version):
```json
"@types/canvas-confetti": "1.6.4"
```

**Why:** `canvas-confetti` is not installed. It is the smallest maintained confetti library
(~7kb gzip), has zero React dependency, and ships its own TypeScript types via `@types/canvas-confetti`.
The `tw-animate-css` classes handle the entrance animation; confetti adds the celebration burst.

### Installation command
```bash
bun add canvas-confetti@1.9.3
bun add -d @types/canvas-confetti@1.6.4
```

---

## Ordered Implementation Steps

- [ ] 1. Install `canvas-confetti` dependency.
      Run: `bun add canvas-confetti@1.9.3` then `bun add -d @types/canvas-confetti@1.6.4`
      from `d:\aa Pranam Software\lightmart`.
      Files: `package.json` (updated by bun), `bun.lockb` (updated by bun)
      Verify: `package.json` contains `"canvas-confetti": "1.9.3"` in dependencies and
      `"@types/canvas-confetti": "1.6.4"` in devDependencies.

- [ ] 2. Fix checkout cart-clear order in `src/routes/checkout.tsx`.
      In `handleValidForm`, change the `result.success` branch so `navigate(...)` is awaited
      first and `clearCart()` is called after. Exact change: add `await` to the navigate call
      and move `clearCart()` to the line after it.
      Files: `src/routes/checkout.tsx`
      Verify: `bunx tsc --noEmit` — zero type errors.

- [ ] 3. Rewrite `src/routes/order-confirmation.$orderId.tsx` with all improvements.
      a) New server function `getConfirmationOrder` — single DB read, no unused imports.
      b) Route definition with `pendingComponent: OrderConfirmationSkeleton`,
         `pendingMs: 200`, `errorComponent: OrderConfirmationError`.
      c) `OrderConfirmationSkeleton` — animate-pulse placeholder, no cart content.
      d) `OrderConfirmationError` — proper not-found / network error states, links to
         `/orders` and `/shop`.
      e) Premium `OrderConfirmationPage` — confetti on mount, animated checkmark,
         "Congratulations!" headline, "Your Order Has Been Placed Successfully!" subheading,
         order ID, date, total, delivery estimate, all existing order sections preserved,
         "View My Orders" + "Continue Shopping" CTAs.
      Files: `src/routes/order-confirmation.$orderId.tsx`
      Verify: `bunx tsc --noEmit` — zero type errors.

- [ ] 4. Build verification.
      Run: `bun run build` from `d:\aa Pranam Software\lightmart`.
      Fix any TypeScript or bundler errors before reporting done.
      Verify: build completes with zero errors.

---

## Constraints & Rules (must be respected throughout implementation)

- Do NOT modify `src/providers/StoreProvider.tsx`, `src/lib/cart.tsx`, or `src/lib/wishlist.tsx`.
- Do NOT modify any storefront component outside of `checkout.tsx` and
  `order-confirmation.$orderId.tsx`.
- Do NOT change the URL path (`/order-confirmation/$orderId`) or the `head()` meta output
  (only the dynamic `id` substitution in the title).
- Do NOT add fake/hardcoded order data — all values must come from `Route.useLoaderData()`.
- TypeScript strict mode: no `@ts-ignore`, no `as any`.
- Use existing Tailwind design tokens only (bg-primary, text-muted-foreground, etc.).
- The `navigate()` call awaited in checkout.tsx: `handleValidForm` is already `async function`,
  so `await navigate(...)` is valid without any wrapper changes.
- `fill-mode-both` is a Tailwind CSS v4 / tw-animate-css utility for animation fill mode;
  if it is not available in this version, use `[animation-fill-mode:both]` as an inline
  Tailwind arbitrary value instead.
- The confetti `void` keyword on `confetti(...)` suppresses the floating promise lint warning
  (confetti returns a Promise<null> that we intentionally do not await).

---

## Expected Outcome

After these three changes:

1. Clicking "Place Order" → order is created → `await navigate(...)` starts the route
   transition → loader runs → `OrderConfirmationSkeleton` is shown (if >200ms) — NOT the
   checkout's empty-cart screen → confirmation page renders → `clearCart()` is called
   (checkout component about to unmount).
2. The confirmation page fires confetti once on mount, shows the animated checkmark and
   "Congratulations!" banner, then all order details from the DB.
3. If the loader fails or the order is not found, the `errorComponent` shows a proper
   "Order not found" message, not "Your cart is empty".
4. No duplicate orders: the existing `isSubmitting` guard in checkout is untouched.
5. All existing storefront pages, routes, and components are unchanged.
