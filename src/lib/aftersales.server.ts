/**
 * AFTER-SALES — ADS Wholesaler (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 * Customer order history, tracking, cancellations, returns and seller chat.
 * Every customer function takes the user id from the verified session (never
 * from the client) and checks the order belongs to that user.
 *
 * Workflow (Daraz-style):
 *   Cancel  — allowed until the order is shipped. Unpaid / COD orders are
 *             cancelled immediately (stock is put back). Paid orders are
 *             cancelled and the refund waits for the store ("approved" → "refunded").
 *   Return  — allowed for delivered items inside their return window.
 *             requested → approved (pickup) → received → refunded, or rejected.
 *             Refunding puts the returned units back in stock.
 */

import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  orders,
  orderItems,
  orderStatusHistory,
  orderRequests,
  chatThreads,
  chatMessages,
  productImages,
  products,
  productVariants,
  inventoryLogs,
  reviews,
  users,
} from "@/lib/db/schema/index";
import type { Order as DbOrder, OrderRequest } from "@/lib/db/schema/index";

// ─── Types ────────────────────────────────────────────────────────────────────

export type OrderTab = "to_pay" | "to_ship" | "to_receive" | "to_review" | "closed";

export type RequestItem = {
  orderItemId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
};

export type MyRequest = {
  id: string;
  orderId: string;
  type: "cancel" | "return";
  status: OrderRequest["status"];
  reason: string;
  details: string | null;
  /** Returns: what the customer asked for */
  resolution: "refund" | "exchange" | null;
  items: (RequestItem & { imageUrl: string | null })[];
  photos: string[];
  refundAmount: number;
  refundMethod: string | null;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
};

export type MyOrderItem = {
  id: string;
  productId: string;
  productName: string;
  variantLabel: string | null;
  imageUrl: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  lineTotal: number;
  warranty: string | null;
  /** Units already in an active / completed return */
  returnedQty: number;
  /** Units that can still be returned right now */
  returnableQty: number;
  returnLabel: string;
  /** What the customer may ask for on a return */
  returnResolution: "refund" | "exchange" | "both";
  reviewed: boolean;
};

export type TrackingStep = {
  status: string;
  label: string;
  note: string | null;
  at: string;
};

export type MyOrder = {
  id: string;
  status: DbOrder["status"];
  tab: OrderTab;
  createdAt: string;
  updatedAt: string;
  paymentMethod: string;
  subtotal: number;
  shippingCost: number;
  discountTotal: number;
  taxAmount: number;
  orderTotal: number;
  notes: string | null;
  address: {
    fullName: string;
    phone: string;
    email: string;
    address: string;
    apartment: string | null;
    city: string;
    state: string;
    postalCode: string;
    district: string | null;
    ward: string | null;
    landmark: string | null;
  };
  delivery: { label: string | null; from: string | null; to: string | null };
  items: MyOrderItem[];
  history: TrackingStep[];
  requests: MyRequest[];
  deliveredAt: string | null;
  canCancel: boolean;
  canReturn: boolean;
  needsReview: boolean;
};

export type MyOrderSummary = Pick<
  MyOrder,
  "id" | "status" | "tab" | "createdAt" | "orderTotal" | "paymentMethod" | "needsReview"
> & {
  items: Pick<
    MyOrderItem,
    "id" | "productId" | "productName" | "variantLabel" | "imageUrl" | "unitPrice" | "quantity"
  >[];
  openRequest: { type: "cancel" | "return"; status: OrderRequest["status"] } | null;
};

// ─── Constants ────────────────────────────────────────────────────────────────

export const STATUS_LABELS: Record<string, string> = {
  pending: "Order placed",
  payment_pending: "Awaiting payment",
  confirmed: "Confirmed by seller",
  processing: "Packed & ready to ship",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const CANCELLABLE = new Set<DbOrder["status"]>([
  "pending",
  "payment_pending",
  "confirmed",
  "processing",
]);
const ACTIVE_REQUEST = new Set<OrderRequest["status"]>([
  "requested",
  "approved",
  "received",
  "refunded",
  "completed",
]);
const DEFAULT_RETURN_DAYS = 7;
const DAY = 86_400_000;

function genId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** "timestamp without time zone" values are UTC — parse them as such. */
function dbTime(value: string): number {
  const naive = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value);
  return new Date(naive ? `${value.replace(" ", "T")}Z` : value).getTime();
}

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function tabFor(status: DbOrder["status"], needsReview: boolean): OrderTab {
  if (status === "payment_pending") return "to_pay";
  if (status === "pending" || status === "confirmed" || status === "processing") return "to_ship";
  if (status === "shipped" || status === "out_for_delivery") return "to_receive";
  if (status === "delivered" && needsReview) return "to_review";
  return "closed";
}

async function primaryImages(productIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (productIds.length === 0) return out;
  const rows = await db
    .select({ productId: productImages.productId, url: productImages.url })
    .from(productImages)
    .where(inArray(productImages.productId, [...new Set(productIds)]))
    .orderBy(desc(productImages.isPrimary), productImages.sortOrder);
  for (const r of rows) if (!out.has(r.productId)) out.set(r.productId, r.url);
  return out;
}

async function reviewedProducts(userId: string, productIds: string[]): Promise<Set<string>> {
  if (productIds.length === 0) return new Set();
  const rows = await db
    .select({ productId: reviews.productId })
    .from(reviews)
    .where(
      and(
        eq(reviews.userId, userId),
        inArray(reviews.productId, [...new Set(productIds)]),
        isNull(reviews.deletedAt),
      ),
    );
  return new Set(rows.map((r) => r.productId));
}

function toMyRequest(r: OrderRequest, images: Map<string, string>, productOf: Map<string, string>): MyRequest {
  return {
    id: r.id,
    orderId: r.orderId,
    type: r.type,
    status: r.status,
    reason: r.reason,
    details: r.details,
    resolution: r.resolution ?? null,
    items: parseJson<RequestItem[]>(r.items, []).map((i) => ({
      ...i,
      imageUrl: images.get(productOf.get(i.orderItemId) ?? "") ?? null,
    })),
    photos: parseJson<string[]>(r.photos, []),
    refundAmount: r.refundAmount,
    refundMethod: r.refundMethod,
    adminNote: r.adminNote,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    resolvedAt: r.resolvedAt,
  };
}

// ─── Building the customer view of an order ──────────────────────────────────

async function buildOrder(order: DbOrder, userId: string): Promise<MyOrder> {
  const [items, history, requests] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    db
      .select()
      .from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, order.id))
      .orderBy(orderStatusHistory.createdAt),
    db
      .select()
      .from(orderRequests)
      .where(eq(orderRequests.orderId, order.id))
      .orderBy(desc(orderRequests.createdAt)),
  ]);
  const productIds = items.map((i) => i.productId);
  const [images, reviewed] = await Promise.all([
    primaryImages(productIds),
    reviewedProducts(userId, productIds),
  ]);
  const productOf = new Map(items.map((i) => [i.id, i.productId]));

  const deliveredAt =
    [...history].reverse().find((h) => h.newStatus === "delivered")?.createdAt ??
    (order.status === "delivered" ? order.updatedAt : null);

  // Units already claimed by active returns
  const returned = new Map<string, number>();
  for (const r of requests) {
    if (r.type !== "return" || !ACTIVE_REQUEST.has(r.status)) continue;
    for (const i of parseJson<RequestItem[]>(r.items, [])) {
      returned.set(i.orderItemId, (returned.get(i.orderItemId) ?? 0) + i.quantity);
    }
  }

  const now = Date.now();
  const myItems: MyOrderItem[] = items.map((i) => {
    const policies = parseJson<{
      returns?: {
        returnable?: boolean;
        days?: number;
        short?: string;
        resolution?: "refund" | "exchange" | "both";
      };
      warranty?: { label?: string | null };
    } | null>(i.policySnapshot, null);
    const returnable = policies?.returns?.returnable ?? true;
    const days = policies?.returns?.days ?? DEFAULT_RETURN_DAYS;
    const withinWindow =
      order.status === "delivered" &&
      deliveredAt !== null &&
      now <= dbTime(deliveredAt) + days * DAY;
    const returnedQty = returned.get(i.id) ?? 0;
    return {
      id: i.id,
      productId: i.productId,
      productName: i.productName,
      variantLabel: i.variantLabel,
      imageUrl: images.get(i.productId) ?? null,
      unitPrice: i.unitPrice,
      compareAtPrice: i.compareAtPrice,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
      warranty: policies?.warranty?.label ?? null,
      returnedQty,
      returnableQty: returnable && withinWindow ? Math.max(0, i.quantity - returnedQty) : 0,
      returnLabel: returnable
        ? (policies?.returns?.short ?? `${days} Days Return`)
        : "No Returns",
      returnResolution: policies?.returns?.resolution ?? "both",
      reviewed: reviewed.has(i.productId),
    };
  });

  const needsReview = order.status === "delivered" && myItems.some((i) => !i.reviewed);
  const openCancel = requests.some((r) => r.type === "cancel" && r.status === "requested");

  const steps: TrackingStep[] = [
    { status: "pending", label: STATUS_LABELS["pending"]!, note: null, at: order.createdAt },
    ...history
      .filter((h) => h.newStatus !== "pending")
      .map((h) => ({
        status: h.newStatus,
        label: STATUS_LABELS[h.newStatus] ?? h.newStatus,
        note: h.note,
        at: h.createdAt,
      })),
  ];

  return {
    id: order.id,
    status: order.status,
    tab: tabFor(order.status, needsReview),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    paymentMethod: order.paymentMethod,
    subtotal: order.subtotal,
    shippingCost: order.shippingCost,
    discountTotal: order.discountTotal,
    taxAmount: order.taxAmount,
    orderTotal: order.orderTotal,
    notes: order.notes,
    address: {
      fullName: order.fullName,
      phone: order.phone,
      email: order.email,
      address: order.address,
      apartment: order.apartment ?? null,
      city: order.city,
      state: order.state ?? "",
      postalCode: order.postalCode ?? "",
      district: order.district,
      ward: order.ward,
      landmark: order.landmark,
    },
    delivery: {
      label: order.deliveryLabel,
      from: order.deliveryEstimateFrom,
      to: order.deliveryEstimateTo,
    },
    items: myItems,
    history: steps,
    requests: requests.map((r) => toMyRequest(r, images, productOf)),
    deliveredAt,
    canCancel: CANCELLABLE.has(order.status) && !openCancel,
    canReturn: myItems.some((i) => i.returnableQty > 0),
    needsReview,
  };
}

async function ownedOrder(userId: string, orderId: string): Promise<DbOrder | null> {
  const [row] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId), isNull(orders.deletedAt)));
  return row ?? null;
}

// ─── Customer: orders ─────────────────────────────────────────────────────────

export async function listMyOrderSummaries(userId: string): Promise<MyOrderSummary[]> {
  const rows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.userId, userId), isNull(orders.deletedAt)))
    .orderBy(desc(orders.createdAt))
    .limit(100);
  if (rows.length === 0) return [];
  const ids = rows.map((o) => o.id);
  const [items, requests] = await Promise.all([
    db.select().from(orderItems).where(inArray(orderItems.orderId, ids)),
    db
      .select()
      .from(orderRequests)
      .where(inArray(orderRequests.orderId, ids))
      .orderBy(desc(orderRequests.createdAt)),
  ]);
  const productIds = items.map((i) => i.productId);
  const [images, reviewed] = await Promise.all([
    primaryImages(productIds),
    reviewedProducts(userId, productIds),
  ]);

  return rows.map((o) => {
    const own = items.filter((i) => i.orderId === o.id);
    const needsReview = o.status === "delivered" && own.some((i) => !reviewed.has(i.productId));
    const open = requests.find(
      (r) =>
        r.orderId === o.id && ["requested", "approved", "received"].includes(r.status),
    );
    return {
      id: o.id,
      status: o.status,
      tab: tabFor(o.status, needsReview),
      createdAt: o.createdAt,
      orderTotal: o.orderTotal,
      paymentMethod: o.paymentMethod,
      needsReview,
      items: own.map((i) => ({
        id: i.id,
        productId: i.productId,
        productName: i.productName,
        variantLabel: i.variantLabel,
        imageUrl: images.get(i.productId) ?? null,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
      })),
      openRequest: open ? { type: open.type, status: open.status } : null,
    };
  });
}

export async function getMyOrderDetail(userId: string, orderId: string): Promise<MyOrder | null> {
  const order = await ownedOrder(userId, orderId);
  return order ? buildOrder(order, userId) : null;
}

// ─── Customer: cancellation ───────────────────────────────────────────────────

export async function cancelMyOrder(
  userId: string,
  input: { orderId: string; itemIds: string[]; reason: string; details: string },
): Promise<{ ok: true; request: MyRequest } | { ok: false; error: string }> {
  const order = await ownedOrder(userId, input.orderId);
  if (!order) return { ok: false, error: "Order not found." };
  if (!CANCELLABLE.has(order.status)) {
    return { ok: false, error: order.status === "cancelled" ? "This order is already cancelled." : "This order has already been handed to the courier and can no longer be cancelled. You can request a return after delivery." };
  }
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  const selectedIds = new Set(input.itemIds);
  const selected = items.filter((item) => selectedIds.has(item.id));
  if (selected.length !== selectedIds.size) return { ok: false, error: "One or more selected items do not belong to this order." };
  if (selected.length === 0) return { ok: false, error: "Choose at least one item to cancel." };

  const wholeOrder = selected.length === items.length;
  const paid = order.paymentMethod !== "cash_on_delivery" && order.status !== "payment_pending";
  const now = new Date().toISOString();
  const id = genId("req");
  const selectedSubtotal = selected.reduce((sum, item) => sum + item.lineTotal, 0);
  const selectedShipping = selected.reduce((sum, item) => sum + item.shippingAmount, 0);
  const share = order.subtotal > 0 ? selectedSubtotal / order.subtotal : 0;
  const refundAmount = wholeOrder ? order.orderTotal : Math.max(0, selectedSubtotal + selectedShipping - order.discountTotal * share + order.taxAmount * share);

  if (wholeOrder) {
    const { dbUpdateOrderStatus } = await import("@/lib/db/repositories/orders.repo");
    await dbUpdateOrderStatus(order.id, "cancelled", userId, `Cancelled by customer — ${input.reason}`);
  } else {
    await db.transaction(async (tx) => {
      for (const item of selected) {
        let before: number | null = null;
        if (item.variantId) {
          const rows = await tx.update(productVariants).set({ stockQty: sql`CASE WHEN ${productVariants.stockQty} IS NOT NULL THEN ${productVariants.stockQty} + ${item.quantity} ELSE NULL END`, updatedAt: now }).where(eq(productVariants.id, item.variantId)).returning({ stockQty: productVariants.stockQty });
          before = rows[0]?.stockQty == null ? null : rows[0].stockQty - item.quantity;
        } else {
          const rows = await tx.update(products).set({ stockQty: sql`CASE WHEN ${products.stockQty} IS NOT NULL AND ${products.trackInventory} THEN ${products.stockQty} + ${item.quantity} ELSE ${products.stockQty} END`, updatedAt: now }).where(eq(products.id, item.productId)).returning({ stockQty: products.stockQty, track: products.trackInventory });
          const row = rows[0];
          before = !row || row.stockQty == null || !row.track ? null : row.stockQty - item.quantity;
        }
        await tx.update(products).set({ soldCount: sql`GREATEST(${products.soldCount} - ${item.quantity}, 0)` }).where(eq(products.id, item.productId));
        const productExists = await tx.select({ id: products.id }).from(products).where(eq(products.id, item.productId));
        if (productExists.length > 0) await tx.insert(inventoryLogs).values({ id: genId("inv"), productId: item.productId, variantId: item.variantId ?? null, changeQty: item.quantity, reason: "cancelled", reference: order.id, beforeQty: before, afterQty: before === null ? null : before + item.quantity, changedBy: userId, createdAt: now });
      }
      await tx.delete(orderItems).where(inArray(orderItems.id, selected.map((item) => item.id)));
      await tx.update(orders).set({ subtotal: Math.max(0, order.subtotal - selectedSubtotal), shippingCost: Math.max(0, order.shippingCost - selectedShipping), discountTotal: Math.max(0, order.discountTotal * (1 - share)), taxAmount: Math.max(0, order.taxAmount * (1 - share)), orderTotal: Math.max(0, order.orderTotal - refundAmount), updatedAt: now }).where(eq(orders.id, order.id));
    });
  }
  (await import("@/lib/server-cache")).invalidateCache("sf:");
  await db.insert(orderRequests).values({ id, orderId: order.id, userId, type: "cancel", status: paid ? "approved" : "completed", reason: input.reason, details: input.details || null, items: JSON.stringify(selected.map((i) => ({ orderItemId: i.id, productName: i.productName, quantity: i.quantity, unitPrice: i.unitPrice }))), refundAmount: paid ? refundAmount : 0, refundMethod: paid ? order.paymentMethod : null, adminNote: paid ? "Refund will be processed to your original payment method." : null, createdAt: now, updatedAt: now, resolvedAt: paid ? null : now });
  const [row] = await db.select().from(orderRequests).where(eq(orderRequests.id, id));
  const images = await primaryImages(selected.map((i) => i.productId));
  return { ok: true, request: toMyRequest(row!, images, new Map(selected.map((i) => [i.id, i.productId]))) };
}
// ─── Customer: returns ────────────────────────────────────────────────────────

export async function requestMyReturn(
  userId: string,
  input: {
    orderId: string;
    items: { orderItemId: string; quantity: number }[];
    reason: string;
    details: string;
    resolution: "refund" | "exchange";
    refundMethod?: string | null | undefined;
    photos: string[];
  },
): Promise<{ ok: true; requestId: string } | { ok: false; error: string }> {
  const order = await ownedOrder(userId, input.orderId);
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status !== "delivered") {
    return { ok: false, error: "Returns can be requested only after the order is delivered." };
  }
  const view = await buildOrder(order, userId);

  const picked: RequestItem[] = [];
  for (const sel of input.items) {
    const item = view.items.find((i) => i.id === sel.orderItemId);
    if (!item) return { ok: false, error: "Item not found in this order." };
    if (sel.quantity < 1 || sel.quantity > item.returnableQty) {
      return {
        ok: false,
        error:
          item.returnableQty === 0
            ? `"${item.productName}" can't be returned (return window closed or already returned).`
            : `You can return at most ${item.returnableQty} × "${item.productName}".`,
      };
    }
    if (item.returnResolution !== "both" && item.returnResolution !== input.resolution) {
      return {
        ok: false,
        error: `"${item.productName}" can only be returned for ${item.returnResolution === "refund" ? "a refund" : "an exchange"}.`,
      };
    }
    picked.push({
      orderItemId: item.id,
      productName: item.productName,
      quantity: sel.quantity,
      unitPrice: item.unitPrice,
    });
  }
  if (picked.length === 0) return { ok: false, error: "Choose at least one item to return." };
  if (input.resolution === "refund" && !input.refundMethod) {
    return { ok: false, error: "Choose where we should send your refund." };
  }

  // Upload photos (validated by magic bytes) to Cloudinary
  const photoUrls: string[] = [];
  if (input.photos.length > 0) {
    const { validatePhotos } = await import("@/lib/review-photos.server");
    const checked = validatePhotos(input.photos.map((base64) => ({ base64 })));
    if (!checked.ok) return { ok: false, error: checked.error };
    const { uploadImageToCloudinary } = await import("@/lib/cloudinary");
    const folder = `${process.env["CLOUDINARY_UPLOAD_FOLDER"] || "lightmart"}/returns`;
    for (const [i, p] of checked.photos.entries()) {
      const res = await uploadImageToCloudinary(p.buffer, `${order.id}-${i}.${p.ext}`, folder);
      if (!res.success || !res.url) {
        return { ok: false, error: "Could not upload the photos. Please try again." };
      }
      photoUrls.push(res.url);
    }
  }

  const now = new Date().toISOString();
  const id = genId("req");
  await db.insert(orderRequests).values({
    id,
    orderId: order.id,
    userId,
    type: "return",
    status: "requested",
    reason: input.reason,
    details: input.details || null,
    resolution: input.resolution,
    items: JSON.stringify(picked),
    photos: photoUrls.length > 0 ? JSON.stringify(photoUrls) : null,
    // An exchange sends a replacement instead of money
    refundAmount:
      input.resolution === "exchange" ? 0 : picked.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
    refundMethod: input.resolution === "exchange" ? null : (input.refundMethod ?? null),
    createdAt: now,
    updatedAt: now,
  });
  return { ok: true, requestId: id };
}

export async function withdrawMyRequest(userId: string, requestId: string): Promise<boolean> {
  const now = new Date().toISOString();
  const rows = await db
    .update(orderRequests)
    .set({ status: "withdrawn", updatedAt: now, resolvedAt: now })
    .where(
      and(
        eq(orderRequests.id, requestId),
        eq(orderRequests.userId, userId),
        eq(orderRequests.type, "return"),
        eq(orderRequests.status, "requested"),
      ),
    )
    .returning({ id: orderRequests.id });
  return rows.length > 0;
}

export async function listMyRequests(
  userId: string,
  type: "cancel" | "return",
): Promise<MyRequest[]> {
  const rows = await db
    .select()
    .from(orderRequests)
    .where(and(eq(orderRequests.userId, userId), eq(orderRequests.type, type)))
    .orderBy(desc(orderRequests.createdAt))
    .limit(100);
  if (rows.length === 0) return [];
  const itemIds = rows.flatMap((r) => parseJson<RequestItem[]>(r.items, []).map((i) => i.orderItemId));
  const items =
    itemIds.length > 0
      ? await db
          .select({ id: orderItems.id, productId: orderItems.productId })
          .from(orderItems)
          .where(inArray(orderItems.id, itemIds))
      : [];
  const images = await primaryImages(items.map((i) => i.productId));
  const productOf = new Map(items.map((i) => [i.id, i.productId]));
  return rows.map((r) => toMyRequest(r, images, productOf));
}

// ─── Admin: requests ──────────────────────────────────────────────────────────

export type AdminRequest = MyRequest & {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderStatus: DbOrder["status"];
  paymentMethod: string;
};

export async function adminListRequests(filter: {
  type?: "cancel" | "return" | undefined;
  status?: string | undefined;
}): Promise<AdminRequest[]> {
  const conditions = [];
  if (filter.type) conditions.push(eq(orderRequests.type, filter.type));
  if (filter.status && filter.status !== "all") {
    conditions.push(eq(orderRequests.status, filter.status as OrderRequest["status"]));
  }
  const rows = await db
    .select({ r: orderRequests, o: orders })
    .from(orderRequests)
    .innerJoin(orders, eq(orders.id, orderRequests.orderId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(orderRequests.createdAt))
    .limit(200);
  const itemIds = rows.flatMap((x) =>
    parseJson<RequestItem[]>(x.r.items, []).map((i) => i.orderItemId),
  );
  const items =
    itemIds.length > 0
      ? await db
          .select({ id: orderItems.id, productId: orderItems.productId })
          .from(orderItems)
          .where(inArray(orderItems.id, itemIds))
      : [];
  const images = await primaryImages(items.map((i) => i.productId));
  const productOf = new Map(items.map((i) => [i.id, i.productId]));
  return rows.map(({ r, o }) => ({
    ...toMyRequest(r, images, productOf),
    customerName: o.fullName,
    customerEmail: o.email,
    customerPhone: o.phone,
    orderStatus: o.status,
    paymentMethod: o.paymentMethod,
  }));
}

const NEXT_STATUS: Record<string, OrderRequest["status"][]> = {
  // return flow
  "return:requested": ["approved", "rejected"],
  "return:approved": ["received", "rejected"],
  "return:received": ["refunded", "rejected"],
  // paid cancellation waiting for refund
  "cancel:approved": ["refunded"],
};

export function allowedRequestTransitions(type: string, status: string): OrderRequest["status"][] {
  return NEXT_STATUS[`${type}:${status}`] ?? [];
}

export async function adminUpdateRequest(
  adminId: string,
  input: { id: string; status: OrderRequest["status"]; note: string | null },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const [req] = await db.select().from(orderRequests).where(eq(orderRequests.id, input.id));
  if (!req) return { ok: false, error: "Request not found." };
  if (!allowedRequestTransitions(req.type, req.status).includes(input.status)) {
    return { ok: false, error: `Can't move a ${req.status} ${req.type} to ${input.status}.` };
  }
  const now = new Date().toISOString();
  const final = input.status === "refunded" || input.status === "rejected";

  await db.transaction(async (tx) => {
    await tx
      .update(orderRequests)
      .set({
        status: input.status,
        adminNote: input.note ?? req.adminNote,
        handledBy: adminId,
        updatedAt: now,
        ...(final ? { resolvedAt: now } : {}),
      })
      .where(eq(orderRequests.id, req.id));

    // A refunded return puts the units back on the shelf. An exchange doesn't:
    // the returned unit replaces the one sent out to the customer.
    if (req.type === "return" && input.status === "refunded" && req.resolution !== "exchange") {
      const picked = parseJson<RequestItem[]>(req.items, []);
      const rows = await tx
        .select()
        .from(orderItems)
        .where(inArray(orderItems.id, picked.map((p) => p.orderItemId)));
      for (const p of picked) {
        const item = rows.find((r) => r.id === p.orderItemId);
        if (!item) continue;
        if (item.variantId) {
          await tx
            .update(productVariants)
            .set({
              stockQty: sql`CASE WHEN ${productVariants.stockQty} IS NOT NULL THEN ${productVariants.stockQty} + ${p.quantity} ELSE NULL END`,
              updatedAt: now,
            })
            .where(eq(productVariants.id, item.variantId));
        } else {
          await tx
            .update(products)
            .set({
              stockQty: sql`CASE WHEN ${products.stockQty} IS NOT NULL AND ${products.trackInventory} THEN ${products.stockQty} + ${p.quantity} ELSE ${products.stockQty} END`,
              updatedAt: now,
            })
            .where(eq(products.id, item.productId));
        }
        await tx
          .update(products)
          .set({ soldCount: sql`GREATEST(${products.soldCount} - ${p.quantity}, 0)` })
          .where(eq(products.id, item.productId));
        const exists = await tx
          .select({ id: products.id })
          .from(products)
          .where(eq(products.id, item.productId));
        if (exists.length > 0) {
          await tx.insert(inventoryLogs).values({
            id: genId("inv"),
            productId: item.productId,
            variantId: item.variantId,
            changeQty: p.quantity,
            reason: "return",
            reference: req.orderId,
            changedBy: adminId,
            createdAt: now,
          });
        }
      }
    }
  });
  return { ok: true };
}

// ─── Chat ─────────────────────────────────────────────────────────────────────

export type ChatThreadView = {
  id: string;
  orderId: string | null;
  productId: string | null;
  subject: string | null;
  status: "open" | "closed";
  lastMessage: string | null;
  lastMessageAt: string;
  unread: number;
  customerName?: string;
  customerEmail?: string;
};

export type ChatMessageView = {
  id: string;
  sender: "customer" | "seller";
  body: string;
  createdAt: string;
};

const MAX_MESSAGE = 2000;

function threadView(
  t: typeof chatThreads.$inferSelect,
  side: "customer" | "seller",
): ChatThreadView {
  return {
    id: t.id,
    orderId: t.orderId,
    productId: t.productId,
    subject: t.subject,
    status: t.status,
    lastMessage: t.lastMessage,
    lastMessageAt: t.lastMessageAt,
    unread: side === "customer" ? t.customerUnread : t.adminUnread,
  };
}

async function threadMessages(threadId: string): Promise<ChatMessageView[]> {
  const rows = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.threadId, threadId))
    .orderBy(chatMessages.createdAt)
    .limit(500);
  return rows.map((m) => ({ id: m.id, sender: m.sender, body: m.body, createdAt: m.createdAt }));
}

export async function listCustomerThreads(userId: string): Promise<ChatThreadView[]> {
  const rows = await db
    .select()
    .from(chatThreads)
    .where(eq(chatThreads.userId, userId))
    .orderBy(desc(chatThreads.lastMessageAt))
    .limit(50);
  return rows.map((t) => threadView(t, "customer"));
}

export async function getCustomerThread(
  userId: string,
  threadId: string,
): Promise<{ thread: ChatThreadView; messages: ChatMessageView[] } | null> {
  const [t] = await db
    .select()
    .from(chatThreads)
    .where(and(eq(chatThreads.id, threadId), eq(chatThreads.userId, userId)));
  if (!t) return null;
  if (t.customerUnread > 0) {
    await db.update(chatThreads).set({ customerUnread: 0 }).where(eq(chatThreads.id, t.id));
  }
  return { thread: threadView({ ...t, customerUnread: 0 }, "customer"), messages: await threadMessages(t.id) };
}

export async function sendCustomerMessage(
  userId: string,
  input: { threadId: string | null; orderId: string | null; productId: string | null; body: string },
): Promise<{ ok: true; threadId: string } | { ok: false; error: string }> {
  const body = input.body.trim().slice(0, MAX_MESSAGE);
  if (!body) return { ok: false, error: "Type a message." };
  const now = new Date().toISOString();

  let threadId = input.threadId;
  if (threadId) {
    const [t] = await db
      .select({ id: chatThreads.id })
      .from(chatThreads)
      .where(and(eq(chatThreads.id, threadId), eq(chatThreads.userId, userId)));
    if (!t) return { ok: false, error: "Conversation not found." };
  } else {
    // Reuse the open conversation about the same order / product.
    if (input.orderId && !(await ownedOrder(userId, input.orderId))) {
      return { ok: false, error: "Order not found." };
    }
    const [existing] = await db
      .select({ id: chatThreads.id })
      .from(chatThreads)
      .where(
        and(
          eq(chatThreads.userId, userId),
          eq(chatThreads.status, "open"),
          input.orderId ? eq(chatThreads.orderId, input.orderId) : isNull(chatThreads.orderId),
          input.productId
            ? eq(chatThreads.productId, input.productId)
            : isNull(chatThreads.productId),
        ),
      )
      .limit(1);
    if (existing) threadId = existing.id;
    else {
      let subject = "General enquiry";
      if (input.orderId) subject = `Order ${input.orderId}`;
      else if (input.productId) {
        const [p] = await db
          .select({ name: products.name })
          .from(products)
          .where(eq(products.id, input.productId));
        subject = p?.name ?? "Product enquiry";
      }
      threadId = genId("chat");
      await db.insert(chatThreads).values({
        id: threadId,
        userId,
        orderId: input.orderId,
        productId: input.productId,
        subject,
        status: "open",
        lastMessageAt: now,
        createdAt: now,
      });
    }
  }

  await db.insert(chatMessages).values({
    id: genId("msg"),
    threadId,
    sender: "customer",
    senderId: userId,
    body,
    createdAt: now,
  });
  await db
    .update(chatThreads)
    .set({
      lastMessage: body.slice(0, 200),
      lastMessageAt: now,
      status: "open",
      adminUnread: sql`${chatThreads.adminUnread} + 1`,
    })
    .where(eq(chatThreads.id, threadId));
  return { ok: true, threadId };
}

export async function customerUnreadCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`coalesce(sum(${chatThreads.customerUnread}), 0)::int` })
    .from(chatThreads)
    .where(eq(chatThreads.userId, userId));
  return row?.n ?? 0;
}

export async function adminListThreads(search?: string): Promise<ChatThreadView[]> {
  const rows = await db
    .select({ t: chatThreads, name: users.name, email: users.email })
    .from(chatThreads)
    .innerJoin(users, eq(users.id, chatThreads.userId))
    .where(
      search
        ? sql`(${users.name} ilike ${"%" + search + "%"} or ${users.email} ilike ${"%" + search + "%"} or ${chatThreads.subject} ilike ${"%" + search + "%"})`
        : undefined,
    )
    .orderBy(desc(chatThreads.lastMessageAt))
    .limit(200);
  return rows.map(({ t, name, email }) => ({
    ...threadView(t, "seller"),
    customerName: name,
    customerEmail: email,
  }));
}

export async function adminGetThread(
  threadId: string,
): Promise<{ thread: ChatThreadView; messages: ChatMessageView[] } | null> {
  const [row] = await db
    .select({ t: chatThreads, name: users.name, email: users.email })
    .from(chatThreads)
    .innerJoin(users, eq(users.id, chatThreads.userId))
    .where(eq(chatThreads.id, threadId));
  if (!row) return null;
  if (row.t.adminUnread > 0) {
    await db.update(chatThreads).set({ adminUnread: 0 }).where(eq(chatThreads.id, threadId));
  }
  return {
    thread: {
      ...threadView({ ...row.t, adminUnread: 0 }, "seller"),
      customerName: row.name,
      customerEmail: row.email,
    },
    messages: await threadMessages(threadId),
  };
}

export async function adminSendMessage(
  adminId: string,
  threadId: string,
  text: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const body = text.trim().slice(0, MAX_MESSAGE);
  if (!body) return { ok: false, error: "Type a message." };
  const now = new Date().toISOString();
  const rows = await db
    .update(chatThreads)
    .set({
      lastMessage: body.slice(0, 200),
      lastMessageAt: now,
      status: "open",
      customerUnread: sql`${chatThreads.customerUnread} + 1`,
    })
    .where(eq(chatThreads.id, threadId))
    .returning({ id: chatThreads.id });
  if (rows.length === 0) return { ok: false, error: "Conversation not found." };
  await db.insert(chatMessages).values({
    id: genId("msg"),
    threadId,
    sender: "seller",
    senderId: adminId,
    body,
    createdAt: now,
  });
  return { ok: true };
}

export async function adminSetThreadStatus(threadId: string, status: "open" | "closed") {
  await db.update(chatThreads).set({ status }).where(eq(chatThreads.id, threadId));
}

export async function adminUnreadCount(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`coalesce(sum(${chatThreads.adminUnread}), 0)::int` })
    .from(chatThreads);
  return row?.n ?? 0;
}

/**
 * Store → customer message that is not a reply (e.g. "Thanks for subscribing").
 * Goes into the customer's open general conversation, or starts one, and shows
 * as unread in their "Chat with us" box. Does not count as unread for admins.
 */
export async function sendStoreMessageToCustomer(
  userId: string,
  body: string,
  subject = "Welcome",
): Promise<void> {
  const text = body.trim().slice(0, MAX_MESSAGE);
  if (!text) return;
  const now = new Date().toISOString();
  const [existing] = await db
    .select({ id: chatThreads.id })
    .from(chatThreads)
    .where(
      and(
        eq(chatThreads.userId, userId),
        eq(chatThreads.status, "open"),
        isNull(chatThreads.orderId),
        isNull(chatThreads.productId),
      ),
    )
    .limit(1);
  let threadId = existing?.id;
  if (!threadId) {
    threadId = genId("chat");
    await db.insert(chatThreads).values({
      id: threadId,
      userId,
      orderId: null,
      productId: null,
      subject,
      status: "open",
      lastMessageAt: now,
      createdAt: now,
    });
  }
  await db.insert(chatMessages).values({
    id: genId("msg"),
    threadId,
    sender: "seller",
    senderId: null,
    body: text,
    createdAt: now,
  });
  await db
    .update(chatThreads)
    .set({
      lastMessage: text.slice(0, 200),
      lastMessageAt: now,
      customerUnread: sql`${chatThreads.customerUnread} + 1`,
    })
    .where(eq(chatThreads.id, threadId));
}
