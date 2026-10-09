import * as React from "react";
import { createFileRoute, notFound, Link, isNotFound } from "@tanstack/react-router";
import {
  CheckCircle2,
  Package,
  Truck,
  MapPin,
  CreditCard,
  Copy,
  ShoppingBag,
  PartyPopper,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { createServerFn } from "@tanstack/react-start";
import type { Order } from "@/lib/orders";
import { getPaymentMethod } from "@/lib/payments";
import { useStoreConfig } from "@/providers/StoreProvider";
import { storeConfig, formatPrice } from "@/config/store";
import confetti from "canvas-confetti";

/**
 * Loads the order on the server (the loader also runs in the browser after
 * client-side navigation from checkout). Only the customer who placed the
 * order can see it.
 *
 * Single DB read — no redundant second dbGetOrder call.
 */
const getConfirmationOrder = createServerFn({ method: "GET" })
  .validator((orderId: string) => orderId)
  .handler(async ({ data: orderId }): Promise<Order | null> => {
    const { dbGetOrder } = await import("@/lib/db/repositories/orders.repo");
    const { mapDbOrder } = await import("@/lib/orders");
    const dbOrder = await dbGetOrder(orderId);
    if (!dbOrder) return null;
    // Auth check: only the order owner can view their confirmation
    const owner = dbOrder.userId ?? null;
    if (owner) {
      const { readSession } = await import("@/lib/session.server");
      const payload = await readSession("customer");
      if (payload?.sub !== owner) return null;
    }
    return mapDbOrder(dbOrder);
  });

/**
 * ORDER CONFIRMATION PAGE — LightMart (/order-confirmation/:orderId)
 * ─────────────────────────────────────────────────────────────────────────────
 * Shows after a successful order placement.
 * All data comes from the DB order record — nothing from the cart.
 *
 * States handled:
 *   1. Loading   → OrderConfirmationSkeleton (pendingComponent)
 *   2. Not found → OrderConfirmationError (errorComponent via notFound())
 *   3. Network   → OrderConfirmationError (errorComponent via thrown error)
 *   4. Success   → OrderConfirmationPage with confetti celebration
 */

export const Route = createFileRoute("/order-confirmation/$orderId")({
  loader: async ({ params }) => {
    const order = await getConfirmationOrder({ data: params.orderId });
    if (!order) throw notFound();
    return { order };
  },
  pendingComponent: OrderConfirmationSkeleton,
  pendingMs: 200,
  errorComponent: OrderConfirmationError,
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

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function OrderConfirmationSkeleton(): React.ReactElement {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 md:px-6 animate-pulse">
      {/* Success banner skeleton */}
      <div className="mb-8 h-56 rounded-2xl bg-muted" />
      {/* What happens next */}
      <div className="h-40 rounded-xl bg-muted mt-6" />
      {/* Order items */}
      <div className="h-32 rounded-xl bg-muted mt-6" />
      {/* Address + payment columns */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="h-36 rounded-xl bg-muted" />
        <div className="h-36 rounded-xl bg-muted" />
      </div>
      {/* Order totals */}
      <div className="h-40 rounded-xl bg-muted mt-6" />
      {/* CTA buttons */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <div className="h-12 w-44 rounded-xl bg-muted" />
        <div className="h-12 w-44 rounded-xl bg-muted" />
      </div>
    </div>
  );
}

// ─── Error state ──────────────────────────────────────────────────────────────

function OrderConfirmationError({ error }: { error: unknown }): React.ReactElement {
  const isNotFoundError = isNotFound(error);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <div className="grid size-16 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <Package className="size-7" strokeWidth={1.5} />
      </div>
      <p className="text-lg font-bold text-foreground">
        {isNotFoundError ? "Order not found" : "Could not load order"}
      </p>
      <p className="text-sm text-muted-foreground">
        {isNotFoundError
          ? "This order does not exist or you don't have permission to view it."
          : "There was a problem loading your order details. Please try again."}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link
          to="/orders"
          className="rounded-xl border border-border bg-card px-6 py-2.5 text-sm font-bold text-foreground hover:bg-accent transition-colors"
        >
          My Orders
        </Link>
        <Link
          to="/shop"
          className="rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary-hover transition-colors"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

// ─── Success page ─────────────────────────────────────────────────────────────

function OrderConfirmationPage(): React.ReactElement {
  const { order } = Route.useLoaderData();
  const config = useStoreConfig();
  const paymentMethod = getPaymentMethod(order.paymentMethodId, config);
  const isCOD = order.paymentMethodId === "cash_on_delivery";
  const isConfirmed = order.status === "confirmed";
  const hasEstimate = Boolean(order.delivery.estimatedFrom || order.delivery.estimatedTo);

  const fmtDate = (iso: string | null): string | null =>
    iso
      ? new Intl.DateTimeFormat(storeConfig.locale, { dateStyle: "medium" }).format(new Date(iso))
      : null;

  // ── Confetti — fires exactly once when the confirmation page mounts ──────
  React.useEffect(() => {
    // Respect the OS prefers-reduced-motion setting
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const colors = ["#3b82f6", "#60a5fa", "#fbbf24", "#34d399", "#f472b6"];

    // Big initial burst from centre
    void confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.5 },
      colors,
      zIndex: 9999,
    });

    // Continuous side cannons for 2.5 seconds
    const end = Date.now() + 2500;
    const frame = (): void => {
      if (Date.now() > end) return;
      void confetti({
        particleCount: 4,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.6 },
        colors,
        zIndex: 9999,
      });
      void confetti({
        particleCount: 4,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.6 },
        colors,
        zIndex: 9999,
      });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    // canvas-confetti manages its own canvas — no cleanup required
  }, []); // empty deps: fires once on mount, never on refetch

  async function copyOrderId(): Promise<void> {
    try {
      await navigator.clipboard.writeText(order.id);
    } catch {
      /* ignore — browser may deny clipboard access */
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 md:px-6">
      {/* ── Celebration banner ────────────────────────────────────────── */}
      <div className="mb-8 rounded-2xl bg-gradient-to-b from-success/10 to-primary/5 border border-success/20 px-6 py-10 text-center">
        {/* Animated success checkmark */}
        <div className="mx-auto mb-5 grid size-20 place-items-center rounded-full bg-success/15 text-success animate-in zoom-in-50 duration-500">
          <CheckCircle2 className="size-10" strokeWidth={1.75} />
        </div>

        {/* Headline + subheading */}
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-500 [animation-delay:150ms] [animation-fill-mode:both]">
          <div className="flex items-center justify-center gap-2 mb-2">
            <PartyPopper className="size-5 text-warning" />
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground md:text-3xl">
              Congratulations!
            </h1>
            <PartyPopper className="size-5 text-warning" />
          </div>
          <p className="text-base text-muted-foreground font-medium">
            Your Order Has Been Placed Successfully!
          </p>
        </div>

        {/* Order ID pill with copy button */}
        <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-card border border-border px-4 py-2.5 animate-in fade-in duration-500 [animation-delay:300ms] [animation-fill-mode:both]">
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

        {/* Status + date + total */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 animate-in fade-in duration-500 [animation-delay:400ms] [animation-fill-mode:both]">
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide",
              isConfirmed ? "bg-success/15 text-success" : "bg-warning/15 text-warning",
            )}
          >
            {isConfirmed ? "✓ Confirmed" : "⏳ Payment Pending"}
          </span>
          <span className="text-xs text-muted-foreground">
            {new Intl.DateTimeFormat(storeConfig.locale, {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(order.createdAt))}
          </span>
          <span className="text-sm font-bold text-price tabular-nums">
            {formatPrice(order.orderTotal, storeConfig)}
          </span>
        </div>

        {/* Delivery estimate */}
        {hasEstimate && (
          <p className="mt-3 text-sm text-muted-foreground animate-in fade-in duration-500 [animation-delay:500ms] [animation-fill-mode:both]">
            <Truck className="inline size-3.5 mr-1 align-middle" />
            Estimated delivery:{" "}
            {order.delivery.label ??
              [fmtDate(order.delivery.estimatedFrom), fmtDate(order.delivery.estimatedTo)]
                .filter(Boolean)
                .join(" – ")}
          </p>
        )}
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
          to="/orders"
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl border border-border bg-card",
            "px-8 py-3 text-sm font-bold text-foreground",
            "hover:bg-accent transition-colors",
          )}
        >
          <ExternalLink className="size-4" />
          View My Orders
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
}): React.ReactElement {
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

function NextStep({ num, text }: { num: number; text: string }): React.ReactElement {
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
}): React.ReactElement {
  return (
    <div className="flex items-center justify-between py-2.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("text-sm font-medium text-foreground tabular-nums", valueClass)}>
        {value}
      </span>
    </div>
  );
}
