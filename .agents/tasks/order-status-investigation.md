# Order Status Investigation Report

## Summary

**Root cause found.** When a customer places a Cash on Delivery (COD) order, `placeOrderService` in `src/lib/orders.ts` explicitly sets the initial status to `"confirmed"` instead of `"pending"` or `"placed"`. For all other payment methods it uses `"payment_pending"`. Neither case produces the desired `"pending"` (Order Placed) status.

The fix is a one-liner in `src/lib/orders.ts`: change the status selection logic so that *all* newly created orders start at `"pending"`, regardless of payment method. Admins then move orders forward to `"confirmed"` via the existing `updateOrderStatus` function in `/admin/orders`.

---

## Evidence

### 1. Where orders are created

**Primary server function:** `src/lib/checkout.ts` — `placeOrder` (exported `createServerFn`)

Flow:
1. Customer submits the checkout form → `handleValidForm` in `src/routes/checkout.tsx` calls `placeOrder({ data: { ... } })`.
2. `placeOrder` calls `placeOrderService` in `src/lib/orders.ts`.
3. `placeOrderService` calls `dbCreateOrder` in `src/lib/db/repositories/orders.repo.ts` (shimmed from `backend/repositories/orders/orders.repo.ts`).

There is no separate "Buy Now" server function — the checkout flow is the same regardless of whether the customer reached checkout via the cart or a direct Buy Now button.

### 2. The initial status value being set

**File:** `src/lib/orders.ts`, inside `placeOrderService`:

```ts
// Line ~290-293
const status =
  payment!.isOffline && input.paymentMethodId === "cash_on_delivery"
    ? "confirmed"          // ← THIS IS THE BUG
    : "payment_pending";
```

| Payment method     | Assigned status   | Expected status |
|--------------------|-------------------|-----------------|
| `cash_on_delivery` | `"confirmed"` ❌  | `"pending"` ✅  |
| any other method   | `"payment_pending"` | `"pending"` ✅ |

### 3. Is there an order_status_history table?

Yes. Defined in `src/lib/db/schema/commerce.ts` as `orderStatusHistory`.

On order creation, `dbCreateOrder` inserts this history entry:

```ts
// backend/repositories/orders/orders.repo.ts, inside the transaction
const historyEntry: NewOrderStatusHistory = {
  id: genId("osh"),
  orderId,
  oldStatus: null,
  newStatus: order.status ?? "pending",   // uses whatever status was passed in
  note: "Order placed",
  createdAt: now,
};
await tx.insert(orderStatusHistory).values(historyEntry);
```

So the history entry records whatever status the caller passed. Fix the caller (`placeOrderService`) and the history will automatically record `"pending"` with note `"Order placed"`.

### 4. Valid order statuses

**Schema (DB enum)** — `src/lib/db/schema/commerce.ts`:
```ts
status: text("status", {
  enum: [
    "pending",
    "payment_pending",
    "confirmed",
    "processing",
    "shipped",
    "out_for_delivery",
    "delivered",
    "cancelled",
    "refunded",
  ],
}).notNull().default("pending"),
```

**TypeScript type** — `src/lib/orders.ts`:
```ts
export type OrderStatus =
  | "pending"
  | "payment_pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "refunded";
```

Both are in sync. The DB column default is already `"pending"`, which confirms the intent was for orders to start as pending.

**Note:** There is no `"placed"` status in the codebase. The status that means "Order Placed" is `"pending"`. In `src/components/account/order-status.tsx`, `ORDER_BADGE["pending"]` is `"Order Placed"`.

### 5. Admin panel — confirming an order

**File:** `src/routes/admin/orders.tsx`

The `updateOrderStatus` server function exists and is fully implemented:

```ts
export const updateOrderStatus = createServerFn({ method: "POST" })
  .validator(updateOrderStatusSchema)   // id + status + optional note
  .handler(async ({ data: { id, status, note } }) => {
    const admin = await requireAdmin();
    await requirePermission(admin, status === "cancelled" ? "orders.cancel" : ...);
    await dbUpdateOrderStatus(id, status, admin.id, note);
    await writeAuditLog({ ... });
    return { success: true };
  });
```

The admin orders page (`/admin/orders`) renders a `<select>` for each order row, allowing the admin to pick any status including `"confirmed"`. This already works correctly — the only change needed is in `placeOrderService` so new orders arrive as `"pending"` rather than `"confirmed"`.

### 6. Storefront order tracking UI

**File:** `src/components/account/order-status.tsx`

The `TRACK_STEPS` array defines the visual progress steps shown on the order detail/tracking page (`/orders/:orderId`):

```ts
export const TRACK_STEPS = [
  { key: "pending",           label: "Order Placed",      icon: ClipboardCheck },
  { key: "confirmed",         label: "Confirmed",         icon: Check },
  { key: "processing",        label: "Packed",            icon: Package },
  { key: "shipped",           label: "Shipped",           icon: PackageCheck },
  { key: "out_for_delivery",  label: "Out for Delivery",  icon: Truck },
  { key: "delivered",         label: "Delivered",         icon: Home },
] as const;
```

The step is highlighted when `stepIndex(order.status) >= idx`. Starting at `"pending"` means only "Order Placed" is highlighted on the customer's screen immediately after checkout. When the admin changes to `"confirmed"`, the second step lights up. This is the correct intended behaviour.

### 7. The order confirmation / post-checkout page

**Route:** `/orders/:orderId?placed=1` — rendered by `src/routes/orders_.$orderId.tsx`

There is **no separate** order confirmation page. The legacy route `/order-confirmation/:orderId` (`src/routes/order-confirmation.$orderId.tsx`) just redirects to `/orders/:orderId`.

Post-checkout flow:
1. Checkout succeeds → `navigate` to `/orders/:orderId?placed=1`
2. The `Celebration` component fires (confetti + overlay: "Your order has been placed successfully.")
3. After 4.5 seconds (or user clicks "Track my order"), `?placed=1` is stripped and the tracking page shows.
4. The tracking page polls every 20 seconds via `refetchInterval: 20_000`, so admin status changes appear without a page refresh.

**What the customer sees today (before the fix):** The tracking stepper shows TWO steps highlighted ("Order Placed" + "Confirmed") immediately after checkout, because the order was already in `"confirmed"` status.

**What they should see (after the fix):** Only "Order Placed" is highlighted. "Confirmed" lights up only after an admin explicitly updates the status.

---

## Conclusions and Recommended Fix

### Root Cause

`src/lib/orders.ts` — `placeOrderService` — line ~290:

```ts
// CURRENT (WRONG)
const status =
  payment!.isOffline && input.paymentMethodId === "cash_on_delivery"
    ? "confirmed"
    : "payment_pending";
```

### Fix

Change it to:

```ts
// FIXED — all orders start as "pending" regardless of payment method
const status: OrderStatus = "pending";
```

This is a one-line change. No schema migration required (the DB column already supports `"pending"` and defaults to it). No admin panel changes required (the status change mechanism already exists and works).

### Optional: improve COD UX

Currently, `payment_pending` is shown on screen as "Awaiting Payment". For a COD order that starts as `"pending"`, the admin can move it directly to `"confirmed"` → `"processing"` → `"shipped"` etc. If you want to auto-confirm COD orders after a delay (e.g. once the rider is dispatched), that can be a separate admin workflow and does not require auto-assigning `"confirmed"` at creation time.

### Files to change

| File | Change |
|------|--------|
| `src/lib/orders.ts` | Replace the `status` ternary (line ~290) with `const status: OrderStatus = "pending"` |

No other files need changes. The admin panel, schema, tracking UI, and status history table all already support the correct flow.
