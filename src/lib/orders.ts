/**
 * ORDER SERVICE — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Authoritative server-side order types and in-process order store.
 *
 * ARCHITECTURE NOTES
 * ─────────────────────────────────────────────────────────────────────────────
 * • This file runs exclusively on the server (imported only from server
 *   functions in checkout.ts).
 * • Prices are NEVER trusted from the client. The server re-fetches every
 *   product from the catalogue and recalculates the order total.
 * • Inventory is reduced atomically when the order is created.
 * • The in-memory store (`orderStore`) is a stand-in for a real database.
 *   Replace the store implementation with DB calls without touching any
 *   other file — the types and interface stay the same.
 *
 * UPGRADING TO A REAL DATABASE
 * ─────────────────────────────────────────────────────────────────────────────
 *   1. Remove `orderStore` and the in-memory helpers below.
 *   2. Implement `createOrder`, `getOrder`, `listOrders` against your ORM/DB.
 *   3. The checkout server function (checkout.ts) needs no changes.
 */

import { storeConfig } from "@/config/store";
import { getProduct } from "@/lib/products";
import type { PaymentMethodId } from "@/lib/payments";

// ─── Types ────────────────────────────────────────────────────────────────────

export type OrderStatus =
  | "pending"          // placed, awaiting payment or confirmation
  | "payment_pending"  // online payment initiated but not yet confirmed
  | "confirmed"        // COD or payment verified
  | "processing"       // being packed
  | "shipped"          // in transit
  | "delivered"        // completed
  | "cancelled"        // cancelled before fulfilment
  | "refunded";        // refunded after delivery

export type OrderItem = {
  productId:    string;
  variantId:    string | null;
  /** Resolved product name at time of order (snapshot) */
  productName:  string;
  /** Resolved variant label e.g. "9W · Cool White" (snapshot) */
  variantLabel: string | null;
  /** SKU at time of order (snapshot) */
  sku:          string | null;
  /** Server-authoritative unit price at time of order */
  unitPrice:    number;
  /** Server-authoritative compare-at price (for discount display) */
  compareAtPrice: number | null;
  quantity:     number;
  /** unitPrice × quantity */
  lineTotal:    number;
};

export type ShippingAddress = {
  fullName:   string;
  phone:      string;
  email:      string;
  address:    string;
  apartment:  string | null;
  city:       string;
  state:      string;
  postalCode: string;
  country:    string;
};

export type Order = {
  /** Human-readable ID: LM-YYYYMMDD-XXXXX */
  id:              string;
  status:          OrderStatus;
  items:           OrderItem[];
  shippingAddress: ShippingAddress;
  paymentMethodId: PaymentMethodId;
  /** Currency code from store config at time of order */
  currencyCode:    string;
  /** Sum of lineTotal for all items (server-calculated) */
  subtotal:        number;
  /** Shipping fee (server-calculated from store config) */
  shippingCost:    number;
  /** Tax amount (server-calculated; 0 if pricesIncludeTax) */
  taxAmount:       number;
  /** subtotal + shippingCost + taxAmount */
  orderTotal:      number;
  /** Total savings vs compare-at prices */
  discountTotal:   number;
  /** ISO 8601 */
  createdAt:       string;
  updatedAt:       string;
  /** Optional notes from the customer */
  notes:           string | null;
};

// ─── Validation errors ────────────────────────────────────────────────────────

export type OrderValidationError = {
  code:    "EMPTY_CART" | "OUT_OF_STOCK" | "PRODUCT_UNAVAILABLE" | "PRICE_CHANGED";
  message: string;
  /** productId that caused the error (when applicable) */
  productId?: string;
};

// ─── Input from checkout form ─────────────────────────────────────────────────

export type PlaceOrderInput = {
  cartItems: {
    productId:  string;
    variantId:  string | null;
    /** Client-reported qty — server will re-validate against stock */
    quantity:   number;
  }[];
  shippingAddress:  ShippingAddress;
  paymentMethodId:  PaymentMethodId;
  shippingMethodId: string;
  notes:            string | null;
};

export type PlaceOrderResult =
  | { success: true;  order: Order }
  | { success: false; errors: OrderValidationError[] };

// ─── In-memory order store ────────────────────────────────────────────────────
// Replace with DB persistence in production.

const orderStore = new Map<string, Order>();
// In-memory inventory deltas (productId → qty reduced)
const inventoryDeltas = new Map<string, number>();

// ─── Order ID generator ───────────────────────────────────────────────────────

function generateOrderId(): string {
  const date   = new Date();
  const ymd    = date.toISOString().slice(0, 10).replace(/-/g, "");
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `LM-${ymd}-${random}`;
}

// ─── Server-side price calculator ────────────────────────────────────────────

/**
 * Recalculate all order totals server-side from the authoritative product
 * catalogue. Never trust client-submitted prices.
 */
export function calculateOrderTotals(items: PlaceOrderInput["cartItems"]): {
  orderItems:    OrderItem[];
  subtotal:      number;
  discountTotal: number;
  shippingCost:  number;
  taxAmount:     number;
  orderTotal:    number;
  errors:        OrderValidationError[];
} {
  const orderItems:    OrderItem[]             = [];
  const errors:        OrderValidationError[]  = [];
  let subtotal      = 0;
  let discountTotal = 0;

  for (const cartItem of items) {
    const product = getProduct(cartItem.productId);

    if (!product || !product.isPublished) {
      errors.push({
        code:      "PRODUCT_UNAVAILABLE",
        message:   `Product "${cartItem.productId}" is no longer available.`,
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
          code:      "PRODUCT_UNAVAILABLE",
          message:   `Selected variant for "${product.name}" is no longer available.`,
          productId: product.id,
        });
        continue;
      }
    }

    // Server-authoritative price
    const unitPrice    = variant?.price       ?? product.price;
    const compareAt    = variant?.compareAtPrice ?? product.compareAtPrice;

    // Stock check (subtract any deltas from this order batch)
    if (product.trackInventory) {
      const available = variant?.stockQty ?? product.stockQty;
      const reserved  = inventoryDeltas.get(
        variant ? `${product.id}::${variant.id}` : product.id,
      ) ?? 0;
      const effective  = (available ?? Infinity) - reserved;
      if (effective < cartItem.quantity) {
        errors.push({
          code:      "OUT_OF_STOCK",
          message:   `"${product.name}" only has ${Math.max(0, effective)} units available.`,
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
    subtotal       += lineTotal;

    if (compareAt && compareAt > unitPrice) {
      discountTotal += (compareAt - unitPrice) * cartItem.quantity;
    }

    orderItems.push({
      productId:    product.id,
      variantId:    variant?.id ?? null,
      productName:  product.name,
      variantLabel,
      sku:          variant?.sku ?? product.sku,
      unitPrice,
      compareAtPrice: compareAt,
      quantity:     cartItem.quantity,
      lineTotal,
    });
  }

  // Shipping (server-authoritative)
  let shippingCost = 0;
  const freeThresh = storeConfig.shipping.freeShippingThreshold;
  const defShip    = storeConfig.shipping.defaultShippingCost;
  if (orderItems.length > 0) {
    if (freeThresh !== null && subtotal >= freeThresh) {
      shippingCost = 0;
    } else if (defShip !== null) {
      shippingCost = defShip;
    }
  }

  // Tax (only when not included in prices)
  let taxAmount = 0;
  if (!storeConfig.tax.pricesIncludeTax && storeConfig.tax.defaultRate !== null) {
    taxAmount = Math.round(subtotal * storeConfig.tax.defaultRate);
  }

  const orderTotal = subtotal + shippingCost + taxAmount;

  return { orderItems, subtotal, discountTotal, shippingCost, taxAmount, orderTotal, errors };
}

// ─── Reserve inventory (call after order is created) ─────────────────────────

export function reserveInventory(items: OrderItem[]): void {
  for (const item of items) {
    const key = item.variantId
      ? `${item.productId}::${item.variantId}`
      : item.productId;
    inventoryDeltas.set(key, (inventoryDeltas.get(key) ?? 0) + item.quantity);
  }
  // In production: run a DB UPDATE to decrement stockQty in a transaction.
}

// ─── CRUD ─────────────────────────────────────────────────────────────────────

export function createOrder(order: Order): Order {
  orderStore.set(order.id, order);
  return order;
}

export function getOrder(id: string): Order | undefined {
  return orderStore.get(id);
}

export function listOrders(): Order[] {
  return Array.from(orderStore.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

// ─── Main place-order function (called by server function) ───────────────────

export function placeOrderService(input: PlaceOrderInput): PlaceOrderResult {
  if (input.cartItems.length === 0) {
    return {
      success: false,
      errors:  [{ code: "EMPTY_CART", message: "Your cart is empty." }],
    };
  }

  const {
    orderItems,
    subtotal,
    discountTotal,
    shippingCost,
    taxAmount,
    orderTotal,
    errors,
  } = calculateOrderTotals(input.cartItems);

  if (errors.length > 0) {
    return { success: false, errors };
  }

  const now   = new Date().toISOString();
  const order: Order = {
    id:              generateOrderId(),
    status:          input.paymentMethodId === "cash_on_delivery" ? "confirmed" : "payment_pending",
    items:           orderItems,
    shippingAddress: input.shippingAddress,
    paymentMethodId: input.paymentMethodId,
    currencyCode:    storeConfig.currencyCode,
    subtotal,
    shippingCost,
    taxAmount,
    orderTotal,
    discountTotal,
    createdAt:       now,
    updatedAt:       now,
    notes:           input.notes,
  };

  // Reserve inventory before persisting the order
  reserveInventory(orderItems);
  createOrder(order);

  return { success: true, order };
}
