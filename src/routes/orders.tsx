import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Package, Search, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { useStoreConfig } from "@/providers/StoreProvider";
import { getSession } from "@/lib/auth-server";
import { listMyOrders, type MyOrderSummary } from "@/lib/my-orders-fn";
import { AccountLayout } from "@/components/account/AccountLayout";
import { StatusPill, REQUEST_BADGE, formatDate } from "@/components/account/order-status";

/**
 * MY ORDERS — ADS Wholesaler (/orders), Daraz-style
 * Tabs: All · To Pay · To Ship · To Receive · To Review, plus search by
 * order ID or product name. Each card opens the order details / tracking page.
 */

const TABS = [
  { key: "all", label: "All" },
  { key: "to_pay", label: "To Pay" },
  { key: "to_ship", label: "To Ship" },
  { key: "to_receive", label: "To Receive" },
  { key: "to_review", label: "To Review" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export const Route = createFileRoute("/orders")({
  validateSearch: (search: Record<string, unknown>): { tab?: TabKey } => {
    const tab = TABS.find((t) => t.key === search["tab"])?.key;
    return tab && tab !== "all" ? { tab } : {};
  },
  head: () => ({
    meta: [{ title: `My Orders — ${storeConfig.name}` }, { name: "robots", content: "noindex" }],
  }),
  beforeLoad: async ({ location }) => {
    const session = await getSession();
    if (!session.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href, tab: "login" } });
    }
  },
  component: MyOrdersPage,
});

function MyOrdersPage() {
  const { tab = "all" } = Route.useSearch();
  const [query, setQuery] = React.useState("");
  const { data = [], isLoading } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => listMyOrders(),
    refetchInterval: 30_000, // pick up status changes made by the store
  });

  const counts = React.useMemo(() => {
    const c: Record<string, number> = {};
    for (const o of data) c[o.tab] = (c[o.tab] ?? 0) + 1;
    return c;
  }, [data]);

  const q = query.trim().toLowerCase();
  const shown = data.filter(
    (o) =>
      (tab === "all" || o.tab === tab) &&
      (!q ||
        o.id.toLowerCase().includes(q) ||
        o.items.some((i) => i.productName.toLowerCase().includes(q)) ||
        storeConfig.name.toLowerCase().includes(q)),
  );

  return (
    <AccountLayout>
      <h1 className="mb-3 text-2xl font-light">{tab === "to_review" ? "My Reviews" : "My Orders"}</h1>

      <nav className="flex gap-1 overflow-x-auto border-b-2 border-border" aria-label="Order status">
        {TABS.map((t) => {
          const active = tab === t.key;
          const n = t.key === "all" ? 0 : (counts[t.key] ?? 0);
          return (
            <Link
              key={t.key}
              to="/orders"
              search={t.key === "all" ? {} : { tab: t.key }}
              className={cn(
                "-mb-0.5 shrink-0 border-b-2 px-5 py-2.5 text-sm transition-colors",
                active
                  ? "border-foreground font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {n > 0 ? `(${n})` : ""}
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 rounded-md bg-card p-3 shadow-sm">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by seller name, order ID or product name"
            className="h-11 w-full rounded-md bg-muted/60 pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
      </div>

      <div className="mt-3 space-y-3">
        {isLoading ? (
          [1, 2].map((n) => <div key={n} className="h-44 animate-pulse rounded-md bg-card" />)
        ) : shown.length === 0 ? (
          <div className="rounded-md bg-card px-6 py-16 text-center shadow-sm">
            <Package className="mx-auto size-10 text-muted-foreground" />
            <p className="mt-3 font-semibold">
              {q ? "No orders match your search" : "There are no orders here yet"}
            </p>
            <Link
              to="/shop"
              search={{}}
              className="mt-5 inline-flex rounded-md bg-primary px-6 py-2.5 text-sm font-bold uppercase text-primary-foreground"
            >
              Continue shopping
            </Link>
          </div>
        ) : (
          shown.map((o) => <OrderCard key={o.id} order={o} />)
        )}
      </div>
    </AccountLayout>
  );
}

function OrderCard({ order }: { order: MyOrderSummary }) {
  const config = useStoreConfig();
  return (
    <article className="overflow-hidden rounded-md bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Store className="size-4 text-muted-foreground" />
          <span className="text-sm font-semibold">{config.name}</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            · Order {order.id} · {formatDate(order.createdAt)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {order.openRequest && (
            <span className="rounded-full bg-warning/15 px-2.5 py-1 text-[11px] font-semibold text-warning">
              {order.openRequest.type === "return" ? "Return" : "Cancellation"}{" "}
              {REQUEST_BADGE[order.openRequest.status]?.toLowerCase()}
            </span>
          )}
          <StatusPill status={order.status} />
        </div>
      </div>

      <Link
        to="/orders/$orderId"
        params={{ orderId: order.id }}
        className="block divide-y divide-border hover:bg-muted/30"
      >
        {order.items.map((i) => (
          <div key={i.id} className="flex gap-4 px-4 py-4 sm:px-6">
            <div className="size-20 shrink-0 overflow-hidden rounded border border-border bg-muted">
              {i.imageUrl ? (
                <img src={imgUrl(i.imageUrl, 100)} alt="" loading="lazy" className="size-full object-contain" />
              ) : (
                <Package className="m-auto mt-6 size-7 text-muted-foreground" />
              )}
            </div>
            <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-[1fr_120px_80px] sm:gap-4">
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm">{i.productName}</p>
                {i.variantLabel && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{i.variantLabel}</p>
                )}
              </div>
              <p className="text-sm">{formatPrice(i.unitPrice, config)}</p>
              <p className="text-sm">
                <span className="text-muted-foreground">Qty:</span> {i.quantity}
              </p>
            </div>
          </div>
        ))}
      </Link>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border px-4 py-3">
        <span className="mr-auto text-xs text-muted-foreground sm:hidden">
          {order.id} · {formatDate(order.createdAt)}
        </span>
        <span className="text-sm">
          Total: <b className="text-primary">{formatPrice(order.orderTotal, config)}</b>
        </span>
        {order.needsReview && (
          <Link
            to="/product/$id"
            params={{ id: order.items[0]?.productId ?? "" }}
            hash="reviews"
            className="rounded-md border border-primary px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5"
          >
            Write a review
          </Link>
        )}
        <Link
          to="/orders/$orderId"
          params={{ orderId: order.id }}
          className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          {order.tab === "to_ship" || order.tab === "to_receive" ? "Track order" : "View details"}
        </Link>
      </div>
    </article>
  );
}
