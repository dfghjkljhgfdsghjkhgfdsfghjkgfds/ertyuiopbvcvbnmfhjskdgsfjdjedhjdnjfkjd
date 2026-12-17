import { termLines } from "@/lib/fulfilment";
import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createPortal } from "react-dom";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  ImagePlus,
  Loader2,
  MessageSquareText,
  Package,
  Store,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { useStoreConfig } from "@/providers/StoreProvider";
import { getSession } from "@/lib/auth-server";
import {
  CANCEL_REASONS,
  REFUND_METHODS,
  RETURN_REASONS,
  cancelOrder,
  getMyOrder,
  requestReturn,
  withdrawReturn,
  type MyOrder,
} from "@/lib/my-orders-fn";
import { AccountLayout } from "@/components/account/AccountLayout";
import {
  PAYMENT_LABEL,
  StatusPill,
  TRACK_STEPS,
  formatDate,
  formatDateTime,
  stepIndex,
} from "@/components/account/order-status";
import { openSellerChat } from "@/components/chat/chat-events";

/**
 * ORDER DETAILS & TRACKING — ADS Wholesaler (/orders/:orderId)
 * ─────────────────────────────────────────────────────────────────────────────
 *   ?placed=1     → celebration right after checkout (shown once, then removed)
 *   ?view=cancel  → Request Cancellation form
 *   ?view=return  → Request Return form
 * Tracking refreshes every 20s, so status changes made in Admin → Orders show
 * up without a reload.
 */

type View = "cancel" | "return";

export const Route = createFileRoute("/orders_/$orderId")({
  validateSearch: (s: Record<string, unknown>): { placed?: 1; view?: View } => ({
    ...(s["placed"] === 1 || s["placed"] === "1" ? { placed: 1 as const } : {}),
    ...(s["view"] === "cancel" || s["view"] === "return" ? { view: s["view"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: `Order Details — ${storeConfig.name}` },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: ({ location }) => requireCustomer(location.href),
  component: OrderDetailsPage,
});

async function requireCustomer(href: string): Promise<void> {
  const session = await getSession();
  if (!session.user) {
    throw redirect({ to: "/auth", search: { redirect: href, tab: "login" } });
  }
}

function OrderDetailsPage() {
  const { orderId } = Route.useParams();
  const { placed, view } = Route.useSearch();
  const { data: order, isLoading } = useQuery({
    queryKey: ["my-order", orderId],
    queryFn: () => getMyOrder({ data: { id: orderId } }),
    refetchInterval: view ? false : 20_000,
  });

  // Coming from checkout / switching to a form: start at the top
  React.useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [orderId, view]);

  return (
    <AccountLayout>
      {placed === 1 && order && <Celebration order={order} />}
      {isLoading ? (
        <div className="space-y-3">
          <div className="h-60 animate-pulse rounded-md bg-card" />
          <div className="h-40 animate-pulse rounded-md bg-card" />
        </div>
      ) : !order ? (
        <div className="rounded-md bg-card px-6 py-16 text-center shadow-sm">
          <Package className="mx-auto size-10 text-muted-foreground" />
          <p className="mt-3 font-semibold">Order not found</p>
          <Link to="/orders" className="mt-4 inline-block text-sm font-semibold text-primary">
            Back to My Orders
          </Link>
        </div>
      ) : view === "cancel" ? (
        <CancelForm order={order} />
      ) : view === "return" ? (
        <ReturnForm order={order} />
      ) : (
        <OrderDetails order={order} />
      )}
    </AccountLayout>
  );
}

// ─── Celebration (once, right after checkout) ────────────────────────────────

function Celebration({ order }: { order: MyOrder }) {
  const navigate = useNavigate();
  const config = useStoreConfig();
  const [visible, setVisible] = React.useState(true);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const close = React.useCallback(() => {
    setVisible(false);
    // Drop ?placed=1 so refreshing / coming back shows only the tracking page
    void navigate({
      to: "/orders/$orderId",
      params: { orderId: order.id },
      search: {},
      replace: true,
    });
  }, [navigate, order.id]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  if (!visible || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-confirmed-title"
      onClick={close}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-center shadow-2xl sm:p-8"
      >
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="size-8" strokeWidth={2} />
        </div>
        <h2 id="order-confirmed-title" className="mt-4 text-xl font-bold text-[#153153]">
          Thank you for your order
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Your order has been received and is being processed.
        </p>

        <div className="mt-5 space-y-2 rounded-lg border border-border bg-secondary/40 px-4 py-3 text-left text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Order ID</span>
            <span className="font-mono font-semibold text-foreground">{order.id}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Total</span>
            <span className="font-bold text-primary">{formatPrice(order.orderTotal, config)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Payment</span>
            <span className="font-medium text-foreground">
              {PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={close}
            className="h-10 w-full rounded-lg bg-primary text-sm font-bold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            View Order Details
          </button>
          <Link
            to="/shop"
            className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-border bg-background text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ─── Order details ────────────────────────────────────────────────────────────

function OrderDetails({ order }: { order: MyOrder }) {
  const config = useStoreConfig();
  const qc = useQueryClient();
  const stopped = order.status === "cancelled" || order.status === "refunded";
  const withdraw = useMutation({
    mutationFn: (id: string) => withdrawReturn({ data: { id } }),
    onSuccess: async () => {
      toast.success("Return request withdrawn");
      await qc.invalidateQueries({ queryKey: ["my-order", order.id] });
    },
  });
  // Product savings are already in the subtotal; anything else is a voucher.
  const voucher = Math.max(
    0,
    Math.round(order.subtotal + order.shippingCost + order.taxAmount - order.orderTotal),
  );
  const estimate =
    order.delivery.from || order.delivery.to
      ? [formatDate(order.delivery.from), formatDate(order.delivery.to)]
          .filter(Boolean)
          .filter((v, i, a) => a.indexOf(v) === i)
          .join(" – ")
      : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Link to="/orders" className="grid size-8 place-items-center rounded-md hover:bg-card" aria-label="Back">
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="text-2xl font-light">Order Details</h1>
      </div>

      {/* Seller + items */}
      <section className="rounded-md bg-card shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
          <Store className="size-4 text-muted-foreground" />
          <span className="text-sm font-semibold">{config.name}</span>
          <button
            type="button"
            onClick={() => openSellerChat({ orderId: order.id, title: `Order ${order.id}` })}
            className="flex items-center gap-1 text-sm text-sky-600 hover:underline"
          >
            <MessageSquareText className="size-4" /> Chat with Seller
          </button>
          <span className="ml-auto">
            <StatusPill status={order.status} />
          </span>
        </div>

        <div className="mx-4 mt-3 flex flex-wrap items-center gap-3 rounded-md bg-muted/60 px-4 py-3 text-sm">
          <Truck className="size-4 text-muted-foreground" />
          <span>{order.delivery.label ?? "Standard Delivery"}</span>
          <b>{order.shippingCost === 0 ? "Free" : formatPrice(order.shippingCost, config)}</b>
          {estimate && !stopped && order.status !== "delivered" && (
            <span className="text-xs text-muted-foreground">· Get by {estimate}</span>
          )}
          {order.deliveredAt && (
            <span className="text-xs text-success">· Delivered {formatDate(order.deliveredAt)}</span>
          )}
        </div>

        <ul className="divide-y divide-border">
          {order.items.map((i) => (
            <li key={i.id} className="flex gap-4 px-4 py-4 sm:px-6">
              <Link
                to="/product/$id"
                params={{ id: i.productId }}
                className="size-20 shrink-0 overflow-hidden rounded border border-border bg-muted"
              >
                {i.imageUrl ? (
                  <img src={imgUrl(i.imageUrl, 100)} alt="" loading="lazy" className="size-full object-contain" />
                ) : (
                  <Package className="m-auto mt-6 size-7 text-muted-foreground" />
                )}
              </Link>
              <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-[1fr_110px_70px_110px] sm:gap-4">
                <div className="min-w-0">
                  <Link
                    to="/product/$id"
                    params={{ id: i.productId }}
                    className="line-clamp-2 text-sm hover:text-primary"
                  >
                    {i.productName}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[i.variantLabel, i.warranty ?? "No Warranty", i.returnLabel]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {i.returnedQty > 0 && (
                    <p className="mt-1 text-xs font-semibold text-warning">
                      {i.returnedQty} in return
                    </p>
                  )}
                </div>
                <p className="text-sm">{formatPrice(i.unitPrice, config)}</p>
                <p className="text-sm">
                  <span className="text-muted-foreground">Qty:</span> {i.quantity}
                </p>
                <div className="flex flex-col items-start gap-1 text-sm sm:items-end">
                  {order.canCancel && (
                    <Link
                      to="/orders/$orderId"
                      params={{ orderId: order.id }}
                      search={{ view: "cancel" }}
                      className="text-sky-600 hover:underline"
                    >
                      Cancel
                    </Link>
                  )}
                  {i.returnableQty > 0 && (
                    <Link
                      to="/orders/$orderId"
                      params={{ orderId: order.id }}
                      search={{ view: "return" }}
                      className="text-sky-600 hover:underline"
                    >
                      Return
                    </Link>
                  )}
                  {order.status === "delivered" && !i.reviewed && (
                    <Link
                      to="/product/$id"
                      params={{ id: i.productId }}
                      hash="reviews"
                      className="text-sky-600 hover:underline"
                    >
                      Review
                    </Link>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Tracking */}
      <Tracking order={order} />

      {/* Requests on this order */}
      {order.requests.length > 0 && (
        <section className="rounded-md bg-card shadow-sm">
          <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">
            Cancellations & returns
          </h2>
          <ul className="divide-y divide-border">
            {order.requests.map((r) => (
              <li key={r.id} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <b>{r.type === "cancel" ? "Cancellation" : "Return"}</b>
                  <StatusPill status={r.status} kind="request" />
                  <span className="text-xs text-muted-foreground">{formatDateTime(r.createdAt)}</span>
                  {r.type === "return" && r.status === "requested" && (
                    <button
                      type="button"
                      onClick={() => withdraw.mutate(r.id)}
                      disabled={withdraw.isPending}
                      className="ml-auto text-xs font-semibold text-destructive hover:underline"
                    >
                      Withdraw request
                    </button>
                  )}
                </div>
                <p className="mt-1 text-muted-foreground">
                  {r.reason}
                  {r.details && ` — ${r.details}`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {r.items.map((i) => `${i.quantity} × ${i.productName}`).join(", ")}
                  {r.refundAmount > 0 && ` · Refund ${formatPrice(r.refundAmount, config)}`}
                </p>
                {r.adminNote && (
                  <p className="mt-1 rounded bg-muted px-2 py-1 text-xs">Seller: {r.adminNote}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Order meta */}
      <section className="rounded-md bg-card px-4 py-3 text-sm shadow-sm">
        <p>Order {order.id}</p>
        <p className="text-xs text-muted-foreground">Placed on {formatDateTime(order.createdAt)}</p>
        <p className="text-xs text-muted-foreground">
          Paid by {PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}
        </p>
      </section>

      <div className="grid gap-3 md:grid-cols-[1fr_380px]">
        <section className="rounded-md bg-card px-4 py-4 text-sm shadow-sm">
          <p className="font-medium">{order.address.fullName}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">
              Business
            </span>
            {[
              order.address.address,
              order.address.apartment,
              order.address.city,
              [order.address.state, order.address.postalCode].filter(Boolean).join(" "),
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
          {order.address.landmark && (
            <p className="mt-1 text-xs text-muted-foreground">{order.address.landmark}</p>
          )}
          <p className="mt-3">{order.address.phone}</p>
          <p className="text-xs text-muted-foreground">{order.address.email}</p>
        </section>

        <section className="rounded-md bg-card px-4 py-4 text-sm shadow-sm">
          <h2 className="text-base font-semibold">Total Summary</h2>
          <dl className="mt-3 space-y-2">
            <Row
              label={`Subtotal(${order.items.reduce((s, i) => s + i.quantity, 0)} Item)`}
              value={formatPrice(order.subtotal, config)}
            />
            <Row label="Shipping Fee" value={formatPrice(order.shippingCost, config)} />
            {voucher > 0 && <Row label="Voucher Discount" value={`-${formatPrice(voucher, config)}`} />}
            {order.taxAmount > 0 && <Row label="Tax" value={formatPrice(order.taxAmount, config)} />}
          </dl>
          <div className="mt-3 flex justify-between border-t border-border pt-3">
            <span>Total</span>
            <b className="text-base">{formatPrice(order.orderTotal, config)}</b>
          </div>
          {order.discountTotal > 0 && (
            <p className="text-xs text-success">You saved {formatPrice(order.discountTotal, config)}</p>
          )}
          <p className="text-xs text-muted-foreground">
            {order.paymentMethod === "cash_on_delivery" ? "Paid by Cash On Delivery" : `Paid by ${PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}`}
          </p>
        </section>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Tracking({ order }: { order: MyOrder }) {
  const stopped = order.status === "cancelled" || order.status === "refunded";
  const current = stepIndex(order.status);
  const reachedAt = (key: string) => order.history.find((h) => h.status === key)?.at ?? null;

  return (
    <section className="rounded-md bg-card shadow-sm">
      <h2 className="flex items-center gap-2 border-b border-border px-4 py-3 text-sm font-semibold">
        <Truck className="size-4" /> Track order
        <span className="ml-auto flex items-center gap-1 text-[11px] font-normal text-muted-foreground">
          <Clock3 className="size-3" /> Updates automatically
        </span>
      </h2>

      {stopped ? (
        <div className="flex items-center gap-3 px-4 py-5 text-sm text-destructive">
          <X className="size-5" />
          This order was {order.status === "refunded" ? "refunded" : "cancelled"}.
        </div>
      ) : (
        <div className="overflow-x-auto px-4 py-5">
          <ol className="flex min-w-[600px] items-start">
            {TRACK_STEPS.map((step, idx) => {
              const done = current >= idx;
              const Icon = step.icon;
              const at = reachedAt(step.key) ?? (idx === 0 ? order.createdAt : null);
              return (
                <li key={step.key} className="relative flex flex-1 flex-col items-center text-center">
                  {idx > 0 && (
                    <span
                      className={cn(
                        "absolute right-1/2 top-4 h-0.5 w-full",
                        current >= idx ? "bg-success" : "bg-border",
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      "relative z-10 grid size-8 place-items-center rounded-full border-2",
                      done
                        ? "border-success bg-success text-white"
                        : "border-border bg-card text-muted-foreground",
                      current === idx && "ring-4 ring-success/20",
                    )}
                  >
                    <Icon className="size-3.5" />
                  </span>
                  <span className={cn("mt-2 text-xs font-semibold", !done && "text-muted-foreground")}>
                    {step.label}
                  </span>
                  {done && at && (
                    <span className="mt-0.5 text-[10px] text-muted-foreground">{formatDate(at)}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <ol className="space-y-0 border-t border-border px-4 py-4">
        {[...order.history].reverse().map((h, i) => (
          <li key={`${h.status}-${h.at}`} className="relative flex gap-3 pb-4 last:pb-0">
            <span
              className={cn(
                "mt-1 size-2.5 shrink-0 rounded-full",
                i === 0 ? "bg-success ring-4 ring-success/20" : "bg-border",
              )}
            />
            <div className="text-sm">
              <p className={cn(i === 0 ? "font-semibold" : "text-muted-foreground")}>{h.label}</p>
              {h.note && <p className="text-xs text-muted-foreground">{h.note}</p>}
              <p className="text-[11px] text-muted-foreground">{formatDateTime(h.at)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ─── Cancellation form ────────────────────────────────────────────────────────

const CANCEL_POLICY = [
  "Once you submit this form you agree to cancel the selected item(s) in your order. We will be unable to retrieve your order once it is cancelled.",
  "Orders can be cancelled until they are handed over to the courier. After that you can request a return once the order is delivered.",
  "Pay on Delivery orders have nothing to refund. For prepaid orders the full amount is refunded to your original payment method after the store confirms it.",
  "Once your order has been cancelled you will see it under My Cancellations together with the refund status.",
];

function CancelForm({ order }: { order: MyOrder }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [reason, setReason] = React.useState<(typeof CANCEL_REASONS)[number] | "">("");
  const [details, setDetails] = React.useState("");
  const [accepted, setAccepted] = React.useState(false);
  const [error, setError] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<string[]>(() => order.items.map((i) => i.id));
  const allSelected = selectedIds.length === order.items.length;

  const mutation = useMutation({
    mutationFn: () =>
      cancelOrder({ data: { orderId: order.id, itemIds: selectedIds, reason: reason as (typeof CANCEL_REASONS)[number], details } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast.success("Your order has been cancelled.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["my-order", order.id] }),
        qc.invalidateQueries({ queryKey: ["my-orders"] }),
        qc.invalidateQueries({ queryKey: ["my-requests"] }),
      ]);
      void navigate({ to: "/cancellations" });
    },
    onError: (e: Error) => setError(e.message || "Could not cancel the order."),
  });

  if (!order.canCancel) {
    return (
      <Blocked
        order={order}
        message={
          order.status === "cancelled"
            ? "This order is already cancelled."
            : "This order has been shipped and can no longer be cancelled. You can request a return after delivery."
        }
      />
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (selectedIds.length === 0) return setError("Please choose at least one item to cancel.");
    if (!reason) return setError("Please choose a cancellation reason.");
    if (details.trim().length < 5) return setError("Please add some additional information.");
    if (!accepted) return setError("Please accept the cancellation policy.");
    mutation.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <FormTitle order={order} title="Request Cancellation" />

      <section className="rounded-md bg-card p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium">Choose the item(s) you want to cancel</h2>
          {order.items.length > 1 && (
            <button type="button" onClick={() => setSelectedIds(allSelected ? [] : order.items.map((i) => i.id))} className="text-xs font-medium text-primary hover:underline">
              {allSelected ? "Clear all" : "Select all"}
            </button>
          )}
        </div>
        <ul className="space-y-3">
          {order.items.map((i, idx) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3">
              <input type="checkbox" checked={selectedIds.includes(i.id)} onChange={(e) => setSelectedIds((current) => e.target.checked ? [...current, i.id] : current.filter((id) => id !== i.id))} className="size-4 accent-primary" aria-label={`Cancel ${i.productName}`} />
              <Thumb url={i.imageUrl} />
              <span className="min-w-0 flex-1 text-sm">{i.productName}</span>
              <span className="text-sm text-muted-foreground">Qty: {i.quantity}</span>
              {idx === 0 ? (
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value as (typeof CANCEL_REASONS)[number])}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-56"
                  aria-label="Cancellation reason"
                >
                  <option value="">Select a reason</option>
                  {CANCEL_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="w-full text-xs text-muted-foreground sm:w-56">Same reason</span>
              )}
            </li>
          ))}
        </ul>
        {order.items.length > 1 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Select one item to cancel only that item, or select all items to cancel the whole order.
          </p>
        )}
      </section>

      <Details value={details} onChange={setDetails} max={256} label="Additional Information (mandatory)" />

      <Policy title="Cancellation Policy" lines={CANCEL_POLICY} accepted={accepted} onAccept={setAccepted} label="I have read and accepted the Cancellation Policy." />

      {error && <ErrorBox message={error} />}
      <SubmitRow pending={mutation.isPending} />
    </form>
  );
}

// ─── Return form ──────────────────────────────────────────────────────────────

// Return / refund / exchange terms come from Admin → Settings → Returns & Exchange.

function ReturnForm({ order }: { order: MyOrder }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const config = useStoreConfig();
  const returnable = order.items.filter((i) => i.returnableQty > 0);
  const [picked, setPicked] = React.useState<Record<string, number>>(() =>
    returnable.length === 1 ? { [returnable[0]!.id]: returnable[0]!.returnableQty } : {},
  );
  const [reason, setReason] = React.useState<(typeof RETURN_REASONS)[number] | "">("");
  const [details, setDetails] = React.useState("");
  const [refundMethod, setRefundMethod] = React.useState<(typeof REFUND_METHODS)[number]["value"]>("store_credit");
  // Refund / exchange — only what every picked item allows
  const pickedItems = returnable.filter((i) => (picked[i.id] ?? 0) > 0);
  const choices = (["refund", "exchange"] as const).filter((c) =>
    (pickedItems.length > 0 ? pickedItems : returnable).every(
      (i) => i.returnResolution === "both" || i.returnResolution === c,
    ),
  );
  const [resolution, setResolution] = React.useState<"refund" | "exchange">(
    () => (returnable.every((i) => i.returnResolution === "exchange") ? "exchange" : "refund"),
  );
  React.useEffect(() => {
    if (choices.length > 0 && !choices.includes(resolution)) setResolution(choices[0]!);
  }, [choices, resolution]);
  const [photos, setPhotos] = React.useState<string[]>([]);
  const [accepted, setAccepted] = React.useState(false);
  const [error, setError] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);

  const refund = returnable.reduce((s, i) => s + (picked[i.id] ?? 0) * i.unitPrice, 0);

  const mutation = useMutation({
    mutationFn: () =>
      requestReturn({
        data: {
          orderId: order.id,
          items: Object.entries(picked)
            .filter(([, q]) => q > 0)
            .map(([orderItemId, quantity]) => ({ orderItemId, quantity })),
          reason: reason as (typeof RETURN_REASONS)[number],
          details,
          resolution,
          refundMethod: resolution === "refund" ? refundMethod : null,
          photos,
        },
      }),
    onSuccess: async (res) => {
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast.success("Return request submitted. We'll update you soon.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["my-order", order.id] }),
        qc.invalidateQueries({ queryKey: ["my-orders"] }),
        qc.invalidateQueries({ queryKey: ["my-requests"] }),
      ]);
      void navigate({ to: "/returns" });
    },
    onError: (e: Error) => setError(e.message || "Could not submit the return."),
  });

  if (returnable.length === 0) {
    return (
      <Blocked
        order={order}
        message={
          order.status !== "delivered"
            ? "Returns can be requested after your order is delivered."
            : order.items.every((i) => i.returnLabel === "No Returns")
              ? "The items in this order are marked “No Returns” by the seller. If something is wrong, please chat with the seller."
              : "None of the items in this order can be returned (the return window has closed or they are already being returned)."
        }
      />
    );
  }

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    const next = [...photos];
    for (const f of Array.from(files)) {
      if (next.length >= 3) break;
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) {
        setError("Photos must be JPG, PNG or WEBP.");
        continue;
      }
      if (f.size > 5 * 1024 * 1024) {
        setError("Each photo must be under 5 MB.");
        continue;
      }
      next.push(
        await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = () => reject(r.error);
          r.readAsDataURL(f);
        }),
      );
    }
    setPhotos(next);
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!Object.values(picked).some((q) => q > 0)) return setError("Choose the item(s) you want to return.");
    if (choices.length === 0)
      return setError(
        "These items can't be returned together (one is refund-only, another exchange-only). Return them separately.",
      );
    if (!reason) return setError("Please choose a return reason.");
    if (details.trim().length < 10) return setError("Please describe the problem (at least 10 characters).");
    if (!accepted) return setError("Please accept the return policy.");
    mutation.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <FormTitle order={order} title="Request Return" />

      <section className="rounded-md bg-card p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-medium">Choose the item(s) you want to return</h2>
        <ul className="space-y-3">
          {order.items.map((i) => {
            const can = i.returnableQty > 0;
            const qty = picked[i.id] ?? 0;
            return (
              <li key={i.id} className={cn("flex flex-wrap items-center gap-3", !can && "opacity-50")}>
                <input
                  type="checkbox"
                  disabled={!can}
                  checked={qty > 0}
                  onChange={(e) =>
                    setPicked((p) => ({ ...p, [i.id]: e.target.checked ? i.returnableQty : 0 }))
                  }
                  className="size-4 accent-primary"
                  aria-label={`Return ${i.productName}`}
                />
                <Thumb url={i.imageUrl} />
                <span className="min-w-0 flex-1 text-sm">
                  {i.productName}
                  <span className="block text-xs text-muted-foreground">
                    {can
                      ? `${i.returnLabel} · ${i.returnResolution === "refund" ? "Refund only" : i.returnResolution === "exchange" ? "Exchange only" : "Refund or Exchange"}`
                      : i.returnedQty > 0
                        ? "Already in return"
                        : "Not returnable"}
                  </span>
                </span>
                <span className="text-sm">{formatPrice(i.unitPrice, config)}</span>
                {can && i.returnableQty > 1 ? (
                  <select
                    value={qty}
                    onChange={(e) => setPicked((p) => ({ ...p, [i.id]: Number(e.target.value) }))}
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                    aria-label="Quantity to return"
                  >
                    {Array.from({ length: i.returnableQty + 1 }, (_, n) => (
                      <option key={n} value={n}>
                        Qty: {n}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-sm text-muted-foreground">Qty: {i.quantity}</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-md bg-card p-4 shadow-sm">
        <h2 className="mb-2 text-sm font-medium">What would you like?</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          {(["refund", "exchange"] as const).map((c) => {
            const allowed = choices.includes(c);
            return (
              <button
                key={c}
                type="button"
                disabled={!allowed}
                onClick={() => setResolution(c)}
                aria-pressed={resolution === c}
                className={cn(
                  "flex flex-1 flex-col items-start rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  resolution === c && allowed
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-accent/50",
                )}
              >
                <span className="text-sm font-semibold">
                  {c === "refund" ? "Refund" : "Exchange"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {!allowed
                    ? "Not offered for this item"
                    : c === "refund"
                      ? "Get your money back"
                      : "Get a replacement item"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3 rounded-md bg-card p-4 shadow-sm sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Reason for return
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as (typeof RETURN_REASONS)[number])}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm font-normal"
          >
            <option value="">Select a reason</option>
            {RETURN_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        {resolution === "refund" && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Refund to
          <select
            value={refundMethod}
            onChange={(e) => setRefundMethod(e.target.value as typeof refundMethod)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm font-normal"
          >
            {REFUND_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        )}
      </section>

      <Details
        value={details}
        onChange={setDetails}
        max={500}
        label="Describe the problem (mandatory)"
        placeholder={
          resolution === "exchange"
            ? "What's wrong with the item? Mention the size / colour you want instead, if different."
            : "What's wrong with the item? Include your bank details if you want a bank refund."
        }
      />

      <section className="rounded-md bg-card p-4 shadow-sm">
        <p className="text-sm font-medium">Photos of the item (optional, up to 3)</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {photos.map((p, i) => (
            <div key={i} className="relative size-20 overflow-hidden rounded border border-border">
              <img src={p} alt="" className="size-full object-cover" />
              <button
                type="button"
                onClick={() => setPhotos(photos.filter((_, n) => n !== i))}
                className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-black/60 text-white"
                aria-label="Remove photo"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
          {photos.length < 3 && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="grid size-20 place-items-center rounded border border-dashed border-border text-muted-foreground hover:text-foreground"
              aria-label="Add photo"
            >
              <ImagePlus className="size-6" />
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              void addPhotos(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      </section>

      <Policy
        title={resolution === "exchange" ? "Return & Exchange Policy" : "Return & Refund Policy"}
        lines={[
          ...termLines(config.returns?.policyText),
          ...termLines(
            resolution === "exchange" ? config.returns?.exchangeTerms : config.returns?.refundTerms,
          ),
        ]}
        accepted={accepted}
        onAccept={setAccepted}
        label="I have read and accepted the Return Policy."
      />

      {refund > 0 && resolution === "refund" && (
        <p className="text-right text-sm">
          Estimated refund: <b className="text-primary">{formatPrice(refund, config)}</b>
        </p>
      )}
      {error && <ErrorBox message={error} />}
      <SubmitRow pending={mutation.isPending} />
    </form>
  );
}

// ─── Small pieces ─────────────────────────────────────────────────────────────

function FormTitle({ order, title }: { order: MyOrder; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <Link
        to="/orders/$orderId"
        params={{ orderId: order.id }}
        className="grid size-8 place-items-center rounded-md hover:bg-card"
        aria-label="Back to order"
      >
        <ArrowLeft className="size-4" />
      </Link>
      <h1 className="text-2xl font-light">{title}</h1>
      <span className="ml-auto text-xs text-muted-foreground">Order {order.id}</span>
    </div>
  );
}

function Thumb({ url }: { url: string | null }) {
  return (
    <span className="size-14 shrink-0 overflow-hidden rounded border border-border bg-muted">
      {url ? <img src={imgUrl(url, 80)} alt="" className="size-full object-contain" /> : null}
    </span>
  );
}

function Details({
  value,
  onChange,
  max,
  label,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  max: number;
  label: string;
  placeholder?: string;
}) {
  return (
    <section className="rounded-md bg-card p-4 shadow-sm">
      <label className="text-sm font-medium" htmlFor="request-details">
        {label}
      </label>
      <textarea
        id="request-details"
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
        rows={3}
        placeholder={placeholder}
        className="mt-2 w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
      />
      <p className="text-right text-xs text-muted-foreground">
        {value.length}/{max}
      </p>
    </section>
  );
}

function Policy({
  title,
  lines,
  accepted,
  onAccept,
  label,
}: {
  title: string;
  lines: string[];
  accepted: boolean;
  onAccept: (v: boolean) => void;
  label: string;
}) {
  return (
    <section className="rounded-md bg-card p-4 shadow-sm">
      <h2 className="text-sm font-medium">{title}</h2>
      <div className="mt-2 rounded bg-muted/60 p-3 text-xs leading-relaxed">
        <p>Before submitting, kindly read our terms & conditions:</p>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ol>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => onAccept(e.target.checked)}
          className="size-4 accent-primary"
        />
        {label}
      </label>
    </section>
  );
}

function ErrorBox({ message }: { message: string }) {
  return <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{message}</p>;
}

function SubmitRow({ pending }: { pending: boolean }) {
  return (
    <div className="flex justify-end">
      <button
        type="submit"
        disabled={pending}
        className="flex min-w-40 items-center justify-center gap-2 rounded-md bg-primary px-8 py-3 text-sm font-bold uppercase text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />} Submit
      </button>
    </div>
  );
}

function Blocked({ order, message }: { order: MyOrder; message: string }) {
  return (
    <div className="rounded-md bg-card px-6 py-12 text-center shadow-sm">
      <Package className="mx-auto size-10 text-muted-foreground" />
      <p className="mx-auto mt-3 max-w-md text-sm">{message}</p>
      <Link
        to="/orders/$orderId"
        params={{ orderId: order.id }}
        className="mt-4 inline-block text-sm font-semibold text-primary"
      >
        Back to order
      </Link>
    </div>
  );
}
