# Order Confirmation Flash Fix + Premium Success Animation

The change addresses a real UX bug: the checkout page's empty-cart guard was firing against the freshly-cleared cart while TanStack Router held the checkout component mounted during the confirmation route's loader round-trip. The fix reverses the operation order in `checkout.tsx` (navigate first, clear cart after) and rewrites the confirmation route to be entirely independent of cart state, using a dedicated server function and TanStack Router's `pendingComponent`/`errorComponent` hooks. A canvas-confetti celebration is added as a dependency.

**Watch for:** (1) The `await navigate(...)` assumption — TanStack Router may not fully unmount checkout before `clearCart()` runs; tested claim but not confirmed by framework docs. (2) Guest order authorization — unauthenticated users who placed an order without logging in will receive a `null` response and see "Order not found" rather than their confirmation. (3) The confetti `requestAnimationFrame` loop has no early-exit cleanup if the component unmounts during the 2.5-second burst.

**Verdict**: NEEDS_CHANGES

---

## High-level view

The root cause of the flash was correctly identified: `clearCart()` ran before `navigate()` completed, making `isEmpty = true` while checkout was still mounted and the confirmation loader was in-flight. Reversing the call order — `await navigate(...)` then `clearCart()` — is a reasonable fix, but it depends on `navigate()` resolving only after the destination route has fully loaded and checkout has unmounted, which is not guaranteed by TanStack Router's navigation model in all configurations.

The new confirmation route cleanly owns its own data. It reads the order directly from the DB via a dedicated server function, throws `notFound()` when the record is absent, and delegates loading/error states to the router's built-in lifecycle hooks rather than rendering conditions inside the component. That eliminates the cart dependency entirely, which is the right architectural direction.

Authorization is partial. The server function correctly verifies that a logged-in customer matches the order owner, but the `if (owner)` guard means orders without a `userId` (guest checkouts) are served to anyone who knows the order ID. Whether that's the intended guest-access pattern depends on application policy; it is not surfaced as an explicit decision anywhere in the code.

The confetti implementation is well-scoped: `useEffect` with empty deps fires once on mount, `prefers-reduced-motion` is checked before the first burst, and `canvas-confetti` manages its own canvas. The only gap is that the `requestAnimationFrame` loop for the side-cannon phase has no reference it can cancel if the component unmounts during those 2.5 seconds.

---

<details>
<summary>Issues (4)</summary>

1. **`await navigate(...)` unmount timing not guaranteed** — TanStack Router's `navigate()` resolves when navigation is committed, not necessarily after the originating component is unmounted. If checkout remains mounted briefly after `navigate()` resolves, `clearCart()` will still set `isEmpty = true` while the confirmation loader is running, reproducing the original flash. Verify by inspecting TanStack Router's `navigate` return-value contract or by replacing the pattern with a navigation-state guard (e.g. `isNavigating` flag that disables the empty-cart branch during submission).

2. **Guest order authorization gap** — `getConfirmationOrder` only checks the session when `dbOrder.userId` is non-null (`if (owner) { ... }`). For guest orders where `userId` is null, the early return is skipped and the order is returned unconditionally. Any visitor who knows or guesses a guest order ID gets the full order details. If guest checkout is supported, add a secondary token (e.g. a secret stored in sessionStorage at checkout time and matched server-side) or at minimum document the intentional policy.

3. **`requestAnimationFrame` loop not cancelled on unmount** — The side-cannon confetti fires in a `requestAnimationFrame` loop that runs for 2.5 seconds. The `useEffect` callback has no cleanup (`return () => { ... }`) so the loop continues after unmount (e.g. user clicks "Continue Shopping" during the burst). `canvas-confetti` will attempt to draw on a canvas that is no longer in context. Fix: store the `requestAnimationFrame` handle in a `ref` and cancel it in the cleanup function.

4. **`saveAddress` hardcoded to `null`** — `checkout.tsx` sends `saveAddress: null` unconditionally. If `PlaceOrderInput` defines this field and it previously accepted a boolean, downstream code that acts on it will never save addresses. This appears to be a pre-existing issue but is visible in the changed file; worth confirming it's intentional or that the field is unused by the server.

</details>

<details>
<summary>Details</summary>

### `await navigate(...)` as the fix mechanism

The fix in `checkout.tsx` (lines ~118–121) reads:
```ts
await navigate({ to: "/order-confirmation/$orderId", params: { orderId: result.order.id } });
clearCart();
```
The accompanying comment explains the intent: checkout stays mounted while the confirmation loader runs, so `clearCart()` before navigate would set `isEmpty = true` and trigger the empty-cart JSX. Reversing the order is semantically correct *if* `navigate()` resolves only after the destination component is fully mounted and the source component is unmounted.

TanStack Router's `navigate()` returns a Promise that resolves when the navigation has been applied to the router state, not necessarily when the React tree has been committed (unmounted source + mounted destination). If checkout remains in the tree for even one render cycle after `navigate()` resolves — which is possible depending on how the framework batches renders — `clearCart()` will still fire while `isEmpty` is still being read by the mounted checkout. This is a timing risk, not a certainty, but the fix should be validated against the framework's actual guarantees or hardened by disabling the `isEmpty` guard during the submission phase (e.g. `if (isEmpty && !isSubmitting)`).

### Authorization on the confirmation route

`getConfirmationOrder` (lines ~32–44 of `order-confirmation.$orderId.tsx`):
```ts
const owner = dbOrder.userId ?? null;
if (owner) {
  const { readSession } = await import("@/lib/session.server");
  const payload = await readSession("customer");
  if (payload?.sub !== owner) return null;
}
return mapDbOrder(dbOrder);
```
When `owner` is null the function returns the order to any caller. The `dbGetOrder` query filters soft-deleted rows (`isNull(orders.deletedAt)`) which is correct. But an unauthenticated request for a guest order with a known ID bypasses the authorization block entirely. The format of order IDs (`LM-YYYYMMDD-XXXXX`) is guessable by enumeration — the random suffix is only 5 alphanumeric characters, giving ~60 million combinations per day, which is brute-forceable. This needs either a rate-limit on the endpoint or a secondary access token.

### Confetti cleanup

The `useEffect` body:
```ts
const end = Date.now() + 2500;
const frame = (): void => {
  if (Date.now() > end) return;  // early return stops scheduling, no cancel
  ...
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
// canvas-confetti manages its own canvas — no cleanup required
```
The comment "no cleanup required" is true for the canvas itself but not for the in-flight `requestAnimationFrame` chain. After unmount, `frame` will continue to be called until `Date.now() > end`. Each call invokes `confetti()` on a canvas that `canvas-confetti` may have already detached. The fix is straightforward:
```ts
let rafId: number;
const frame = (): void => {
  if (Date.now() > end) return;
  // ... confetti calls
  rafId = requestAnimationFrame(frame);
};
rafId = requestAnimationFrame(frame);
return () => cancelAnimationFrame(rafId);
```

### No fake data

All displayed values — order ID, total, items, address, dates — are read directly from the `order` object returned by `mapDbOrder()`. `mapDbOrder` reconstructs the order from DB columns and JSON snapshots. No hardcoded strings, prices, or dates are present in the confirmation component. The "What Happens Next" steps are static instructional text, not order-specific data — that is appropriate.

### Storefront protection

Only `src/routes/checkout.tsx` and `src/routes/order-confirmation.$orderId.tsx` were modified. Both are explicitly permitted changes under the storefront protection rules (data-layer wiring and confirmation-page rewrite). No `src/components/` files outside `src/components/admin/` were touched. `canvas-confetti` and `@types/canvas-confetti` were added to `package.json` — these are new production and dev dependencies respectively and do not affect any frozen storefront components.

### TypeScript

Return types are explicit on the server function (`Promise<Order | null>`), all sub-components carry `: React.ReactElement` return types. `mapDbOrder` is imported from `@/lib/orders` and its return type is the inferred `Order` type from the schema — no `any` or `@ts-ignore` present in the reviewed files. The `Order.delivery` shape (lines ~116–121 of `orders.ts`) matches the access patterns in the confirmation page.

</details>

---

## File map

<details>
<summary>Changed files</summary>

- `src/routes/checkout.tsx` — `await navigate(...)` before `clearCart()` to prevent the empty-cart flash
- `src/routes/order-confirmation.$orderId.tsx` — full rewrite: dedicated server function, `pendingComponent`, `errorComponent`, canvas-confetti celebration, all order fields from DB
- `package.json` — added `canvas-confetti@1.9.3` (dependency) and `@types/canvas-confetti@1.6.4` (devDependency)

</details>
