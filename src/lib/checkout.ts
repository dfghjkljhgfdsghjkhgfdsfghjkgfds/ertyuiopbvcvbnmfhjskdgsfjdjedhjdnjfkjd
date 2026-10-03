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
import { placeOrderService } from "@/lib/orders";
import type { PlaceOrderResult } from "@/lib/orders";

export const validatePromoFn = createServerFn({ method: "POST" })
  .validator(z.object({
    code: z.string(),
    cartItems: z.array(z.object({
      productId: z.string(),
      lineTotal: z.number(),
      quantity: z.number()
    }))
  }))
  .handler(async ({ data }) => {
    const { getCookie } = await import("@tanstack/react-start/server");
    const { verifyAccessToken } = await import("@/lib/auth");
    let userId: string | null = null;
    try {
      const token = getCookie("lm_access");
      if (token) {
        const payload = await verifyAccessToken(token);
        userId = payload?.sub ?? null;
      }
    } catch {
      // ignore
    }
    const { validatePromoCode } = await import("@/lib/promo.server");
    return validatePromoCode(data.code, userId, data.cartItems);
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
  paymentMethodId: z.enum(["cash_on_delivery", "online_payment"]),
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
      const token = getCookie("lm_access");
      if (token) {
        const payload = await verifyAccessToken(token);
        userId = payload?.sub ?? null;
      }
    } catch {
      // unauthenticated checkout is allowed
    }
    return placeOrderService({ ...data, promoCode: data.promoCode ?? null, userId });
  });

// ─── Type export for the route ────────────────────────────────────────────────

export type { PlaceOrderResult };
