/**
 * CHECKOUT SERVER FUNCTION — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Exposes placeOrder as a TanStack Start server function.
 *
 * SERVER FUNCTION GUARANTEES
 * ─────────────────────────────────────────────────────────────────────────────
 * • Runs exclusively on the server — no client-side execution path.
 * • CSRF protection provided by the csrfMiddleware in src/start.ts.
 * • All prices are recalculated server-side inside placeOrderService().
 *   The client sends only product IDs, variant IDs, and quantities.
 * • Returns a typed PlaceOrderResult — never throws for business-logic
 *   errors (only for unexpected server errors).
 *
 * USAGE (from checkout route)
 * ─────────────────────────────────────────────────────────────────────────────
 *   const result = await placeOrder({ data: input });
 *   if (result.success) navigate to /order-confirmation/${result.order.id}
 *   else show result.errors to the user
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
// Type-only import: the order service (and its DB code) is lazy-loaded inside
// the server handlers so none of it reaches the browser bundle.
import type { PlaceOrderResult } from "@/lib/orders";

export const validatePromoFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      code: z.string().max(40),
      cartItems: z
        .array(
          z.object({
            productId: z.string().min(1),
            variantId: z.string().nullable().optional(),
            quantity: z.number().int().min(1).max(999),
          }),
        )
        .max(100),
    }),
  )
  .handler(async ({ data }) => {
    const { getCookie } = await import("@tanstack/react-start/server");
    const { verifyAccessToken } = await import("@/lib/auth");
    let userId: string | null = null;
    let email: string | null = null;
    try {
      const { readSession } = await import("@/lib/session.server");
      const payload = await readSession("customer");
      if (payload) {
        userId = payload?.sub ?? null;
        email = payload?.email ?? null;
      }
    } catch {
      // ignore
    }
    // Same code path as order placement, so the preview always matches the order.
    const { calculateOrderTotals } = await import("@/lib/orders");
    const totals = await calculateOrderTotals(
      data.cartItems.map((i) => ({
        productId: i.productId,
        variantId: i.variantId ?? null,
        quantity: i.quantity,
      })),
      data.code,
      { userId, email },
    );
    const quote = {
      shippingCost: totals.shippingCost,
      taxAmount: totals.taxAmount,
      orderTotal: totals.orderTotal,
    };
    if (!totals.promoApplied) {
      return {
        isValid: false as const,
        error: totals.promoError ?? "Promo code cannot be applied.",
        discountAmount: 0,
        freeShipping: false,
        quote,
      };
    }
    return {
      isValid: true as const,
      promoApplied: totals.promoApplied,
      discountAmount: totals.promoDiscount,
      freeShipping: totals.promoFreeShipping,
      quote,
    };
  });

// ─── Input schema (Zod) ───────────────────────────────────────────────────────
// Validated server-side before any processing.

const shippingAddressSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  phone: z.string().min(7, "Valid phone number is required"),
  email: z.string().email("Valid email address is required"),
  address: z.string().min(5, "Street address is required"),
  apartment: z.string().nullable(),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State / Province is required"),
  postalCode: z.string().min(2, "Postal code is required"),
  country: z.string().min(2, "Country is required"),
});

const cartItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().nullable(),
  quantity: z.number().int().min(1).max(999),
});

const placeOrderInputSchema = z.object({
  cartItems: z.array(cartItemSchema).min(1, "Cart cannot be empty"),
  shippingAddress: shippingAddressSchema,
  paymentMethodId: z.enum(["cash_on_delivery", "bank_transfer", "online_payment"]),
  shippingMethodId: z.string().min(1),
  promoCode: z.string().nullable().optional(),
  notes: z.string().nullable(),
});

// ─── Server function ──────────────────────────────────────────────────────────

export const placeOrder = createServerFn({ method: "POST" })
  .validator(placeOrderInputSchema)
  .handler(async ({ data }): Promise<PlaceOrderResult> => {
    // Optionally attach authenticated userId to the order
    const { getCookie } = await import("@tanstack/react-start/server");
    const { verifyAccessToken } = await import("@/lib/auth");
    let userId: string | null = null;
    try {
      const { readSession } = await import("@/lib/session.server");
      const payload = await readSession("customer");
      if (payload) {
        userId = payload?.sub ?? null;
      }
    } catch {
      // unauthenticated checkout is allowed
    }
    const { placeOrderService } = await import("@/lib/orders");
    return placeOrderService({ ...data, promoCode: data.promoCode ?? null, userId });
  });

// ─── Type export for the route ────────────────────────────────────────────────

export type { PlaceOrderResult };
