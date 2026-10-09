# Order Confirmation Flash — Investigation Report

## Summary Answer

The "Your cart is empty" flash is caused by **TanStack Router's default navigation behavior combined with a synchronous cart clear before navigation**. When the user clicks "Place Order":

1. `clearCart()` is called **synchronously before** `navigate(...)` (checkout.tsx line 144–145).
2. TanStack Router begins navigating to `/order-confirmation/$orderId`.
3. **While the route loader is in flight** (`getConfirmationOrder` server function executing), TanStack Router keeps the **checkout route mounted** — the old component is not unmounted until the loader resolves.
4. The checkout component now re-evaluates with `items.length === 0` (cart was just cleared), so it immediately renders the **empty-cart guard block** (checkout.tsx lines 173–188): "Your cart is empty" + "Browse Products" button.
5. This empty-cart screen is visible for the entire loader round-trip (the server function calls `dbGetOrder()` via the DB). Once the loader returns, TanStack Router swaps in the confirmation page.

The confirmation page itself has **no cart dependency**, **no TanStack Query**, and **no hydration race**. The bug is entirely in the checkout route staying mounted while the loader runs, and the cart-clear happening before navigation kicks in.

---

## Evidence

### 1. Checkout route — cart clear before navigate

**File:** `src/routes/checkout.tsx`, lines 141–146

```tsx
if (result.success) {
  void qc.invalidateQueries({ queryKey: ["my-addresses"] });
  // Clear the cart before navigating so back-button doesn't show stale cart
  clearCart();                                                        // ← line 144: CLEARS CART
  navigate({ to: "/order-confirmation/$orderId", params: { orderId: result.order.id } }); // ← line 145: starts nav
}
```

`clearCart()` is a synchronous React state update (`setItems([])`). This immediately sets `items = []`, causing `isEmpty = true` on the very next render. `navigate(...)` from TanStack Router is **asynchronous** — it starts the route transition but the current route component remains mounted until the new route's loader completes.

**The cart-empty guard at lines 173–188 is the screen the user sees:**

```tsx
const isEmpty = items.length === 0;  // line 106

// ...

if (isEmpty) {                        // line 173
  return (
    <div className="...">
      <ShieldCheck ... />
      <p>Your cart is empty</p>        // ← THIS IS THE FLASH
      <p>Add some products before checking out.</p>
      <Link to="/shop">Browse Products</Link>   // ← this button
    </div>
  );
}
```

**The "Your cart is empty" + "Browse Products" the user sees for a few seconds is the checkout page's empty-cart guard, not the confirmation page.**

### 2. Order confirmation route — no `pendingComponent`, no loading state

**File:** `src/routes/order-confirmation.$orderId.tsx`, lines 60–65

```tsx
export const Route = createFileRoute("/order-confirmation/$orderId")({
  loader: async ({ params }) => {
    const order = await getConfirmationOrder({ data: params.orderId });
    if (!order) throw notFound();
    return { order };
  },
  // ← NO pendingComponent
  // ← NO pendingMs
  // ← NO errorComponent
  component: OrderConfirmationPage,
});
```

There is no `pendingComponent` defined. TanStack Router's default during a client-side navigation is to **keep the previous route rendered** while the loader runs. Since the loader is async (calls `getConfirmationOrder` which hits the DB over the network), the previous route (checkout) stays on screen.

### 3. The server function and loader flow

**File:** `src/routes/order-confirmation.$orderId.tsx`, lines 25–38

```tsx
const getConfirmationOrder = createServerFn({ method: "GET" })
  .validator((orderId: string) => orderId)
  .handler(async ({ data: orderId }): Promise<Order | null> => {
    const { getOrder } = await import("@/lib/orders");
    const { getCookie } = await import("@tanstack/react-start/server");
    const { verifyAccessToken } = await import("@/lib/auth");
    const order = await getOrder(orderId);
    if (!order) return null;
    const { dbGetOrder } = await import("@/lib/db/repositories/orders.repo");
    const owner = (await dbGetOrder(orderId))?.userId ?? null;
    if (owner) {
      const { readSession } = await import("@/lib/session.server");
      const payload = await readSession("customer");
      if (payload?.sub !== owner) return null;
    }
    return order;
  });
```

The handler calls `getOrder(orderId)` then `dbGetOrder(orderId)` — **two separate DB reads** for the same record. Each uses `await import(...)` (lazy imports). The entire round-trip (network + DB + two lazy module loads) is what creates the delay during which the checkout's empty state is visible.

Note: The `getCookie` and `verifyAccessToken` imports are present but never used in the handler body. This is dead code but harmless.

### 4. Cart state management — `clearCart` is synchronous

**File:** `src/lib/cart.tsx`, lines 272–274

```tsx
const clearCart = useCallback(() => {
  setItems([]);  // ← synchronous React state dispatch
}, []);
```

React batches state updates and schedules a re-render, but the re-render happens before the navigate's async loader completes. The cart is effectively cleared at the moment of the click.

### 5. Order ID format

**File:** `backend/repositories/orders/orders.repo.ts`, lines 31–36

```ts
export function generateOrderId(): string {
  const date = new Date();
  const ymd = date.toISOString().slice(0, 10).replace(/-/g, "");
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `LM-${ymd}-${random}`;  // e.g. LM-20261009-MGKZF
}
```

The `LM-YYYYMMDD-XXXXX` string **is the primary key** in the `orders` table — it is both the human-readable order number and the internal DB id. They are the same value. The URL param (`$orderId`) is passed directly to `dbGetOrder()`, which queries `WHERE id = ?`. No translation needed.

**File:** `src/lib/orders.ts`, line 390:
```ts
export async function getOrder(id: string): Promise<Order | undefined> {
  const { dbGetOrder } = await import("@/lib/db/repositories/orders.repo");
  const dbOrder = await dbGetOrder(id);
  return dbOrder ? mapDbOrder(dbOrder) : undefined;
}
```

### 6. No duplicate-submit prevention gap

Checkout.tsx line 109 and the `handleValidForm` function (line 112):

```tsx
const [isSubmitting, setIsSubmitting] = React.useState(false);

async function handleValidForm(...) {
  if (isSubmitting) return; // no double orders  ← line 113
  setIsSubmitting(true);
  // ...
  finally {
    setIsSubmitting(false);
  }
}
```

And the button (lines 238–264) is `disabled={isSubmitting || disabled}`. Duplicate-submit prevention is correctly implemented.

### 7. No TanStack Query usage in confirmation page

The confirmation page uses the **TanStack Router loader** (not TanStack Query). There are no `useQuery` calls, no query keys, no `refetchInterval`. The data comes from `Route.useLoaderData()` which is populated by the loader result. This means there is no React Query cache to invalidate — the data is loaded once when the route is entered.

### 8. Animation libraries available

From `package.json`:
- `tw-animate-css ^1.3.4` — Tailwind CSS animation utilities (installed)
- No `framer-motion`, `canvas-confetti`, `react-spring`, or `tsparticles` installed

For the premium celebration animation requested, **`canvas-confetti`** would need to be added as a new dependency. It is lightweight (~7kb), maintained, and compatible with React 19. Alternatively, a pure CSS + `tw-animate-css` solution could be built without any new dependency (less rich but zero overhead).

---

## Root Cause Summary

| # | Factor | Detail |
|---|--------|--------|
| 1 | `clearCart()` before `navigate()` | Cart is empty before nav starts |
| 2 | No `pendingComponent` on the confirmation route | TanStack Router keeps checkout visible while loader runs |
| 3 | Checkout's `isEmpty` guard fires immediately | Renders "Your cart is empty" with "Browse Products" |
| 4 | Loader takes >0ms (DB + network) | The window between clear and resolve can be several seconds |

---

## Conclusions & Recommended Fixes

### Fix 1 — Move `clearCart()` to AFTER navigation lands (primary fix)

The most targeted fix: don't clear the cart until the confirmation page has actually mounted. Pass the order ID to the confirmation page and clear the cart there on mount, or use a React state flag to suppress the empty-cart guard during navigation.

**Option A (cleanest):** Add a `navigating` ref in checkout that stays `true` from `clearCart()` call until the component unmounts. Change the guard to:

```tsx
if (isEmpty && !navigatingRef.current) { /* show empty state */ }
```

When `navigate()` causes TanStack Router to unmount checkout, `navigatingRef.current` becomes moot. This prevents the guard from showing during the transition.

**Option B (simplest, zero architectural change):** Move `clearCart()` to after `navigate()` resolves by awaiting the navigate promise:

```tsx
if (result.success) {
  void qc.invalidateQueries({ queryKey: ["my-addresses"] });
  await navigate({ to: "/order-confirmation/$orderId", params: { orderId: result.order.id } });
  clearCart(); // ← AFTER navigation completes
}
```

TanStack Router's `navigate()` returns a Promise that resolves when the destination route has loaded. Awaiting it means the checkout component stays alive but with a full cart until the transition is done, so the empty-cart guard never fires.

### Fix 2 — Add `pendingComponent` to the confirmation route (defence in depth)

Even with Fix 1, add a loading skeleton so future regressions don't show a blank or wrong screen:

```tsx
export const Route = createFileRoute("/order-confirmation/$orderId")({
  loader: async ({ params }) => { ... },
  pendingComponent: OrderConfirmationSkeleton,  // ← add this
  pendingMs: 200,    // show skeleton only if loader takes >200ms
  component: OrderConfirmationPage,
});
```

### Fix 3 — Consolidate the two DB reads in `getConfirmationOrder`

Currently the handler calls `getOrder(id)` (which calls `dbGetOrder`) then calls `dbGetOrder` again for the owner check. That's two identical DB round-trips:

```tsx
// Current (two reads):
const order = await getOrder(orderId);         // → dbGetOrder internally
const owner = (await dbGetOrder(orderId))?.userId ?? null;

// Fix (one read):
const { dbGetOrder } = await import("@/lib/db/repositories/orders.repo");
const dbOrder = await dbGetOrder(orderId);
if (!dbOrder) return null;
const owner = dbOrder.userId ?? null;
if (owner) { /* auth check */ }
return mapDbOrder(dbOrder);
```

This halves the DB load on every confirmation page visit.

### Fix 4 — Remove unused imports in `getConfirmationOrder`

`getCookie` and `verifyAccessToken` are imported but never used in the handler body (line 31–32 of the confirmation route). These are dead code but benign.

### Fix 5 — Premium celebration animation

Since no confetti library is installed, `canvas-confetti` (npm package `canvas-confetti`) is the recommended addition:
- ~7kb gzip
- Zero React dependency (works with a `useEffect` + `useRef`)  
- Can be triggered once on mount and cleaned up on unmount
- Supports `prefers-reduced-motion` via a conditional call

The `tw-animate-css` classes already installed can handle the checkmark entrance animation and the text fade-in without any additional library.

---

## File Change Map (for implementer)

| File | Change type | Detail |
|------|------------|--------|
| `src/routes/checkout.tsx` | Bug fix | Await `navigate()` before calling `clearCart()`, or add navigation guard ref |
| `src/routes/order-confirmation.$orderId.tsx` | Enhancement + bug fix | Add `pendingComponent`, fix double DB read, remove unused imports, add celebration animation + premium layout |
| `package.json` | New dependency (optional) | Add `canvas-confetti` + `@types/canvas-confetti` for confetti effect |
