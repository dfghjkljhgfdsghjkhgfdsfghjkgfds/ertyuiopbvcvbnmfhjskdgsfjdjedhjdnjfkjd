/**
 * CHECKOUT SERVER FUNCTIONS — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * quoteCart       — server-authoritative totals for the cart (shipping for the
 *                   chosen destination, delivery estimate, promo, tax, total).
 *                   The cart drawer, cart page and checkout all display this.
 * validatePromoFn — quoteCart with a promo code (kept for the promo UI).
 * placeOrder      — validates the Nepal address and re-prices everything.
 *
 * The client only ever sends product ids, variant ids, quantities, a promo
 * code and a destination (province / district / area ids). Prices, stock,
 * delivery charges and dates are always recalculated here.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
<<<<<<< HEAD
// Type-only imports: the order service (and its DB code) is lazy-loaded inside
=======
// Type-only import: the order service (and its DB code) is lazy-loaded inside
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
// the server handlers so none of it reaches the browser bundle.
import type { PlaceOrderResult } from "@/lib/orders";
import type { DeliveryEstimate } from "@/lib/fulfilment";

const cartItemsSchema = z
  .array(
    z.object({
      productId: z.string().min(1).max(160),
      variantId: z.string().max(160).nullable().optional(),
      quantity: z.number().int().min(1).max(999),
    }),
  )
  .max(100);

const destinationSchema = z
  .object({
    provinceId: z.string().max(80).nullable().optional(),
    districtId: z.string().min(1).max(80),
    areaId: z.string().max(160).nullable().optional(),
  })
  .nullable()
  .optional();

async function currentCustomer() {
  try {
    const { readSession } = await import("@/lib/session.server");
    const payload = await readSession("customer");
    return { userId: payload?.sub ?? null, email: payload?.email ?? null };
  } catch {
    return { userId: null, email: null };
  }
}

export type CartQuote = {
  subtotal: number;
  shippingCost: number;
  /** No destination chosen yet — shipping not priced */
  shippingPending: boolean;
  taxAmount: number;
  orderTotal: number;
  delivery: {
    zoneName: string;
    estimate: DeliveryEstimate;
    freeByThreshold: boolean;
    freeShippingAbove: number | null;
    destinationLabel: string;
  } | null;
  /** Blocking problems (out of stock, can't deliver to this address…) */
  issues: { code: string; message: string; productId?: string | undefined }[];
  promo:
    | { isValid: true; promoApplied: string; discountAmount: number; freeShipping: boolean }
    | { isValid: false; error: string }
    | null;
};

async function buildQuote(data: {
  cartItems: z.infer<typeof cartItemsSchema>;
  code?: string | null | undefined;
  destination?: z.infer<typeof destinationSchema>;
}): Promise<CartQuote> {
  const customer = await currentCustomer();
  const { calculateOrderTotals } = await import("@/lib/orders");
  const totals = await calculateOrderTotals(
    data.cartItems.map((i) => ({
      productId: i.productId,
      variantId: i.variantId ?? null,
      quantity: i.quantity,
    })),
    data.code || null,
    customer,
    data.destination ?? null,
  );
  return {
    subtotal: totals.subtotal,
    shippingCost: totals.shippingCost,
    shippingPending: totals.shippingPending,
    taxAmount: totals.taxAmount,
    orderTotal: totals.orderTotal,
    delivery: totals.delivery
      ? {
          zoneName: totals.delivery.zoneName,
          estimate: totals.delivery.estimate,
          freeByThreshold: totals.delivery.freeByThreshold,
          freeShippingAbove: totals.delivery.freeShippingAbove,
          destinationLabel: [totals.delivery.location.area, totals.delivery.location.district]
            .filter(Boolean)
            .join(", "),
        }
      : null,
    issues: totals.errors,
    promo: !data.code
      ? null
      : totals.promoApplied
        ? {
            isValid: true,
            promoApplied: totals.promoApplied,
            discountAmount: totals.promoDiscount,
            freeShipping: totals.promoFreeShipping,
          }
        : { isValid: false, error: totals.promoError ?? "Promo code cannot be applied." },
  };
}

export const quoteCart = createServerFn({ method: "POST" })
  .validator(
    z.object({
      cartItems: cartItemsSchema,
      code: z.string().max(40).nullable().optional(),
      destination: destinationSchema,
    }),
  )
  .handler(async ({ data }) => buildQuote(data));

export const validatePromoFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      code: z.string().max(40),
<<<<<<< HEAD
      cartItems: cartItemsSchema,
      destination: destinationSchema,
    }),
  )
  .handler(async ({ data }) => {
    const quote = await buildQuote(data);
    const summary = {
      shippingCost: quote.shippingCost,
      taxAmount: quote.taxAmount,
      orderTotal: quote.orderTotal,
    };
    if (!quote.promo?.isValid) {
      return {
        isValid: false as const,
        error:
          quote.promo && !quote.promo.isValid ? quote.promo.error : "Promo code cannot be applied.",
        discountAmount: 0,
        freeShipping: false,
        quote: summary,
      };
    }
    return {
      isValid: true as const,
      promoApplied: quote.promo.promoApplied,
      discountAmount: quote.promo.discountAmount,
      freeShipping: quote.promo.freeShipping,
      quote: summary,
=======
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
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
    };
  });

// ─── Place order ──────────────────────────────────────────────────────────────

/** Nepal mobile (98/97/96…) or landline numbers, with optional +977 / spaces / dashes. */
export const NEPAL_PHONE = /^(\+?977[\s-]?)?(9[6-8]\d{8}|0?\d{1,2}[\s-]?\d{6,7})$/;

const addressSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s()-]/g, ""))
    .refine((v) => NEPAL_PHONE.test(v), "Enter a valid Nepal phone number"),
  email: z.string().trim().email("Valid email address is required").max(160),
  provinceId: z.string().min(1, "Province is required").max(80),
  districtId: z.string().min(1, "District is required").max(80),
  areaId: z.string().max(160).nullable(),
  areaName: z.string().trim().max(120).nullable(),
  ward: z.string().trim().max(10).nullable(),
  address: z.string().trim().min(3, "Full address is required").max(300),
  landmark: z.string().trim().max(160).nullable(),
});

const placeOrderInputSchema = z.object({
<<<<<<< HEAD
  cartItems: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().nullable(),
        quantity: z.number().int().min(1).max(999),
      }),
    )
    .min(1, "Cart cannot be empty")
    .max(100),
  shippingAddress: addressSchema,
  /** Saves the address to the customer's address book after a successful order */
  saveAddress: z
    .object({ label: z.string().trim().max(30).nullable(), makeDefault: z.boolean() })
    .nullable()
    .optional(),
=======
  cartItems: z.array(cartItemSchema).min(1, "Cart cannot be empty"),
  shippingAddress: shippingAddressSchema,
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  paymentMethodId: z.enum(["cash_on_delivery", "bank_transfer", "online_payment"]),
  shippingMethodId: z.string().min(1),
  promoCode: z.string().nullable().optional(),
  notes: z.string().max(500).nullable(),
});

export const placeOrder = createServerFn({ method: "POST" })
  .validator(placeOrderInputSchema)
  .handler(async ({ data }): Promise<PlaceOrderResult> => {
<<<<<<< HEAD
    // Checkout requires a signed-in customer (the route redirects guests).
    const { userId } = await currentCustomer();
    if (!userId) {
      return {
        success: false,
        errors: [{ code: "ADDRESS_INVALID", message: "Please sign in again to place your order." }],
      };
    }
    const { saveAddress, ...rest } = data;
    const { placeOrderService } = await import("@/lib/orders");
    const result = await placeOrderService({ ...rest, promoCode: data.promoCode ?? null, userId });

    if (result.success && saveAddress) {
      try {
        const { saveCustomerAddress } = await import("@/lib/addresses.server");
        await saveCustomerAddress(userId, null, {
          ...data.shippingAddress,
          label: saveAddress.label,
          isDefault: saveAddress.makeDefault,
        });
      } catch (err) {
        // The order is placed; failing to save the address book entry isn't fatal.
        console.error("[placeOrder] save address", err);
      }
    }
    return result;
=======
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
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  });

// ─── Type export for the route ────────────────────────────────────────────────

export type { PlaceOrderResult };
