import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import {
  CheckCircle,
  Package,
  Truck,
  MapPin,
  CreditCard,
  Copy,
  Home,
  ShoppingBag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { createServerFn } from "@tanstack/react-start";
import type { Order } from "@/lib/orders";

import { getPaymentMethod } from "@/lib/payments";
import { useStoreConfig } from "@/providers/StoreProvider";
import { storeConfig, formatPrice } from "@/config/store";


/**
 * Loads the order on the server (the loader also runs in the browser after
 * client-side navigation from checkout). Only the customer who placed the
 * order can see it.
 */
const getConfirmationOrder = createServerFn({ method: "GET" })
  .validator((orderId: string) => orderId)
  .handler(async ({ data: orderId }): Promise<Order | null> => {
    const { getOrder } = await import("@/lib/orders");
    const { getCookie } = await import("@tanstack/react-start/server");
    const { verifyAccessToken } = await import("@/lib/auth");
    const order = await getOrder(orderId);
    if (!order) return null;
    const { dbGetOrder } = await import("@/lib/db/repositories/orders.repo");
    const owner = (await dbGetOrder(orderId))?.userId ?? null;
    if (owner) {
      const { readSession } = await import("@/lib/session.server");
      const payload = await readSession("customer");
      if (payload?.sub !== owner) return null;
    }
    return order;
  });

/**
 * Loads the order on the server (the loader also runs in the browser after
 * client-side navigation from checkout). Only the customer who placed the
 * order can see it.
 */
const getConfirmationOrder = createServerFn({ method: "GET" })
  .validator((orderId: string) => orderId)
  .handler(async ({ data: orderId }): Promise<Order | null> => {
    const { getOrder } = await import("@/lib/orders");
    const { getCookie } = await import("@tanstack/react-start/server");
    const { verifyAccessToken } = await import("@/lib/auth");
    const order = await getOrder(orderId);
    if (!order) return null;
    const { dbGetOrder } = await import("@/lib/db/repositories/orders.repo");
    const owner = (await dbGetOrder(orderId))?.userId ?? null;
    if (owner) {
      const { readSession } = await import("@/lib/session.server");
      const payload = await readSession("customer");
      if (payload?.sub !== owner) return null;
    }
    return order;
  });

/**
 * ORDER CONFIRMATION PAGE — LightMart (/order-confirmation/:orderId)
 * ─────────────────────────────────────────────────────────────────────────────
 * Shows after a successful order placement.
 * All data comes from the server-side order store — nothing from the cart.
 *
 * Sections:
 *   1. Success header (order ID + status)
 *   2. What happens next (COD vs payment pending)
 *   3. Order items
 *   4. Shipping address
 *   5. Payment method
 *   6. Order totals
 *   7. CTA: Continue shopping / Track order
 */

export const Route = createFileRoute("/order-confirmation/$orderId")({
  loader: async ({ params }) => {
    const order = await getConfirmationOrder({ data: params.orderId });
    if (!order) throw notFound();
    return { order };
  },
  head: ({ loaderData }) => {
    const id = loaderData?.order?.id ?? "Order";
    return {
      meta: [
        { title: `Order Confirmed: ${id} — ${storeConfig.name}` },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: OrderConfirmationPage,
});

function OrderConfirmationPage() {
  const { order } = Route.useLoaderData();
  const config = useStoreConfig();
  const paymentMethod = getPaymentMethod(order.paymentMethodId, config);

  const isCOD = order.paymentMethodId === "cash_on_delivery";
  const isConfirmed = order.status === "confirmed";

  async function copyOrderId() {
    try {
      await navigator.clipboard.writeText(order.id);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 md:px-6">
      {/* ── Success banner ───────────────────────────────────────────── */}
      <div className="mb-8 rounded-2xl bg-success/8 border border-success/20 px-6 py-8 text-center">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-success/15 text-success">
          <CheckCircle className="size-8" strokeWidth={1.75} />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground md:text-3xl">
          Order Placed Successfully!
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Thank you for shopping with {storeConfig.name}.
        </p>

        {/* Order ID */}
        <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-card border border-border px-4 py-2.5">
          <span className="text-xs text-muted-foreground">Order ID:</span>
          <span className="font-mono text-sm font-bold text-foreground">{order.id}</span>
          <button
            type="button"
            onClick={copyOrderId}
            aria-label="Copy order ID"
            className="grid size-5 place-items-center rounded text-muted-foreground hover:text-foreground transition-colors"
          >
            <Copy className="size-3.5" />
          </button>
        </div>

        {/* Status badge */}
        <div className="mt-3 flex justify-center">
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide",
              isConfirmed ? "bg-success/15 text-success" : "bg-warning/15 text-warning",
            )}
          >
            {isConfirmed ? "Confirmed" : "Payment Pending"}
          </span>
        </div>
      </div>

      {/* ── What happens next ────────────────────────────────────────── */}
      <Section title="What Happens Next" icon={<Package className="size-4 text-primary" />}>
        <ol className="flex flex-col gap-3">
          {isCOD ? (
            <>
              <NextStep
                num={1}
                text="We've received your order and are preparing it for dispatch."
              />
              <NextStep
                num={2}
                text="Our team will pack and ship your order within 1–3 business days."
              />
              <NextStep
                num={3}
                text="You'll receive an SMS/call when the delivery is on its way."
              />
              <NextStep num={4} text="Pay in cash when the order arrives at your door." />
            </>
          ) : (
            <>
              <NextStep num={1} text="Your order is placed and awaiting payment confirmation." />
              <NextStep num={2} text="Complete payment using your selected method." />
              {order.paymentMethodId === "bank_transfer" &&
                config.payments.bankTransfer.instructions.trim() && (
                  <li className="whitespace-pre-line rounded-lg bg-muted/60 p-3 text-xs text-foreground">
                    {config.payments.bankTransfer.instructions}
                    {"\n"}Use your order ID <strong>{order.id}</strong> as the payment reference.
                  </li>
                )}
              <NextStep
                num={3}
                text="Once payment is confirmed, we'll begin processing your order."
              />
              <NextStep num={4} text="You'll be notified when your order is dispatched." />
            </>
          )}
        </ol>
      </Section>

      {/* ── Order items ──────────────────────────────────────────────── */}
      <Section
        title={`Order Items (${order.items.length})`}
        icon={<ShoppingBag className="size-4 text-primary" />}
        className="mt-6"
      >
        <div className="flex flex-col divide-y divide-border">
          {order.items.map((item, idx) => (
            <div key={idx} className="flex items-start gap-4 py-3 first:pt-0 last:pb-0">
              {/* Item info */}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground leading-snug">
                  {item.productName}
                </p>
                {item.variantLabel && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.variantLabel}</p>
                )}
                {item.policies && (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {[
                      item.policies.returns.returnable ? item.policies.returns.short : "No returns",
                      item.policies.warranty.label,
                      item.policies.guarantee.label,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {item.sku && (
                  <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    SKU: {item.sku}
                  </p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  Qty: {item.quantity} × {formatPrice(item.unitPrice, storeConfig)}
                </p>
              </div>

              {/* Line total */}
              <div className="shrink-0 text-right">
                <p className="text-sm font-bold text-foreground tabular-nums">
                  {formatPrice(item.lineTotal, storeConfig)}
                </p>
                {item.compareAtPrice && item.compareAtPrice > item.unitPrice && (
                  <p className="text-xs text-compare line-through tabular-nums">
                    {formatPrice(item.compareAtPrice * item.quantity, storeConfig)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* ── Two-column: address + payment ────────────────────────────── */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Shipping address */}
        <Section title="Delivery Address" icon={<MapPin className="size-4 text-primary" />}>
          <address className="not-italic text-sm text-foreground leading-relaxed">
            <p className="font-semibold">{order.shippingAddress.fullName}</p>
            <p>
              {order.shippingAddress.address}
              {order.shippingAddress.ward && `, Ward ${order.shippingAddress.ward}`}
            </p>
            {order.shippingAddress.landmark && <p>Near {order.shippingAddress.landmark}</p>}
            <p>
              {[
                order.shippingAddress.city,
                order.shippingAddress.district,
                order.shippingAddress.state,
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
            <p>{order.shippingAddress.country}</p>
            {order.delivery.label && (
              <p className="mt-2 font-semibold text-success">{order.delivery.label}</p>
            )}
            <p className="mt-2 text-muted-foreground">{order.shippingAddress.phone}</p>
            <p className="text-muted-foreground">{order.shippingAddress.email}</p>
          </address>
        </Section>

        {/* Payment */}
        <Section title="Payment" icon={<CreditCard className="size-4 text-primary" />}>
          <p className="text-sm font-semibold text-foreground">
            {paymentMethod?.label ?? order.paymentMethodId}
          </p>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
            {paymentMethod?.description}
          </p>
          <div className="mt-3">
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-bold",
                isConfirmed ? "bg-success/15 text-success" : "bg-warning/15 text-warning",
              )}
            >
              {isConfirmed ? "✓ Confirmed" : "⏳ Pending"}
            </span>
          </div>
        </Section>
      </div>

      {/* ── Order totals ─────────────────────────────────────────────── */}
      <Section
        title="Order Totals"
        icon={<Truck className="size-4 text-primary" />}
        className="mt-6"
      >
        <div className="flex flex-col divide-y divide-border">
          <TotalRow label="Subtotal" value={formatPrice(order.subtotal, storeConfig)} />
          {order.discountTotal > 0 && (
            <TotalRow
              label="Discount savings"
              value={`-${formatPrice(order.discountTotal, storeConfig)}`}
              valueClass="text-success font-semibold"
            />
          )}
          <TotalRow
            label="Delivery"
            value={order.shippingCost === 0 ? "FREE" : formatPrice(order.shippingCost, storeConfig)}
            valueClass={order.shippingCost === 0 ? "text-success font-semibold" : undefined}
          />
          {order.taxAmount > 0 && (
            <TotalRow label="Tax" value={formatPrice(order.taxAmount, storeConfig)} />
          )}
          <div className="flex items-center justify-between py-3">
            <span className="text-sm font-extrabold text-foreground">Total Paid</span>
            <span className="text-base font-extrabold text-price tabular-nums">
              {formatPrice(order.orderTotal, storeConfig)}
            </span>
          </div>
        </div>

        {order.discountTotal > 0 && (
          <p className="mt-2 text-xs font-semibold text-success">
            🎉 You saved {formatPrice(order.discountTotal, storeConfig)} on this order!
          </p>
        )}
      </Section>

      {/* ── CTAs ─────────────────────────────────────────────────────── */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          to="/"
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl border border-border bg-card",
            "px-8 py-3 text-sm font-bold text-foreground",
            "hover:bg-accent transition-colors",
          )}
        >
          <Home className="size-4" />
          Back to Home
        </Link>
        <Link
          to="/shop"
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl bg-primary px-8 py-3",
            "text-sm font-bold text-primary-foreground",
            "hover:bg-primary-hover active:scale-[0.98] transition-all shadow-[var(--shadow-sm)]",
          )}
        >
          <ShoppingBag className="size-4" />
          Continue Shopping
        </Link>
      </div>

      {/* Order placed timestamp */}
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Order placed on{" "}
        {new Intl.DateTimeFormat(storeConfig.locale, {
          dateStyle: "long",
          timeStyle: "short",
        }).format(new Date(order.createdAt))}
      </p>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Section({
  title,
  icon,
  className,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border border-border bg-card p-5", className)}>
      <div className="mb-4 flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-bold text-foreground">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function NextStep({ num, text }: { num: number; text: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
        {num}
      </span>
      <span className="text-sm text-foreground leading-relaxed">{text}</span>
    </li>
  );
}

function TotalRow({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string | undefined;
}) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("text-sm font-medium text-foreground tabular-nums", valueClass)}>
        {value}
      </span>
    </div>
  );
}
