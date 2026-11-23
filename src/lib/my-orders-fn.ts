/**
 * MY ORDERS SERVER FUNCTIONS — LightMart
 * Client-safe wrappers: order list / details / tracking, cancellations, returns
 * and seller chat for the signed-in customer. Logic lives in aftersales.server.ts.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  ChatMessageView,
  ChatThreadView,
  MyOrder,
  MyOrderSummary,
  MyRequest,
  OrderTab,
} from "@/lib/aftersales.server";

export type { ChatMessageView, ChatThreadView, MyOrder, MyOrderSummary, MyRequest, OrderTab };

async function customerId(): Promise<string> {
  const { readSession } = await import("@/lib/session.server");
  const session = await readSession("customer");
  if (!session) throw new Error("Please sign in again.");
  return session.sub;
}

async function optionalCustomerId(): Promise<string | null> {
  const { readSession } = await import("@/lib/session.server");
  return (await readSession("customer"))?.sub ?? null;
}

const lib = () => import("@/lib/aftersales.server");

// ─── Orders ───────────────────────────────────────────────────────────────────

export const listMyOrders = createServerFn({ method: "GET" }).handler(
  async (): Promise<MyOrderSummary[]> => {
    const userId = await optionalCustomerId();
    if (!userId) return [];
    
    const USE_DB = process.env["USE_DB"] !== "false";
    if (!USE_DB) {
      // Use local order storage for development
      const { listOrdersLocal } = await import("@/lib/orders-local");
      const orders = await listOrdersLocal(userId);
      
      return orders.map(order => ({
        id: order.id,
        status: order.status as any,
        tab: "closed" as OrderTab,
        createdAt: order.createdAt,
        itemCount: order.items.length,
        productNames: order.items.map(item => item.productName),
        firstImageUrl: null, // No images in development mode
        orderTotal: order.orderTotal,
        cancelable: false,
        reviewable: false,
      }));
    }
    
    return (await lib()).listMyOrderSummaries(userId);
  },
);

export const getMyOrder = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }): Promise<MyOrder | null> => {
    const userId = await optionalCustomerId();
    if (!userId) return null;
    
    // Check if we should use database or local implementation
    const USE_DB = process.env["USE_DB"] !== "false";
    if (!USE_DB) {
      // Use local order storage for development
      const { getOrderLocal } = await import("@/lib/orders-local");
      const order = await getOrderLocal(data.id);
      if (!order) return null;
      
      // Convert to MyOrder format
      return {
        id: order.id,
        status: order.status as any,
        tab: "closed" as OrderTab,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        paymentMethod: order.paymentMethodId,
        subtotal: order.subtotal,
        shippingCost: order.shippingCost,
        discountTotal: order.discountTotal,
        taxAmount: order.taxAmount,
        orderTotal: order.orderTotal,
        items: order.items.map(item => ({
          id: `item_${Math.random().toString(36).substring(7)}`,
          productId: item.productId,
          productName: item.productName,
          variantLabel: item.variantLabel,
          imageUrl: null, // No image in development mode
          unitPrice: item.unitPrice,
          compareAtPrice: item.compareAtPrice,
          quantity: item.quantity,
          lineTotal: item.lineTotal,
          warranty: null,
          returnedQty: 0,
          returnableQty: 0,
          returnLabel: "No returns in dev mode",
          returnResolution: "both" as const,
          reviewed: false,
        })),
        shippingAddress: order.shippingAddress,
        delivery: {
          zoneName: order.delivery.zoneName || "Standard",
          label: order.delivery.label || "Standard delivery",
          estimatedFrom: order.delivery.estimatedFrom,
          estimatedTo: order.delivery.estimatedTo,
        },
        notes: order.notes,
        cancelable: false,
        refundableAmount: 0,
        tracking: [{
          status: order.status,
          label: "Order confirmed",
          note: "Development mode - order auto-confirmed",
          at: order.createdAt,
        }],
        requests: [],
      };
    }
    
    return (await lib()).getMyOrderDetail(userId, data.id);
  });

// ─── Cancellations & returns ──────────────────────────────────────────────────

export const CANCEL_REASONS = [
  "Change of mind",
  "Duplicated order",
  "Change payment method",
  "Change delivery address",
  "Found a cheaper price elsewhere",
  "Delivery time is too long",
  "Ordered the wrong item",
  "Other",
] as const;

export const RETURN_REASONS = [
  "Damaged / broken item",
  "Item not working / defective",
  "Wrong item delivered",
  "Missing parts or accessories",
  "Item different from description",
  "Size / fit issue",
  "Fake / counterfeit item",
  "Other",
] as const;

export const REFUND_METHODS = [
  { value: "esewa", label: "eSewa wallet" },
  { value: "khalti", label: "Khalti wallet" },
  { value: "bank", label: "Bank transfer" },
  { value: "store_credit", label: "Store credit (fastest)" },
] as const;

export const cancelOrder = createServerFn({ method: "POST" })
  .validator(
    z.object({
      orderId: z.string().min(1).max(80),
      itemIds: z.array(z.string().min(1).max(80)).min(1).max(50),
      reason: z.enum(CANCEL_REASONS),
      details: z.string().trim().min(5, "Please add a few words").max(256),
    }),
  )
  .handler(async ({ data }) => (await lib()).cancelMyOrder(await customerId(), data));

export const requestReturn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      orderId: z.string().min(1).max(80),
      items: z
        .array(z.object({ orderItemId: z.string().min(1).max(80), quantity: z.number().int().min(1) }))
        .min(1)
        .max(50),
      reason: z.enum(RETURN_REASONS),
      details: z.string().trim().min(10, "Describe the problem (10+ characters)").max(500),
      resolution: z.enum(["refund", "exchange"]).default("refund"),
      refundMethod: z.enum(["esewa", "khalti", "bank", "store_credit"]).nullable().optional(),
      photos: z.array(z.string().max(8_000_000)).max(3).default([]),
    }),
  )
  .handler(async ({ data }) => (await lib()).requestMyReturn(await customerId(), data));

export const withdrawReturn = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => ({
    success: await (await lib()).withdrawMyRequest(await customerId(), data.id),
  }));

export const listMyRequests = createServerFn({ method: "GET" })
  .validator(z.object({ type: z.enum(["cancel", "return"]) }))
  .handler(async ({ data }): Promise<MyRequest[]> => {
    const userId = await optionalCustomerId();
    if (!userId) return [];
    return (await lib()).listMyRequests(userId, data.type);
  });

// ─── Chat with seller ─────────────────────────────────────────────────────────

export const listMyChats = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ threads: ChatThreadView[]; unread: number }> => {
    const userId = await optionalCustomerId();
    if (!userId) return { threads: [], unread: 0 };
    const l = await lib();
    const threads = await l.listCustomerThreads(userId);
    return { threads, unread: threads.reduce((s, t) => s + t.unread, 0) };
  },
);

export const getMyChat = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => (await lib()).getCustomerThread(await customerId(), data.id));

export const sendMyChatMessage = createServerFn({ method: "POST" })
  .validator(
    z.object({
      threadId: z.string().max(80).nullable(),
      orderId: z.string().max(80).nullable(),
      productId: z.string().max(200).nullable(),
      body: z.string().trim().min(1).max(2000),
    }),
  )
  .handler(async ({ data }) => (await lib()).sendCustomerMessage(await customerId(), data));
