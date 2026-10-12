/**
 * ADMIN — RETURNS & CANCELLATIONS
 * Customer cancellation and return requests. Returns move
 * requested → approved (pickup) → received → refunded, or rejected.
 * Refunding a return puts the units back in stock.
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Package, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { adminListOrderRequests, adminUpdateOrderRequest } from "@/lib/admin/aftersales-fn";
import { REFUND_METHODS } from "@/lib/my-orders-fn";
import { StatusPill, formatDateTime } from "@/components/account/order-status";

export const Route = createFileRoute("/admin/returns")({
  component: ReturnsAdmin,
});

type Row = Awaited<ReturnType<typeof adminListOrderRequests>>[number];

const ACTION_LABEL: Record<string, string> = {
  approved: "Approve",
  received: "Mark received",
  refunded: "Mark refunded",
  rejected: "Reject",
};

function ReturnsAdmin() {
  const [type, setType] = React.useState<"return" | "cancel">("return");
  const [status, setStatus] = React.useState("all");
  const {
    data = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin", "order-requests", type, status],
    queryFn: () => adminListOrderRequests({ data: { type, status } }),
    refetchInterval: 30_000,
  });

  const statuses =
    type === "return"
      ? ["all", "requested", "approved", "received", "refunded", "rejected", "withdrawn"]
      : ["all", "completed", "approved", "refunded"];

  return (
    <>
      <AdminPageHeader
        title="Returns & Cancellations"
        description="Review customer requests. Customers see every change on their order page."
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(["return", "cancel"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setType(t);
              setStatus("all");
            }}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold",
              type === t ? "border-primary bg-primary/10 text-primary" : "border-border",
            )}
          >
            {t === "return" ? <RotateCcw className="size-4" /> : <XCircle className="size-4" />}
            {t === "return" ? "Returns" : "Cancellations"}
          </button>
        ))}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="ml-auto h-9 rounded-lg border border-border bg-background px-3 text-sm capitalize"
          aria-label="Filter by status"
        >
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s === "all" ? "All statuses" : s}
            </option>
          ))}
        </select>
      </div>

      {isError ? (
        <AdminErrorState onRetry={() => refetch()} />
      ) : isLoading ? (
        <AdminTableSkeleton rows={4} cols={4} />
      ) : data.length === 0 ? (
        <AdminEmptyState
          title={type === "return" ? "No return requests" : "No cancellations"}
          description="Requests from customers will appear here."
        />
      ) : (
        <div className="space-y-3">
          {data.map((r) => (
            <RequestCard key={r.id} r={r} />
          ))}
        </div>
      )}
    </>
  );
}

function RequestCard({ r }: { r: Row }) {
  const qc = useQueryClient();
  const [note, setNote] = React.useState(r.adminNote ?? "");
  const mutation = useMutation({
    mutationFn: (status: "approved" | "received" | "refunded" | "rejected") =>
      adminUpdateOrderRequest({ data: { id: r.id, status, note: note.trim() || null } }),
    onSuccess: async (res, status) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Request ${ACTION_LABEL[status]?.toLowerCase() ?? status}`);
      await qc.invalidateQueries({ queryKey: ["admin", "order-requests"] });
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update request"),
  });
  const refundLabel =
    REFUND_METHODS.find((m) => m.value === r.refundMethod)?.label ?? r.refundMethod;

  return (
    <article className="rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3 text-sm">
        <span className="font-semibold capitalize">
          {r.type === "cancel" ? "Cancellation" : "Return"}
        </span>
        <StatusPill status={r.status} kind="request" exchange={r.resolution === "exchange"} />
        {r.type === "return" && r.resolution && (
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-semibold",
              r.resolution === "exchange"
                ? "bg-violet-100 text-violet-700"
                : "bg-sky-100 text-sky-700",
            )}
          >
            Wants {r.resolution === "exchange" ? "exchange" : "refund"}
          </span>
        )}
        <Link
          to="/admin/orders"
          search={{ q: r.orderId } as never}
          className="font-mono text-xs text-primary hover:underline"
        >
          {r.orderId}
        </Link>
        <span className="text-xs text-muted-foreground">{formatDateTime(r.createdAt)}</span>
        <span className="ml-auto text-xs text-muted-foreground">
          {r.customerName} · {r.customerPhone} · {r.customerEmail}
        </span>
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-[1fr_300px]">
        <div className="space-y-3">
          <ul className="space-y-2">
            {r.items.map((i) => (
              <li key={i.orderItemId} className="flex items-center gap-3 text-sm">
                <span className="size-12 shrink-0 overflow-hidden rounded border border-border bg-muted">
                  {i.imageUrl ? (
                    <img
                      src={imgUrl(i.imageUrl, 100)}
                      alt=""
                      loading="lazy"
                      className="size-full object-contain"
                    />
                  ) : (
                    <Package className="m-auto mt-3 size-5 text-muted-foreground" />
                  )}
                </span>
                <span className="min-w-0 flex-1">{i.productName}</span>
                <span>
                  {i.quantity} × {formatPrice(i.unitPrice, storeConfig)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm">
            <span className="text-muted-foreground">Reason:</span> <b>{r.reason}</b>
          </p>
          {r.details && <p className="rounded-lg bg-muted/60 p-3 text-sm">{r.details}</p>}
          {r.photos.length > 0 && (
            <div className="flex gap-2">
              {r.photos.map((p) => (
                <a
                  key={p}
                  href={p}
                  target="_blank"
                  rel="noreferrer"
                  className="size-20 overflow-hidden rounded border border-border"
                >
                  <img src={p} alt="Customer photo" className="size-full object-cover" />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-lg border border-border p-3 text-sm">
          {r.resolution === "exchange" ? (
            <p>
              <b>Exchange</b>
              <span className="text-muted-foreground">
                {" "}
                — send a replacement, no money back
              </span>
            </p>
          ) : (
            <p>
              Refund: <b>{formatPrice(r.refundAmount, storeConfig)}</b>
              {refundLabel && <span className="text-muted-foreground"> via {refundLabel}</span>}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Order status: {r.orderStatus} · Payment: {r.paymentMethod.replace(/_/g, " ")}
          </p>
          {r.next.length > 0 ? (
            <>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Note to customer (pickup time, rejection reason, refund reference…)"
                className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                {r.next.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={mutation.isPending}
                    onClick={async () => {
                      if (s === "rejected" && !note.trim()) {
                        toast.error("Add a note explaining why the request is rejected.");
                        return;
                      }
                      if (
                        (s === "rejected" || s === "refunded") &&
                        !(await confirmAction({
                          title:
                            s === "rejected"
                              ? "Reject this request?"
                              : r.resolution === "exchange"
                                ? "Mark as exchanged?"
                                : "Mark as refunded?",
                          itemName: r.orderId,
                          description:
                            s === "rejected"
                              ? "The customer will see it as rejected with your note."
                              : r.resolution === "exchange"
                                ? "Confirm the replacement item has been sent to the customer."
                                : `Confirm you've sent the refund. Returned items go back into stock.`,
                          confirmLabel:
                            s === "rejected"
                              ? "Reject"
                              : r.resolution === "exchange"
                                ? "Mark exchanged"
                                : "Mark refunded",
                          variant: s === "rejected" ? "destructive" : "default",
                        }))
                      )
                        return;
                      mutation.mutate(s as "approved" | "received" | "refunded" | "rejected");
                    }}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-60",
                      s === "rejected"
                        ? "border border-destructive text-destructive hover:bg-destructive/10"
                        : "bg-primary text-primary-foreground hover:bg-primary-hover",
                    )}
                  >
                    {mutation.isPending && mutation.variables === s && (
                      <Loader2 className="size-3 animate-spin" />
                    )}
                    {s === "refunded" && r.resolution === "exchange"
                      ? "Mark exchanged"
                      : (ACTION_LABEL[s] ?? s)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            r.adminNote && <p className="text-xs">Note: {r.adminNote}</p>
          )}
        </div>
      </div>
    </article>
  );
}
