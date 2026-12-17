import { toPublicAdminPath } from "@/lib/admin-path";
import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  Search,
  Package,
  Eye,
  Clock3,
  Truck,
  PackageCheck,
  CircleDollarSign,
  FileSpreadsheet,
  Loader2, FileText, ClipboardList } from "lucide-react";
import { exportOrdersXlsx } from "@/lib/admin/orders-export";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { splitOrderDiscounts } from "@/lib/order-totals";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";

const listOrdersSchema = z.object({
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  search: z.string().optional(),
  status: z.string().optional(),
});

export const listOrders = createServerFn({ method: "GET" })
  .validator(listOrdersSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "orders.view");

    const { db } = await import("@/lib/db/client");
    const { orders } = await import("@/lib/db/schema/commerce");
    const { eq, or, ilike, desc, sql, and } = await import("drizzle-orm");

    const conditions = [];
    if (data.search) {
      conditions.push(
        or(
          ilike(orders.id, `%${data.search}%`),
          ilike(orders.fullName, `%${data.search}%`),
          ilike(orders.email, `%${data.search}%`),
          ilike(orders.phone, `%${data.search}%`),
        )!,
      );
    }
    if (data.status && data.status !== "all") {
      conditions.push(eq(orders.status, data.status as (typeof orders.status.enumValues)[number]));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (data.page - 1) * data.limit;

    const [rows, countRow] = await Promise.all([
      db
        .select()
        .from(orders)
        .where(where)
        .orderBy(desc(orders.createdAt))
        .limit(data.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(orders)
        .where(where)
        .then((rows) => rows[0]),
    ]);

    return { rows, total: countRow?.count ?? 0, page: data.page, limit: data.limit };
  });

const ORDER_STATUSES = [
  "pending",
  "payment_pending",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "refunded",
] as const;

const STATUS_LABELS: Record<(typeof ORDER_STATUSES)[number], string> = {
  pending: "Pending",
  payment_pending: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const updateOrderStatusSchema = z.object({
  id: z.string(),
  status: z.enum(ORDER_STATUSES),
  note: z.string().max(500).optional(),
});

export const updateOrderStatus = createServerFn({ method: "POST" })
  .validator(updateOrderStatusSchema)
  .handler(async ({ data: { id, status, note } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(
      admin,
      status === "cancelled"
        ? "orders.cancel"
        : status === "refunded"
          ? "orders.refund"
          : "orders.update",
    );

    const { dbUpdateOrderStatus } = await import("@/lib/db/repositories/orders.repo");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    const { getOrder, getServerStoreConfig } = await import("@/lib/orders");
    const before = await getOrder(id);

    // Records status history and restocks items on cancel/refund.
    await dbUpdateOrderStatus(id, status, admin.id, note);

    // Email the customer about the new status (never fails the update).
    if (before && before.status !== status) {
      try {
        const [{ sendOrderStatusEmail }, { name }] = await Promise.all([
          import("@/lib/order-email.server"),
          getServerStoreConfig(),
        ]);
        await sendOrderStatusEmail({ ...before, status }, name);
      } catch (err) {
        console.error("[updateOrderStatus] status email", err);
      }
    }

    await writeAuditLog({
      userId: admin.id,
      action: "status_change",
      resource: "orders",
      resourceId: id,
      newValue: { status, note },
    });

    return { success: true };
  });

export const getOrderDetail = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "orders.view");
    const { dbGetOrder, dbGetOrderStatusHistory } =
      await import("@/lib/db/repositories/orders.repo");
    const [order, history] = await Promise.all([dbGetOrder(id), dbGetOrderStatusHistory(id)]);
    if (!order) throw new Error("Order not found");
    // Pack size of each product (e.g. "Case of 12 × 32 oz") so staff know what one unit means.
    const packs: Record<string, string> = {};
    const ids = [...new Set(order.items.map((i) => i.productId))];
    if (ids.length) {
      const { db } = await import("@/lib/db/client");
      const { products } = await import("@/lib/db/schema/catalog");
      const { inArray } = await import("drizzle-orm");
      const rows = await db
        .select({ id: products.id, pack: products.shortDescription })
        .from(products)
        .where(inArray(products.id, ids));
      for (const r of rows) if (r.pack) packs[r.id] = r.pack;
    }
    return { order, history, packs };
  });

const searchSchema = z.object({
  page: z.coerce.number().default(1),
  q: z.string().optional(),
  status: z.string().optional(),
});

export const Route = createFileRoute("/admin/orders")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Orders — ADS Wholesaler Admin" }] }),
  component: OrdersPage,
});

function OrdersPage() {
  const routeSearch = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const [page, setPage] = React.useState(routeSearch.page ?? 1);
  const [viewId, setViewId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState(routeSearch.q ?? "");
  const LIMIT = 20;

  const mutation = useMutation({
    mutationFn: (args: z.infer<typeof updateOrderStatusSchema>) =>
      updateOrderStatus({ data: args }),
    onSuccess: () => {
      toast.success("Order status updated.");
      qc.invalidateQueries({ queryKey: ["admin", "orders"] });
      qc.invalidateQueries({ queryKey: ["admin", "order-detail"] });
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update status."),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "orders", page, search, routeSearch.status],
    queryFn: () =>
      listOrders({
        data: {
          page,
          limit: LIMIT,
          search: search || undefined,
          status: routeSearch.status || "all",
        },
      }),
    staleTime: 30_000,
  });

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  // Excel export of every order matching the current search / status filter
  const exportMutation = useMutation({
    mutationFn: () =>
      exportOrdersXlsx({
        data: { search: search || undefined, status: routeSearch.status || "all" },
      }),
    onSuccess: (r) => {
      const bytes = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(
        new Blob([bytes], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = r.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`Exported ${r.count} orders to Excel.`);
    },
    onError: (e: Error) => toast.error(e.message || "Export failed."),
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "delivered":
        return "bg-success/10 text-success border-success/20";
      case "cancelled":
      case "refunded":
        return "bg-destructive/10 text-destructive border-destructive/20";
      case "shipped":
      case "out_for_delivery":
        return "bg-info/10 text-info border-info/20";
      case "processing":
      case "confirmed":
        return "bg-warning/10 text-warning border-warning/20";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Orders"
        description={`${data?.total ?? 0} orders`}
        action={
          <button
            type="button"
            onClick={() => exportMutation.mutate()}
            disabled={exportMutation.isPending || !data?.total}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50"
          >
            {exportMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-4 text-success" />
            )}
            Export to Excel
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <OrderStat
          icon={Clock3}
          label="Needs attention"
          value={
            data?.rows.filter((o) => ["pending", "payment_pending", "confirmed"].includes(o.status))
              .length ?? 0
          }
          tone="warning"
        />
        <OrderStat
          icon={PackageCheck}
          label="Being prepared"
          value={data?.rows.filter((o) => o.status === "processing").length ?? 0}
          tone="primary"
        />
        <OrderStat
          icon={Truck}
          label="On the way"
          value={
            data?.rows.filter((o) => ["shipped", "out_for_delivery"].includes(o.status)).length ?? 0
          }
          tone="info"
        />
        <OrderStat
          icon={CircleDollarSign}
          label="Delivered"
          value={data?.rows.filter((o) => o.status === "delivered").length ?? 0}
          tone="success"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full min-w-48 sm:max-w-xs sm:flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search order ID, name, email, phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="-mx-1 flex w-full gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
        {(["all", ...ORDER_STATUSES] as const).map((s) => (
          <button
            key={s}
            onClick={() => {
              setPage(1);
              navigate({ search: { ...routeSearch, status: s, page: 1 } });
            }}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              (routeSearch.status ?? "all") === s
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:bg-accent",
            )}
          >
            {s === "all" ? "All" : STATUS_LABELS[s]}
          </button>
        ))}
        </div>
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        <div className="grid min-w-[820px] grid-cols-[1fr_1.5fr_1fr_1.2fr_120px] gap-3 px-4 py-2.5 border-b border-border bg-muted/40 items-center">
          {["Order", "Customer", "Date", "Status", "Total"].map((h) => (
            <span
              key={h}
              className="text-xs font-semibold text-muted-foreground uppercase tracking-wide"
            >
              {h}
            </span>
          ))}
        </div>

        {isLoading ? (
          <div className="p-4">
            <AdminTableSkeleton rows={8} cols={5} />
          </div>
        ) : !data || data.rows.length === 0 ? (
          <AdminEmptyState
            title="No orders found"
            description="Adjust your filters or wait for new orders."
            icon={Package}
          />
        ) : (
          <div className="divide-y divide-border">
            {data.rows.map((order) => (
              <div
                key={order.id}
                className="grid min-w-[820px] grid-cols-[1fr_1.5fr_1fr_1.2fr_120px] gap-3 px-4 py-3 items-center hover:bg-accent/20 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{order.id}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground truncate">{order.fullName}</p>
                  <p className="text-xs text-muted-foreground truncate">{order.email}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <select
                    value={order.status}
                    onChange={async (e) => {
                      const select = e.target;
                      if (select.value !== order.status) {
                        const next = select.value as (typeof ORDER_STATUSES)[number];
                        if (
                          (next === "cancelled" || next === "refunded") &&
                          !(await confirmAction({
                            title: `Mark order as ${STATUS_LABELS[next]}?`,
                            itemName: order.id,
                            description:
                              "The customer will see this on their order page and the items will be returned to stock.",
                            confirmLabel: `Yes, mark ${STATUS_LABELS[next].toLowerCase()}`,
                          }))
                        ) {
                          select.value = order.status;
                          return;
                        }
                        mutation.mutate({ id: order.id, status: next });
                      }
                    }}
                    disabled={mutation.isPending}
                    className={cn(
                      "text-xs capitalize px-2 py-1 rounded-md border outline-none cursor-pointer",
                      getStatusColor(order.status),
                    )}
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-price tabular-nums">
                    {formatPrice(order.orderTotal, storeConfig)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setViewId(order.id)}
                    className="rounded-lg border border-border p-1.5 hover:bg-accent transition-colors"
                    title="View order"
                  >
                    <Eye className="size-3.5 text-muted-foreground" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, data?.total ?? 0)} of{" "}
            {data?.total ?? 0}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
      <OrderDetailSheet orderId={viewId} onClose={() => setViewId(null)} />
    </div>
  );
}

// ─── Order detail sheet ───────────────────────────────────────────────────────

function OrderDetailSheet({ orderId, onClose }: { orderId: string | null; onClose: () => void }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin", "order-detail", orderId],
    queryFn: () => getOrderDetail({ data: { id: orderId! } }),
    enabled: !!orderId,
  });
  const order = data?.order;

  return (
    <Sheet open={orderId !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader className="mb-4">
          <SheetTitle>Order {orderId}</SheetTitle>
          {orderId && (
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={toPublicAdminPath(`/admin/print/${encodeURIComponent(orderId)}?type=invoice`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted"
              >
                <FileText className="size-3.5" /> Invoice
              </a>
              <a
                href={toPublicAdminPath(`/admin/print/${encodeURIComponent(orderId)}?type=slip`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted"
              >
                <ClipboardList className="size-3.5" /> Packing slip
              </a>
            </div>
          )}
        </SheetHeader>

        {isLoading || !order ? (
          isError ? (
            <p className="text-sm text-destructive">Could not load this order.</p>
          ) : (
            <AdminTableSkeleton rows={6} cols={2} />
          )
        ) : (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{STATUS_LABELS[order.status]}</Badge>
              <span className="text-muted-foreground">
                Placed {new Date(order.createdAt).toLocaleString()}
              </span>
            </div>

            <section className="rounded-xl border border-border">
              <h3 className="border-b border-border px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Items
              </h3>
              <div className="divide-y divide-border">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <Link
                        to="/product/$id"
                        params={{ id: item.productId }}
                        target="_blank"
                        className="font-medium text-foreground hover:underline"
                      >
                        {item.productName}
                      </Link>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 font-bold text-primary">
                          Qty {item.quantity}
                        </span>
                        {(item.variantLabel || data?.packs?.[item.productId]) && (
                          <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground">
                            {item.quantity > 1 ? "each: " : ""}
                            {item.variantLabel || data?.packs?.[item.productId]}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.sku ? `SKU ${item.sku} · ` : ""}
                        {formatPrice(item.unitPrice, storeConfig)} per unit
                      </p>
                      <PolicyLine raw={item.policySnapshot} />
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatPrice(item.lineTotal, storeConfig)}
                    </span>
                  </div>
                ))}
              </div>
              <dl className="space-y-1 border-t border-border px-4 py-3 text-xs">
                {(
                  [
                    ["Subtotal", order.subtotal],
                    ["Promo code", -splitOrderDiscounts(order).promoDiscount],
                    ["Shipping", order.shippingCost],
                    ["Tax", order.taxAmount],
                  ] as const
                ).map(([label, value]) =>
                  value === 0 ? null : (
                    <div key={label} className="flex justify-between">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="tabular-nums">
                        {value < 0 ? "-" : ""}
                        {formatPrice(Math.abs(value), storeConfig)}
                      </dd>
                    </div>
                  ),
                )}
                <div className="flex justify-between pt-1 text-sm font-bold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatPrice(order.orderTotal, storeConfig)}</dd>
                </div>
                {splitOrderDiscounts(order).saleSavings > 0 && (
                  <p className="pt-1 text-right text-[11px] text-success">
                    Customer saved {formatPrice(splitOrderDiscounts(order).saleSavings, storeConfig)} with
                    sale prices (already in the subtotal)
                  </p>
                )}
              </dl>
            </section>

            <section className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border p-4">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Customer
                </h3>
                <p className="font-medium">{order.fullName}</p>
                <p className="text-muted-foreground">{order.email}</p>
                <p className="text-muted-foreground">{order.phone}</p>
              </div>
              <div className="rounded-xl border border-border p-4">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Ship to
                </h3>
                <p>
                  {order.address}
                  {order.ward && `, ${order.ward}`}
                </p>
                {order.landmark && <p>Business: {order.landmark}</p>}
                <p>{[order.city, order.district, order.state].filter(Boolean).join(", ")}</p>
                <p>{order.country}</p>
                {order.deliveryLabel && (
                  <p className="mt-2 text-xs">
                    <span className="font-semibold">{order.deliveryZoneName}</span> ·{" "}
                    {order.deliveryLabel} (promised at order time
                    {order.deliveryEstimateTo ? `, by ${order.deliveryEstimateTo}` : ""})
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-border p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Payment & notes
              </h3>
              <p>
                Payment:{" "}
                <span className="font-medium capitalize">
                  {order.paymentMethod.replace(/_/g, " ")}
                </span>
              </p>
              {order.notes && (
                <p className="mt-1 whitespace-pre-line text-muted-foreground">{order.notes}</p>
              )}
            </section>

            <section className="rounded-xl border border-border p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Status history
              </h3>
              <ol className="space-y-2">
                {data.history.map((h) => (
                  <li key={h.id} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                    <div>
                      <p>
                        {h.oldStatus ? `${statusLabel(h.oldStatus)} → ` : ""}
                        <span className="font-medium">{statusLabel(h.newStatus)}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(h.createdAt).toLocaleString()}
                        {h.note ? ` · ${h.note}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function statusLabel(status: string): string {
  return STATUS_LABELS[status as keyof typeof STATUS_LABELS] ?? status;
}

/** Return / warranty terms frozen on the order line at purchase time. */
function PolicyLine({ raw }: { raw: string | null }) {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as import("@/lib/fulfilment").ProductPolicies;
    const parts = [
      p.returns.returnable ? p.returns.short : "No returns",
      p.warranty.label,
      p.guarantee.label,
      p.expiry.label,
    ].filter(Boolean);
    return <p className="text-[11px] text-muted-foreground">{parts.join(" · ")}</p>;
  } catch {
    return null;
  }
}

function OrderStat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  tone: "warning" | "primary" | "info" | "success";
}) {
  const tones = {
    warning: "bg-warning/10 text-warning",
    primary: "bg-primary/10 text-primary",
    info: "bg-info/10 text-info",
    success: "bg-success/10 text-success",
  };
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3 shadow-sm sm:gap-3 sm:p-4">
      <div className={cn("grid size-9 shrink-0 place-items-center rounded-xl sm:size-10", tones[tone])}>
        <Icon className="size-5" />
      </div>
      <div>
        <p className="text-xl font-bold leading-none text-foreground sm:text-2xl">{value}</p>
        <p className="mt-1 text-xs font-medium text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
