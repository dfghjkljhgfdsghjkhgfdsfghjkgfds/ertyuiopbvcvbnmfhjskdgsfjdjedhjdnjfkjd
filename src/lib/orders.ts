/**
 * ORDER SERVICE — ADS Wholesaler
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

import { storeConfig, type StoreConfig } from "@/config/store";
import type { Product } from "@/lib/products";
import { getPaymentMethod, type PaymentMethodId } from "@/lib/payments";
import type { DeliveryEstimate, Destination, ProductPolicies } from "@/lib/fulfilment";
import type { ResolvedLocation } from "@/lib/db/repositories/shipping.repo";
import type { OrderWithItems } from "@/lib/db/repositories/orders.repo";

const USE_DB = process.env["USE_DB"] !== "false";

/** Store config as the server sees it — admin settings when USE_DB=true. */
export async function getServerStoreConfig(): Promise<StoreConfig> {
  if (!USE_DB) return storeConfig;
  const [{ dbGetStoreConfig }, { cached, TTL }] = await Promise.all([
    import("@/lib/db/repositories/settings.repo"),
    import("@/lib/server-cache"),
  ]);
  return cached("store-config", TTL.config, () => dbGetStoreConfig(storeConfig));
}

/** Authoritative product lookup — DB when USE_DB=true, else the static catalogue. */
async function loadProducts(ids: string[]): Promise<Map<string, Product>> {
  if (USE_DB) {
    const { dbGetProductsByIds } = await import("@/lib/db/repositories/products.repo");
    const rows = await dbGetProductsByIds(ids);
    return new Map(rows.map((p) => [p.id, p]));
  }
  const { getProduct } = await import("@/lib/products");
  const map = new Map<string, Product>();
  for (const id of ids) {
    const p = getProduct(id);
    if (p) map.set(id, p);
  }
  return map;
}

// ─── Types ────────────────────────────────────────────────────────────────────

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
  /** { "Colour": "Black", "Storage": "256GB" } at purchase time */
  variantOptions?: Record<string, string> | null;
  shippingAmount?: number;
  /** Return / warranty / guarantee / expiry terms at purchase time */
  policies?: ProductPolicies | null;
};

export type ShippingAddress = {
  fullName: string;
  phone: string;
  email: string;
  /** Full address: tole / street / house */
  address: string;
  apartment: string | null;
  /** Municipality / area */
  city: string;
  /** Province */
  state: string;
  postalCode: string;
  country: string;
  district?: string | null;
  ward?: string | null;
  landmark?: string | null;
};

/** Simple delivery address submitted at checkout. */
export type CheckoutAddressInput = {
  fullName: string;
  phone: string;
  email: string;
  city: string;
  /** Province → District → Area from the checkout dropdowns (decide the zone) */
  provinceId?: string | null | undefined;
  districtId?: string | null | undefined;
  areaId?: string | null | undefined;
  /** Legacy free-text ward; wardNumber wins when both are sent */
  ward: string | null;
  wardNumber?: number | null | undefined;
  /** Listed tole / village, or what the customer typed when it is not listed */
  localityId?: string | null | undefined;
  localityName?: string | null | undefined;
  address: string;
  /** US address extras: suite / unit, 2-letter state, ZIP code */
  apartment?: string | null | undefined;
  state?: string | null | undefined;
  postalCode?: string | null | undefined;
  landmark: string | null;
};

export type OrderDelivery = {
  zoneId: string;
  zoneName: string;
  estimate: DeliveryEstimate;
  freeByThreshold: boolean;
  freeShippingAbove: number | null;
  location: ResolvedLocation;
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
  /** Delivery promise made at purchase time */
  delivery: {
    zoneName: string | null;
    label: string | null;
    estimatedFrom: string | null;
    estimatedTo: string | null;
  };
};

// ─── Validation errors ────────────────────────────────────────────────────────

export type OrderValidationError = {
  code:
    | "EMPTY_CART"
    | "OUT_OF_STOCK"
    | "PRODUCT_UNAVAILABLE"
    | "PRICE_CHANGED"
    | "PROMO_INVALID"
    | "PAYMENT_UNAVAILABLE"
    | "ADDRESS_INVALID"
    | "NOT_DELIVERABLE";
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
  shippingAddress: CheckoutAddressInput;
  paymentMethodId: PaymentMethodId;
  shippingMethodId: string;
  /** "pickup" = customer collects from the store: no delivery charge */
  fulfilment?: "delivery" | "pickup" | undefined;
  promoCode?: string | null | undefined;
  notes: string | null;
  userId?: string | null;
};

export type PlaceOrderResult =
  { success: true; order: Order } | { success: false; errors: OrderValidationError[] };

// ─── Store pickup ─────────────────────────────────────────────────────────────

/** Delivery record for "I will pick up at the store" orders (no charge). */
function pickupDelivery(config: StoreConfig): OrderDelivery {
  let today = new Date().toISOString().slice(0, 10);
  try {
    today = new Intl.DateTimeFormat("en-CA", { timeZone: config.timezone }).format(new Date());
  } catch {
    // unknown time zone — UTC date is fine
  }
  return {
    zoneId: "pickup",
    zoneName: "Store pickup",
    estimate: {
      zoneId: "pickup",
      zoneName: "Store pickup",
      minDays: 0,
      maxDays: 1,
      estimatedFrom: today,
      estimatedTo: today,
      label: "Pick up at the store — we'll call you when it's ready",
    },
    freeByThreshold: false,
    freeShippingAbove: null,
    location: {
      provinceId: "",
      province: "",
      districtId: "",
      district: "",
      areaId: null,
      area: null,
    },
  };
}

// ─── Server-side price calculator ─────────────────────────────────────────────

/**
 * Recalculate all order totals server-side from the authoritative product
 * catalogue. Never trust client-submitted prices.
 */
export async function calculateOrderTotals(
  items: PlaceOrderInput["cartItems"],
  promoCode?: string | null,
  customer: { userId?: string | null; email?: string | null } = {},
  destination?: Destination | null,
  opts: { pickup?: boolean } = {},
): Promise<{
  orderItems: OrderItem[];
  subtotal: number;
  discountTotal: number;
  shippingCost: number;
  /** Delivery quote for the destination (null when no destination was given) */
  delivery: OrderDelivery | null;
  /** True when shipping couldn't be priced yet because no destination was given */
  shippingPending: boolean;
  taxAmount: number;
  orderTotal: number;
  /** Amount the promo code took off (merchandise + waived shipping) */
  promoDiscount: number;
  promoApplied?: string | undefined;
  promoVoucherId?: string | undefined;
  promoFreeShipping: boolean;
  /** Set when a promo code was given but cannot be used */
  promoError?: string | undefined;
  config: StoreConfig;
  errors: OrderValidationError[];
  /** Products that may be sold below zero stock */
  backorderProductIds: string[];
  /** Province / district / area the delivery was priced for */
  resolvedLocation: import("@/lib/db/repositories/shipping.repo").ResolvedLocation | null;
}> {
  const orderItems: OrderItem[] = [];
  const errors: OrderValidationError[] = [];
  let subtotal = 0;
  let discountTotal = 0;

  const productIds = [...new Set(items.map((i) => i.productId))];
  // Delivery zones only need the product IDs, so load them alongside the products.
  const pickup = !!opts.pickup;
  const deliveryCtx =
    !pickup && destination && items.length > 0
      ? import("@/lib/delivery.server").then((m) => m.loadDeliveryContext(destination, productIds))
      : null;
  deliveryCtx?.catch(() => {}); // awaited below; avoid an unhandled rejection meanwhile
  const [config, productMap] = await Promise.all([
    getServerStoreConfig(),
    loadProducts(productIds),
  ]);

  for (const cartItem of items) {
    const product = productMap.get(cartItem.productId);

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
      if (!variant || variant.isActive === false) {
        errors.push({
          code: "PRODUCT_UNAVAILABLE",
          message: `Selected variant for "${product.name}" is no longer available.`,
          productId: product.id,
        });
        continue;
      }
    } else if (product.variants.some((v) => v.isActive !== false)) {
      errors.push({
        code: "PRODUCT_UNAVAILABLE",
        message: `Please choose the options for "${product.name}" before checking out.`,
        productId: product.id,
      });
      continue;
    }

    // Server-authoritative price
    const unitPrice = variant?.price ?? product.price;
    const compareAt = variant?.compareAtPrice ?? product.compareAtPrice;

    // Stock check
    if (product.trackInventory && !product.fulfilment?.allowBackorder) {
      // Product-level 0 = admin marked the whole product out of stock
      const available =
        product.stockQty !== null && product.stockQty <= 0
          ? 0
          : variant
            ? variant.stockQty
            : product.stockQty;
      const effective = available ?? Infinity;
      if (effective < cartItem.quantity) {
        errors.push({
          code: "OUT_OF_STOCK",
          message:
            effective <= 0
              ? `"${product.name}" is out of stock.`
              : `"${product.name}" only has ${effective} units available.`,
          productId: product.id,
        });
        continue;
      }
    }

    // Build variant label + named options snapshot
    let variantLabel: string | null = null;
    let variantOptions: Record<string, string> | null = null;
    if (variant) {
      variantOptions = {};
      for (const [slug, val] of Object.entries(variant.attributes)) {
        const attr = product.attributes.find((a) => a.slug === slug);
        variantOptions[attr?.name ?? slug] =
          attr?.options.find((o) => o.value === val)?.label ?? val;
      }
      variantLabel = Object.values(variantOptions).join(" · ");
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
      variantOptions,
      shippingAmount: 0,
      policies: product.policies ?? null,
    });
  }

  // Shipping (server-authoritative): zone + product rules for the destination.
  let shippingCost = 0;
  let delivery: OrderDelivery | null = null;
  let resolvedLocation: import("@/lib/db/repositories/shipping.repo").ResolvedLocation | null =
    null;
  const shippingPending = !pickup && !destination && orderItems.length > 0;
  // Store pickup: no delivery charge, ready at the store
  if (pickup && orderItems.length > 0) {
    if (config.shipping.pickupEnabled === false) {
      errors.push({ code: "ADDRESS_INVALID", message: "Store pickup isn't available right now." });
    } else {
      delivery = pickupDelivery(config);
    }
  }
  if (deliveryCtx && orderItems.length > 0) {
    const { quoteCartShipping } = await import("@/lib/delivery.server");
    const ctx = await deliveryCtx;
    if (!ctx.resolved.ok) {
      errors.push({ code: "ADDRESS_INVALID", message: ctx.resolved.error });
    } else {
      resolvedLocation = ctx.resolved.location;
      const quote = quoteCartShipping(
        config,
        orderItems.map((i) => ({
          product: productMap.get(i.productId)!,
          quantity: i.quantity,
          lineTotal: i.lineTotal,
        })),
        ctx.resolved.location,
        ctx.zones,
        ctx.rules,
      );
      if (!quote.ok) {
        errors.push({ code: "NOT_DELIVERABLE", message: quote.error });
      } else {
        shippingCost = quote.shippingCost;
        quote.perLine.forEach((amt, i) => (orderItems[i]!.shippingAmount = amt));
        delivery = {
          zoneId: quote.zone.id,
          zoneName: quote.zone.name,
          estimate: quote.estimate,
          freeByThreshold: quote.freeByThreshold,
          freeShippingAbove: quote.freeShippingAbove,
          location: ctx.resolved.location,
        };
      }
    }
  }

  let merchandiseDiscount = 0; // promo amount taken off the goods
  let waivedShipping = 0; // shipping removed by a free-shipping promo
  let promoApplied: string | undefined;
  let promoVoucherId: string | undefined;
  let promoFreeShipping = false;
  let promoError: string | undefined;

  if (promoCode && orderItems.length > 0) {
    const { validatePromoCode } = await import("@/lib/promo.server");
    const result = await validatePromoCode(
      promoCode,
      { userId: customer.userId ?? null, email: customer.email ?? null },
      orderItems.map((i) => ({
        productId: i.productId,
        lineTotal: i.lineTotal,
        quantity: i.quantity,
      })),
    );
    if (result.isValid) {
      promoApplied = result.promoApplied;
      promoVoucherId = result.voucherId;
      merchandiseDiscount = result.discountAmount;
      if (result.freeShipping) {
        promoFreeShipping = true;
        waivedShipping = shippingCost;
        shippingCost = 0;
        orderItems.forEach((i) => (i.shippingAmount = 0));
      }
    } else {
      promoError = result.error ?? "Promo code cannot be applied.";
    }
  }

  const promoDiscount = merchandiseDiscount + waivedShipping;
  const discountedSubtotal = Math.max(0, subtotal - merchandiseDiscount);

  // Tax (only when not included in prices)
  // Tax-exempt customers (resale certificate on file in Admin → Users) pay no sales tax.
  let taxExempt = false;
  if (customer.userId) {
    try {
      const { dbGetUserById } = await import("@/lib/db/repositories/users.repo");
      const u = (await dbGetUserById(customer.userId)) as { taxExempt?: boolean } | null;
      taxExempt = !!u?.taxExempt;
    } catch {
      taxExempt = false;
    }
  }
  let taxAmount = 0;
  if (!taxExempt && !config.tax.pricesIncludeTax && config.tax.defaultRate !== null) {
    // Round to the cent (USD), not to whole units.
    taxAmount = Math.round(discountedSubtotal * config.tax.defaultRate * 100) / 100;
  }

  const orderTotal = Math.round((discountedSubtotal + shippingCost + taxAmount) * 100) / 100;
  // Shown to the customer as total savings: product markdowns + promo
  discountTotal += merchandiseDiscount;

  return {
    orderItems,
    subtotal,
    discountTotal,
    shippingCost,
    delivery,
    shippingPending,
    taxAmount,
    orderTotal,
    promoDiscount,
    promoApplied,
    promoVoucherId,
    promoFreeShipping,
    promoError,
    config,
    errors,
    backorderProductIds: [...productMap.values()]
      .filter((p) => p.fulfilment?.allowBackorder)
      .map((p) => p.id),
    resolvedLocation,
  };
}

// ─── Main place-order function ────────────────────────────────────────────────

export async function placeOrderService(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  // Use local implementation when database is disabled
  if (!USE_DB) {
    const { placeOrderLocal } = await import("@/lib/orders-local");
    return placeOrderLocal(input);
  }

  if (input.cartItems.length === 0) {
    return {
      success: false,
      errors: [{ code: "EMPTY_CART", message: "Your cart is empty." }],
    };
  }

  const addr = input.shippingAddress;
  const pickup = input.fulfilment === "pickup";
  const totals = await calculateOrderTotals(
    input.cartItems,
    input.promoCode,
    { userId: input.userId ?? null, email: addr.email },
    pickup
      ? null
      : {
          city: addr.city,
          provinceId: addr.provinceId ?? null,
          districtId: addr.districtId ?? null,
          areaId: addr.areaId ?? null,
          wardNumber: addr.wardNumber ?? legacyWard(addr.ward),
          localityId: addr.localityId ?? null,
          localityName: addr.localityName ?? null,
        },
    { pickup },
  );
  const { orderItems, subtotal, discountTotal, shippingCost, taxAmount, orderTotal, config } =
    totals;
  const errors = [...totals.errors];

  // A code the shopper applied must still be valid — never silently drop it.
  if (input.promoCode && totals.promoError) {
    errors.push({ code: "PROMO_INVALID", message: totals.promoError });
  }

  const payment = getPaymentMethod(input.paymentMethodId, config);
  if (!payment?.available) {
    errors.push({
      code: "PAYMENT_UNAVAILABLE",
      message: "The selected payment method is not available. Please choose another.",
    });
  }

  const delivery = totals.delivery;
  const resolved = totals.resolvedLocation;
  // Every official local level is listed, so a delivery needs one (checked here, not only in the browser)
  if (!pickup && resolved && !resolved.areaId) {
    const { getLocationReference } = await import("@/lib/db/repositories/locations.repo");
    const ref = await getLocationReference();
    if (ref.areas.some((a) => a.isActive && a.districtId === resolved.districtId)) {
      errors.push({
        code: "ADDRESS_INVALID",
        message: "Please choose your municipality / rural municipality.",
      });
    }
  }
  // Readable snapshot for every order view: "Maitidevi, Kathmandu Metropolitan City"
  const areaName = pickup
    ? "Store pickup"
    : resolved?.area || resolved?.locality
      ? [resolved.locality, resolved.area ?? resolved.district]
          .filter((v, i, a): v is string => !!v && a.indexOf(v) === i)
          .join(", ")
          .slice(0, 100)
      : addr.city.trim();
  if (delivery && !areaName) {
    errors.push({ code: "ADDRESS_INVALID", message: "Please enter your municipality / area." });
  }
  if (!delivery && errors.length === 0) {
    errors.push({ code: "ADDRESS_INVALID", message: "Please choose a delivery address." });
  }

  if (errors.length > 0 || !delivery) {
    return { success: false, errors };
  }
  const backorderIds = new Set(totals.backorderProductIds);

  // Claim the promo use atomically so two shoppers can't both take the last one.
  const voucherId = totals.promoVoucherId;
  if (voucherId) {
    const { claimPromoUse } = await import("@/lib/promo.server");
    if (!(await claimPromoUse(voucherId))) {
      return {
        success: false,
        errors: [
          { code: "PROMO_INVALID", message: "This promo code has reached its usage limit." },
        ],
      };
    }
  }

  // All orders start as "pending" — admin must confirm from the admin panel.
  // Previously COD orders were auto-confirmed; that bypassed admin review.
  const status: OrderStatus = "pending";

  // Persist order to database
  const { dbCreateOrder, OutOfStockError } = await import("@/lib/db/repositories/orders.repo");
  let dbOrder: Awaited<ReturnType<typeof dbCreateOrder>>;
  try {
    dbOrder = await dbCreateOrder({
      userId: input.userId ?? null,
      status,
      currencyCode: config.currencyCode,
      subtotal,
      shippingCost,
      taxAmount,
      orderTotal,
      discountTotal,
      paymentMethod: input.paymentMethodId,
      shippingMethod: pickup ? "pickup" : input.shippingMethodId,
      notes:
        [input.notes, totals.promoApplied ? `Promo: ${totals.promoApplied}` : null]
          .filter(Boolean)
          .join("\n") || null,
      // Address snapshot — names come from reference data, never the client.
      fullName: addr.fullName.trim(),
      phone: addr.phone.trim(),
      email: addr.email.trim(),
      address: pickup
        ? `Pick up at the store${config.contact.address ? ` — ${config.contact.address}` : ""}`.slice(
            0,
            250,
          )
        : addr.address.trim(),
      apartment: pickup ? null : addr.apartment?.trim() || null,
      city: areaName,
      state: pickup ? "" : (addr.state?.trim().toUpperCase() ?? totals.resolvedLocation?.province ?? ""),
      postalCode: pickup ? "" : (addr.postalCode?.trim() ?? ""),
      country: "United States",
      provinceId: totals.resolvedLocation?.provinceId || null,
      districtId: totals.resolvedLocation?.districtId || null,
      areaId: totals.resolvedLocation?.areaId ?? null,
      district: totals.resolvedLocation?.district || null,
      ward: resolved?.wardNumber ? String(resolved.wardNumber) : addr.ward?.trim() || null,
      landmark: addr.landmark?.trim() || null,
      // Delivery promise at purchase time
      deliveryZoneId: delivery.zoneId,
      deliveryZoneName: delivery.zoneName,
      deliveryMinDays: delivery.estimate.minDays,
      deliveryMaxDays: delivery.estimate.maxDays,
      deliveryEstimateFrom: delivery.estimate.estimatedFrom,
      deliveryEstimateTo: delivery.estimate.estimatedTo,
      deliveryLabel: delivery.estimate.label,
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
        variantOptions: item.variantOptions ? JSON.stringify(item.variantOptions) : null,
        shippingAmount: item.shippingAmount ?? 0,
        policySnapshot: item.policies ? JSON.stringify(item.policies) : null,
        allowBackorder: backorderIds.has(item.productId),
      })),
    });
  } catch (err) {
    if (voucherId) {
      const { releasePromoUse } = await import("@/lib/promo.server");
      await releasePromoUse(voucherId);
    }
    if (err instanceof OutOfStockError) {
      return {
        success: false,
        errors: [{ code: "OUT_OF_STOCK", message: err.message, productId: err.productId }],
      };
    }
    throw err;
  }

  if (voucherId) {
    const { recordPromoRedemption } = await import("@/lib/promo.server");
    await recordPromoRedemption(voucherId, dbOrder.id, input.userId ?? null, totals.promoDiscount);
  }

  if (!pickup && resolved?.detail) {
    await saveOrderAddressSnapshot(dbOrder.id, resolved.detail, {
      address: addr.address.trim(),
      landmark: addr.landmark?.trim() || null,
      name: addr.fullName.trim(),
      phone: addr.phone.trim(),
      userId: input.userId ?? null,
    });
  }

  return { success: true, order: mapDbOrder(dbOrder) };
}

/** "Ward 4" / "4" (old free-text ward) → 4 */
function legacyWard(ward: string | null | undefined): number | null {
  const m = ward?.match(/^\D*(\d{1,2})\D*$/);
  const n = m ? Number(m[1]) : NaN;
  return n >= 1 && n <= 99 ? n : null;
}

/** Plain-data copy of the address at purchase time (names + official codes). */
export function buildAddressSnapshot(
  a: import("@/lib/db/repositories/locations.repo").ResolvedAddress,
  extra: { address: string; landmark: string | null; name: string; phone: string },
): import("@/lib/db/schema/commerce").OrderAddressSnapshot {
  return {
    country: "Nepal",
    province: { id: a.provinceId, name: a.province, code: a.provinceCode },
    district: { id: a.districtId, name: a.district, code: a.districtCode },
    localLevel: a.areaId
      ? { id: a.areaId, name: a.area ?? "", code: a.areaCode, type: a.areaType }
      : null,
    ward: a.wardNumber,
    locality: a.locality ? { id: a.localityId, name: a.locality, custom: a.localityCustom } : null,
    address: extra.address,
    landmark: extra.landmark,
    recipient: { name: extra.name, phone: extra.phone },
  };
}

/**
 * Freeze the address as it was at purchase time (names + official codes), so
 * later edits to Admin → Address Data never change a past order. A tole the
 * customer typed is also queued for review (Admin → Address Data → Suggestions).
 * Needs migration 0013; never fails the order.
 */
async function saveOrderAddressSnapshot(
  orderId: string,
  a: import("@/lib/db/repositories/locations.repo").ResolvedAddress,
  extra: {
    address: string;
    landmark: string | null;
    name: string;
    phone: string;
    userId: string | null;
  },
): Promise<void> {
  try {
    const repo = await import("@/lib/db/repositories/locations.repo");
    if (!(await repo.addressSchemaReady())) return;
    const [{ db }, { orderAddressExt }, { eq }] = await Promise.all([
      import("@/lib/db/client"),
      import("@/lib/db/schema/index"),
      import("drizzle-orm"),
    ]);
    await db
      .update(orderAddressExt)
      .set({
        localityId: a.localityId,
        locality: a.locality,
        addressSnapshot: buildAddressSnapshot(a, extra),
      })
      .where(eq(orderAddressExt.id, orderId));
    if (a.localityCustom && a.locality) {
      await repo.recordLocalitySuggestion({
        name: a.locality,
        districtId: a.districtId,
        areaId: a.areaId,
        wardNumber: a.wardNumber,
        userId: extra.userId,
        orderId,
      });
    }
  } catch (err) {
    console.error("[placeOrder] address snapshot", err instanceof Error ? err.message : err);
  }
}

// ─── Legacy sync helpers (kept for compatibility) ─────────────────────────────
// These were used by the old in-memory store. They now delegate to the DB.
// Kept so that any remaining imports don't break during migration.

export async function getOrder(id: string): Promise<Order | undefined> {
  if (!USE_DB) {
    const { getOrderLocal } = await import("@/lib/orders-local");
    return getOrderLocal(id);
  }

  const { dbGetOrder } = await import("@/lib/db/repositories/orders.repo");
  const dbOrder = await dbGetOrder(id);
  return dbOrder ? mapDbOrder(dbOrder) : undefined;
}

/** DB row → Order (snapshots only — never re-reads today's product settings). */
export function mapDbOrder(dbOrder: OrderWithItems): Order {
  const parse = <T>(raw: string | null): T | null => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  };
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
      variantOptions: parse<Record<string, string>>(i.variantOptions),
      shippingAmount: i.shippingAmount,
      policies: parse<ProductPolicies>(i.policySnapshot),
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
      district: dbOrder.district,
      ward: dbOrder.ward,
      landmark: dbOrder.landmark,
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
    delivery: {
      zoneName: dbOrder.deliveryZoneName,
      label: dbOrder.deliveryLabel,
      estimatedFrom: dbOrder.deliveryEstimateFrom,
      estimatedTo: dbOrder.deliveryEstimateTo,
    },
  };
}
