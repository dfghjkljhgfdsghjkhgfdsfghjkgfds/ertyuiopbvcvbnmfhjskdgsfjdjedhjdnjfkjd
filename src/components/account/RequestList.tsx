/**
 * REQUEST LIST — ADS Wholesaler
 * Shared list for My Returns and My Cancellations with a progress line per request.
 */

import { imgUrl } from "@/lib/image-url";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Package, RotateCcw, Store, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/config/store";
import { useStoreConfig } from "@/providers/StoreProvider";
import { listMyRequests, REFUND_METHODS, type MyRequest } from "@/lib/my-orders-fn";
import { StatusPill, formatDateTime } from "./order-status";

const RETURN_STEPS = ["requested", "approved", "received", "refunded"] as const;
const RETURN_STEP_LABEL: Record<string, string> = {
  requested: "Requested",
  approved: "Approved / pickup",
  received: "Item received",
  refunded: "Refunded",
};

export function RequestList({ type }: { type: "cancel" | "return" }) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["my-requests", type],
    queryFn: () => listMyRequests({ data: { type } }),
    refetchInterval: 30_000,
  });

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-md bg-card" />;
  }
  if (data.length === 0) {
    const Icon = type === "return" ? RotateCcw : XCircle;
    return (
      <div className="rounded-md bg-card px-6 py-16 text-center shadow-sm">
        <Icon className="mx-auto size-10 text-muted-foreground" />
        <p className="mt-3 font-semibold">
          {type === "return" ? "You have no returns" : "You have no cancellations"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {type === "return"
            ? "Open a delivered order and choose Return next to the item."
            : "Open an order that hasn't shipped yet and choose Cancel."}
        </p>
        <Link
          to="/orders"
          className="mt-5 inline-flex rounded-md bg-primary px-6 py-2.5 text-sm font-bold uppercase text-primary-foreground"
        >
          Go to My Orders
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {data.map((r) => (
        <RequestCard key={r.id} r={r} />
      ))}
    </div>
  );
}

function RequestCard({ r }: { r: MyRequest }) {
  const config = useStoreConfig();
  const stepAt = RETURN_STEPS.indexOf(r.status as (typeof RETURN_STEPS)[number]);
  const refundLabel = REFUND_METHODS.find((m) => m.value === r.refundMethod)?.label ?? r.refundMethod;

  return (
    <article className="overflow-hidden rounded-md bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3 text-sm">
        <Store className="size-4 text-muted-foreground" />
        <span className="font-semibold">{config.name}</span>
        <span className="text-xs text-muted-foreground">
          · Requested {formatDateTime(r.createdAt)}
        </span>
        <span className="ml-auto">
          <StatusPill status={r.status} kind="request" exchange={r.resolution === "exchange"} />
        </span>
      </div>
      <ul className="divide-y divide-border">
        {r.items.map((i) => (
          <li key={i.orderItemId} className="flex items-center gap-4 px-4 py-3">
            <span className="size-16 shrink-0 overflow-hidden rounded border border-border bg-muted">
              {i.imageUrl ? (
                <img src={imgUrl(i.imageUrl, 100)} alt="" loading="lazy" className="size-full object-contain" />
              ) : (
                <Package className="m-auto mt-4 size-6 text-muted-foreground" />
              )}
            </span>
            <span className="min-w-0 flex-1 text-sm">{i.productName}</span>
            <span className="text-sm">{formatPrice(i.unitPrice, config)}</span>
            <span className="text-sm text-muted-foreground">Qty: {i.quantity}</span>
          </li>
        ))}
      </ul>

      {r.type === "return" && r.status !== "rejected" && r.status !== "withdrawn" && (
        <ol className="flex border-t border-border px-4 py-3">
          {RETURN_STEPS.map((s, idx) => (
            <li key={s} className="flex flex-1 flex-col items-center text-center">
              <span
                className={cn(
                  "size-3 rounded-full",
                  stepAt >= idx ? "bg-success" : "bg-border",
                )}
              />
              <span className={cn("mt-1 text-[11px]", stepAt >= idx ? "font-semibold" : "text-muted-foreground")}>
                {s === "refunded" && r.resolution === "exchange" ? "Exchanged" : RETURN_STEP_LABEL[s]}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="space-y-1 border-t border-border px-4 py-3 text-sm">
        {r.type === "return" && r.resolution && (
          <p>
            <span className="text-muted-foreground">You asked for:</span>{" "}
            <b>{r.resolution === "exchange" ? "Exchange (replacement item)" : "Refund"}</b>
          </p>
        )}
        <p>
          <span className="text-muted-foreground">Reason:</span> {r.reason}
          {r.details && <span className="text-muted-foreground"> — {r.details}</span>}
        </p>
        {r.refundAmount > 0 && (
          <p>
            <span className="text-muted-foreground">Refund:</span>{" "}
            <b>{formatPrice(r.refundAmount, config)}</b>
            {refundLabel && <span className="text-muted-foreground"> to {refundLabel}</span>}
          </p>
        )}
        {r.adminNote && (
          <p className="rounded bg-muted px-2 py-1 text-xs">Seller note: {r.adminNote}</p>
        )}
        {r.photos.length > 0 && (
          <div className="flex gap-2 pt-1">
            {r.photos.map((p) => (
              <a key={p} href={p} target="_blank" rel="noreferrer" className="size-12 overflow-hidden rounded border border-border">
                <img src={p} alt="Return photo" className="size-full object-cover" />
              </a>
            ))}
          </div>
        )}
        <div className="flex justify-end pt-1">
          <Link
            to="/orders/$orderId"
            params={{ orderId: r.orderId }}
            className="text-xs font-semibold text-sky-600 hover:underline"
          >
            View order {r.orderId}
          </Link>
        </div>
      </div>
    </article>
  );
}
