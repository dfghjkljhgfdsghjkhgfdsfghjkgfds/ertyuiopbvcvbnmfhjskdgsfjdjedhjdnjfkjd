/**
 * LOCAL ORDERS — ADS Wholesaler (Development Mode)
 * ─────────────────────────────────────────────────────────────────────────────
 * In-memory order storage for development when USE_DB=false
 * This provides a fallback so checkout works without database setup
 */

import type { Order, PlaceOrderInput, PlaceOrderResult } from "@/lib/orders";

// In-memory store for development
const localOrders = new Map<string, Order>();

// Generate order ID
function generateOrderId(): string {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
  const randomStr = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `FC-${dateStr}-${randomStr}`;
}

export async function placeOrderLocal(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const { calculateOrderTotals } = await import("@/lib/orders");
  
  if (input.cartItems.length === 0) {
    return {
      success: false,
      errors: [{ code: "EMPTY_CART", message: "Your cart is empty." }],
    };
  }

  // Calculate totals using existing logic
  const addr = input.shippingAddress;
  const totals = await calculateOrderTotals(
    input.cartItems,
    input.promoCode,
    { userId: input.userId ?? null, email: addr.email },
    { city: addr.city },
  );

  const { orderItems, subtotal, discountTotal, shippingCost, taxAmount, orderTotal } = totals;
  const errors = [...totals.errors];

  // Check for validation errors
  if (input.promoCode && totals.promoError) {
    errors.push({ code: "PROMO_INVALID", message: totals.promoError });
  }

  const delivery = totals.delivery;
  if (!delivery && errors.length === 0) {
    errors.push({ code: "ADDRESS_INVALID", message: "Please choose a delivery address." });
  }

  if (errors.length > 0) {
    return { success: false, errors };
  }

  // Create order
  const orderId = generateOrderId();
  const now = new Date().toISOString();
  
  const order: Order = {
    id: orderId,
    status: "pending", // Orders start as pending; admin must confirm
    items: orderItems,
    shippingAddress: {
      fullName: addr.fullName.trim(),
      phone: addr.phone.trim(),
      email: addr.email.trim(),
      address: addr.address.trim(),
      apartment: null,
      city: addr.city.trim(),
      state: "",
      postalCode: "",
      country: "Nepal",
      district: null,
      ward: addr.ward?.trim() || null,
      landmark: addr.landmark?.trim() || null,
    },
    paymentMethodId: input.paymentMethodId,
    currencyCode: "NPR",
    subtotal,
    shippingCost,
    taxAmount,
    orderTotal,
    discountTotal,
    createdAt: now,
    updatedAt: now,
    notes: input.notes,
    delivery: delivery ? {
      zoneName: delivery.zoneName,
      label: delivery.estimate.label,
      estimatedFrom: delivery.estimate.estimatedFrom,
      estimatedTo: delivery.estimate.estimatedTo,
    } : {
      zoneName: null,
      label: null,
      estimatedFrom: null,
      estimatedTo: null,
    },
  };

  // Store order in memory
  localOrders.set(orderId, order);

  console.log(`[Development] Order created: ${orderId}`);
  
  return { success: true, order };
}

export async function getOrderLocal(id: string): Promise<Order | undefined> {
  return localOrders.get(id);
}

export async function listOrdersLocal(userId?: string): Promise<Order[]> {
  const orders = Array.from(localOrders.values());
  if (userId) {
    // In development, we don't have proper user tracking, so return all orders
    return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}