/**
 * ORDER SERVICE — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Server-side order business logic.
 *
 * PERSISTENCE
 * ─────────────────────────────────────────────────────────────────────────────
 * Orders are persisted to the database via src/lib/db/repositories/orders.repo.ts
 * The in-memory orderStore and inventoryDeltas have been removed.
 *
 * PRICE INTEGRITY
 * ─────────────────────────────────────────────────────────────────────────────
 * Prices are NEVER trusted from the client. The server re-fetches every
 * product from the catalogue and recalculates the order total.
 */

import { storeConfig } from "@/config/store";
import { getProduct } from "@/lib/products";
import type { PaymentMethodId } from "@/lib/payments";

// ─── Types ────────────────────────────────────────────────────────────────────

export type OrderStatus =
  | "pending"
  | "payment_pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";

export type OrderItem = {
  productId: string;
  variantId: string | null;
  productName: string;
  variantLabel: string | null;
  sku: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  lineTotal: number;
};

export type ShippingAddress = {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  apartment: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

export type Order = {
  id: string;
  status: OrderStatus;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  paymentMethodId: PaymentMethodId;
  currencyCode: string;
  subtotal: number;
  shippingCost: number;
  taxAmount: number;
  orderTotal: number;
  discountTotal: number;
  createdAt: string;
  updatedAt: string;
  notes: string | null;
};

// ─── Validation errors ────────────────────────────────────────────────────────

export type OrderValidationError = {
  code: "EMPTY_CART" | "OUT_OF_STOCK" | "PRODUCT_UNAVAILABLE" | "PRICE_CHANGED";
  message: string;
  productId?: string;
};

// ─── Input from checkout form ─────────────────────────────────────────────────

export type PlaceOrderInput = {
  cartItems: {
    productId: string;
    variantId: string | null;
    quantity: number;
  }[];
  shippingAddress: ShippingAddress;
  paymentMethodId: PaymentMethodId;
  shippingMethodId: string;
  promoCode?: string | null | undefined;
  notes: string | null;
  userId?: string | null;
};

export type PlaceOrderResult =
  { success: true; order: Order } | { success: false; errors: OrderValidationError[] };

// ─── Server-side price calculator ─────────────────────────────────────────────

/**
 * Recalculate all order totals server-side from the authoritative product
 * catalogue. Never trust client-submitted prices.
 */
export async function calculateOrderTotals(
  items: PlaceOrderInput["cartItems"],
  promoCode?: string | null,
  userId?: string | null
): Promise<{
  orderItems: OrderItem[];
  subtotal: number;
  discountTotal: number;
  shippingCost: number;
  taxAmount: number;
  orderTotal: number;
  promoApplied?: string | undefined;
  errors: OrderValidationError[];
}> {
  const orderItems: OrderItem[] = [];
  const errors: OrderValidationError[] = [];
  let subtotal = 0;
  let discountTotal = 0;

  for (const cartItem of items) {
    const product = getProduct(cartItem.productId);

    if (!product || !product.isPublished) {
      errors.push({
        code: "PRODUCT_UNAVAILABLE",
        message: `Product "${cartItem.productId}" is no longer available.`,
        productId: cartItem.productId,
      });
      continue;
    }

    // Resolve variant
    let variant = null;
    if (cartItem.variantId) {
      variant = product.variants.find((v) => v.id === cartItem.variantId) ?? null;
      if (!variant) {
        errors.push({
          code: "PRODUCT_UNAVAILABLE",
          message: `Selected variant for "${product.name}" is no longer available.`,
          productId: product.id,
        });
        continue;
      }
    }

    // Server-authoritative price
    const unitPrice = variant?.price ?? product.price;
    const compareAt = variant?.compareAtPrice ?? product.compareAtPrice;

    // Stock check
    if (product.trackInventory) {
      const available = variant?.stockQty ?? product.stockQty;
      const effective = available ?? Infinity;
      if (effective < cartItem.quantity) {
        errors.push({
          code: "OUT_OF_STOCK",
          message: `"${product.name}" only has ${Math.max(0, effective)} units available.`,
          productId: product.id,
        });
        continue;
      }
    }

    // Build variant label
    let variantLabel: string | null = null;
    if (variant) {
      variantLabel = Object.entries(variant.attributes)
        .map(([slug, val]) => {
          const attr = product.attributes.find((a) => a.slug === slug);
          return attr?.options.find((o) => o.value === val)?.label ?? val;
        })
        .join(" · ");
    }

    const lineTotal = unitPrice * cartItem.quantity;
    subtotal += lineTotal;

    if (compareAt && compareAt > unitPrice) {
      discountTotal += (compareAt - unitPrice) * cartItem.quantity;
    }

    orderItems.push({
      productId: product.id,
      variantId: variant?.id ?? null,
      productName: product.name,
      variantLabel,
      sku: variant?.sku ?? product.sku,
      unitPrice,
      compareAtPrice: compareAt,
      quantity: cartItem.quantity,
      lineTotal,
    });
  }

  // Shipping (server-authoritative)
  let shippingCost = 0;
  const freeThresh = storeConfig.shipping.freeShippingThreshold;
  const defShip = storeConfig.shipping.defaultShippingCost;
  if (orderItems.length > 0) {
    if (freeThresh !== null && subtotal >= freeThresh) {
      shippingCost = 0;
    } else if (defShip !== null) {
      shippingCost = defShip;
    }
  }

  let promoDiscount = 0;
  let promoApplied: string | undefined;

  if (promoCode) {
    const { validatePromoCode } = await import("@/lib/promo.server");
    const pValidation = await validatePromoCode(
      promoCode,
      userId ?? null,
      orderItems.map((i) => ({ productId: i.productId, lineTotal: i.lineTotal, quantity: i.quantity }))
    );
    if (pValidation.isValid) {
      promoDiscount = pValidation.discountAmount;
      promoApplied = pValidation.promoApplied;
    }
  }

  // Calculate final order total using promoDiscount
  // We apply promo on top of existing product discounts
  const discountedSubtotal = Math.max(0, subtotal - promoDiscount);

  // Tax (only when not included in prices)
  let taxAmount = 0;
  if (!storeConfig.tax.pricesIncludeTax && storeConfig.tax.defaultRate !== null) {
    taxAmount = Math.round(discountedSubtotal * storeConfig.tax.defaultRate);
  }

  const orderTotal = discountedSubtotal + shippingCost + taxAmount;
  // Increase total discount shown to the user by adding promo discount
  discountTotal += promoDiscount;

  return { orderItems, subtotal, discountTotal, shippingCost, taxAmount, orderTotal, promoApplied, errors };
}

// ─── Main place-order function ────────────────────────────────────────────────

export async function placeOrderService(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  if (input.cartItems.length === 0) {
    return {
      success: false,
      errors: [{ code: "EMPTY_CART", message: "Your cart is empty." }],
    };
  }

  const { orderItems, subtotal, discountTotal, shippingCost, taxAmount, orderTotal, promoApplied, errors } =
    await calculateOrderTotals(input.cartItems, input.promoCode, input.userId);

  if (errors.length > 0) {
    return { success: false, errors };
  }

  const status = input.paymentMethodId === "cash_on_delivery" ? "confirmed" : "payment_pending";

  // Persist order to database
  const { dbCreateOrder } = await import("@/lib/db/repositories/orders.repo");
  const dbOrder = await dbCreateOrder({
    userId: input.userId ?? null,
    status,
    currencyCode: storeConfig.currencyCode,
    subtotal,
    shippingCost,
    taxAmount,
    orderTotal,
    discountTotal,
    paymentMethod: input.paymentMethodId,
    shippingMethod: input.shippingMethodId,
    notes: input.notes,
    // Flatten shipping address fields
    fullName: input.shippingAddress.fullName,
    phone: input.shippingAddress.phone,
    email: input.shippingAddress.email,
    address: input.shippingAddress.address,
    apartment: input.shippingAddress.apartment,
    city: input.shippingAddress.city,
    state: input.shippingAddress.state,
    postalCode: input.shippingAddress.postalCode,
    country: input.shippingAddress.country,
    items: orderItems.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      variantLabel: item.variantLabel,
      sku: item.sku,
      unitPrice: item.unitPrice,
      compareAtPrice: item.compareAtPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
  });

  if (promoApplied) {
    const { recordPromoRedemption } = await import("@/lib/promo.server");
    await recordPromoRedemption(promoApplied, dbOrder.id, input.userId ?? null, discountTotal);
  }

  // Reconstruct the Order shape expected by the checkout route
  const order: Order = {
    id: dbOrder.id,
    status: dbOrder.status,
    items: dbOrder.items.map((i) => ({
      productId: i.productId,
      variantId: i.variantId,
      productName: i.productName,
      variantLabel: i.variantLabel,
      sku: i.sku,
      unitPrice: i.unitPrice,
      compareAtPrice: i.compareAtPrice,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
    })),
    shippingAddress: {
      fullName: dbOrder.fullName,
      phone: dbOrder.phone,
      email: dbOrder.email,
      address: dbOrder.address,
      apartment: dbOrder.apartment,
      city: dbOrder.city,
      state: dbOrder.state,
      postalCode: dbOrder.postalCode,
      country: dbOrder.country,
    },
    paymentMethodId: dbOrder.paymentMethod as PaymentMethodId,
    currencyCode: dbOrder.currencyCode,
    subtotal: dbOrder.subtotal,
    shippingCost: dbOrder.shippingCost,
    taxAmount: dbOrder.taxAmount,
    orderTotal: dbOrder.orderTotal,
    discountTotal: dbOrder.discountTotal,
    createdAt: dbOrder.createdAt,
    updatedAt: dbOrder.updatedAt,
    notes: dbOrder.notes,
  };

  return { success: true, order };
}

// ─── Legacy sync helpers (kept for compatibility) ─────────────────────────────
// These were used by the old in-memory store. They now delegate to the DB.
// Kept so that any remaining imports don't break during migration.

export async function getOrder(id: string): Promise<Order | undefined> {
  const { dbGetOrder } = await import("@/lib/db/repositories/orders.repo");
  const dbOrder = await dbGetOrder(id);
  if (!dbOrder) return undefined;

  return {
    id: dbOrder.id,
    status: dbOrder.status,
    items: dbOrder.items.map((i) => ({
      productId: i.productId,
      variantId: i.variantId,
      productName: i.productName,
      variantLabel: i.variantLabel,
      sku: i.sku,
      unitPrice: i.unitPrice,
      compareAtPrice: i.compareAtPrice,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
    })),
    shippingAddress: {
      fullName: dbOrder.fullName,
      phone: dbOrder.phone,
      email: dbOrder.email,
      address: dbOrder.address,
      apartment: dbOrder.apartment,
      city: dbOrder.city,
      state: dbOrder.state,
      postalCode: dbOrder.postalCode,
      country: dbOrder.country,
    },
    paymentMethodId: dbOrder.paymentMethod as PaymentMethodId,
    currencyCode: dbOrder.currencyCode,
    subtotal: dbOrder.subtotal,
    shippingCost: dbOrder.shippingCost,
    taxAmount: dbOrder.taxAmount,
    orderTotal: dbOrder.orderTotal,
    discountTotal: dbOrder.discountTotal,
    createdAt: dbOrder.createdAt,
    updatedAt: dbOrder.updatedAt,
    notes: dbOrder.notes,
  };
}
