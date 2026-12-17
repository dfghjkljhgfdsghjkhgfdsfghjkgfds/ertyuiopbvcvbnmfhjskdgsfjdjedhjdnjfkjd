/**
 * CHECKOUT SERVER FUNCTIONS — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * quoteCart       — server-authoritative totals for the cart (shipping for the
 *                   chosen destination, delivery estimate, promo, tax, total).
 *                   The cart drawer, cart page and checkout all display this.
 * validatePromoFn — quoteCart with a promo code (kept for the promo UI).
 * placeOrder      — validates the US address and re-prices everything.
 *
 * The client only ever sends product ids, variant ids, quantities, a promo
 * code and a destination (province / district / area ids). Prices, stock,
 * delivery charges and dates are always recalculated here.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
// Type-only imports: the order service (and its DB code) is lazy-loaded inside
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

// Matches the Destination type (see fulfilment.ts): label + dropdown ids.
const destinationSchema = z
  .object({
    city: z.string().trim().min(2).max(100),
    provinceId: z.string().max(80).nullable().optional(),
    districtId: z.string().max(80).nullable().optional(),
    areaId: z.string().max(160).nullable().optional(),
    wardNumber: z.number().int().min(1).max(99).nullable().optional(),
    localityId: z.string().max(160).nullable().optional(),
    localityName: z.string().trim().max(120).nullable().optional(),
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
  pickup?: boolean | undefined;
}): Promise<CartQuote> {
  const { viewerCanSeePrices } = await import("@/lib/price-gate.server");
  if (!(await viewerCanSeePrices())) {
    return {
      subtotal: 0,
      shippingCost: 0,
      shippingPending: true,
      taxAmount: 0,
      orderTotal: 0,
      delivery: null,
      issues: [{ code: "AUTH_REQUIRED", message: "Register or sign in to see wholesale prices." }],
      promo: null,
    };
  }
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
    data.pickup ? null : (data.destination ?? null),
    { pickup: !!data.pickup },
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
          destinationLabel: data.pickup
            ? "Store pickup"
            : [totals.delivery.location.area, totals.delivery.location.district]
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
      pickup: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => buildQuote(data));

export const validatePromoFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      code: z.string().max(40),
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
    };
  });

// ─── Place order ──────────────────────────────────────────────────────────────

/** US phone: 10 digits, optional +1 / 1 prefix (spaces, dashes, dots and brackets are stripped first). */
export const US_PHONE = /^(\+?1)?[2-9]\d{2}[2-9]\d{6}$/;
/** 5-digit ZIP or ZIP+4 */
export const US_ZIP = /^\d{5}(-\d{4})?$/;

const addressSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s().-]/g, ""))
    .refine((v) => US_PHONE.test(v), "Enter a valid US phone number"),
  email: z.string().trim().email("Valid email address is required").max(160),
  // Required for delivery orders (checked below); empty for store pickup
  city: z.string().trim().max(100),
  provinceId: z.string().max(80).nullable().optional(),
  districtId: z.string().max(80).nullable().optional(),
  areaId: z.string().max(160).nullable().optional(),
  wardNumber: z.number().int().min(1).max(99).nullable().optional(),
  localityId: z.string().max(160).nullable().optional(),
  localityName: z.string().trim().max(120).nullable().optional(),
  address: z.string().trim().max(250),
  apartment: z.string().trim().max(60).nullable().optional(),
  state: z.string().trim().max(2).nullable().optional(),
  postalCode: z.string().trim().max(10).nullable().optional(),
  ward: z.string().trim().max(20).nullable(),
  landmark: z.string().trim().max(120).nullable(),
});

const placeOrderInputSchema = z
  .object({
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
    paymentMethodId: z.enum(["cash_on_delivery", "bank_transfer", "online_payment"]),
    shippingMethodId: z.string().min(1),
    /** "pickup" = I will pick up at the store (no delivery charge) */
    fulfilment: z.enum(["delivery", "pickup"]).default("delivery"),
    promoCode: z.string().nullable().optional(),
    notes: z.string().max(500).nullable(),
  })
  .superRefine((d, ctx) => {
    if (d.fulfilment === "pickup") return;
    if (d.shippingAddress.city.length < 2)
      ctx.addIssue({
        code: "custom",
        path: ["shippingAddress", "city"],
        message: "City is required",
      });
    if (!/^[A-Z]{2}$/i.test(d.shippingAddress.state ?? ""))
      ctx.addIssue({
        code: "custom",
        path: ["shippingAddress", "state"],
        message: "Choose a state",
      });
    if (!US_ZIP.test(d.shippingAddress.postalCode ?? ""))
      ctx.addIssue({
        code: "custom",
        path: ["shippingAddress", "postalCode"],
        message: "Enter a valid ZIP code",
      });
    if (d.shippingAddress.address.length < 5)
      ctx.addIssue({
        code: "custom",
        path: ["shippingAddress", "address"],
        message: "Full delivery address is required",
      });
  });

export const placeOrder = createServerFn({ method: "POST" })
  .validator(placeOrderInputSchema)
  .handler(async ({ data }): Promise<PlaceOrderResult> => {
    // Checkout requires a signed-in customer (the route redirects guests).
    const { userId } = await currentCustomer();
    if (!userId) {
      return {
        success: false,
        errors: [{ code: "ADDRESS_INVALID", message: "Please sign in again to place your order." }],
      };
    }
    // Wholesale: only approved business accounts can order.
    const { isActiveCustomer } = await import("@/lib/price-gate.server");
    if (!(await isActiveCustomer(userId))) {
      return {
        success: false,
        errors: [
          {
            code: "ADDRESS_INVALID",
            message: "Your business account is waiting for approval. You can order as soon as our team approves it.",
          },
        ],
      };
    }
    const { saveAddress, ...rest } = data;
    const { placeOrderService } = await import("@/lib/orders");
    const result = await placeOrderService({ ...rest, promoCode: data.promoCode ?? null, userId });

    if (result.success) {
      // Stock and sold counts changed — refresh cached product data.
      const { invalidateCache } = await import("@/lib/server-cache");
      invalidateCache("sf:");

      // New-order alert to the store + confirmation to the customer (never fails the order).
      try {
        const [{ sendOrderEmails }, { getServerStoreConfig }] = await Promise.all([
          import("@/lib/order-email.server"),
          import("@/lib/orders"),
        ]);
        const { name } = await getServerStoreConfig();
        await sendOrderEmails(result.order, name);
      } catch (err) {
        console.error("[placeOrder] order emails", err);
      }
    }

    if (result.success && saveAddress) {
      try {
        const { saveCustomerAddress } = await import("@/lib/addresses.server");
        const a = data.shippingAddress;
        if (a.districtId) {
          await saveCustomerAddress(userId, null, {
            label: saveAddress.label,
            fullName: a.fullName,
            phone: a.phone,
            email: a.email,
            provinceId: a.provinceId ?? "",
            districtId: a.districtId,
            areaId: a.areaId ?? null,
            areaName: null,
            ward: a.ward,
            wardNumber: a.wardNumber ?? null,
            localityId: a.localityId ?? null,
            localityName: a.localityName ?? null,
            address: a.address,
            landmark: a.landmark,
            isDefault: saveAddress.makeDefault,
          });
        }
      } catch (err) {
        // The order is placed; failing to save the address book entry isn't fatal.
        console.error("[placeOrder] save address", err);
      }
    }
    return result;
  });

// ─── Type export for the route ────────────────────────────────────────────────

export type { PlaceOrderResult };
