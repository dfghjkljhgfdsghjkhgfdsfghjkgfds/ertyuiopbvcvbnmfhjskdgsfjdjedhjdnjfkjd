import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Clock3, Package, PackageCheck, Truck } from "lucide-react";
import { formatPrice, storeConfig } from "@/config/store";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";

const getMyOrders = createServerFn({ method: "GET" }).handler(async () => {
  if (process.env["USE_DB"] !== "true") return [];
  const session = await import("@/lib/session.server").then((m) => m.readSession("customer"));
  if (!session) return [];
  const { dbListOrders } = await import("@/lib/db/repositories/orders.repo");
  const result = await dbListOrders({ page: 1, limit: 50, userId: session.sub });
  return result.rows;
});

const steps = [
  { key: "confirmed", label: "Confirmed", icon: Check },
  { key: "processing", label: "Processing", icon: Package },
  { key: "shipped", label: "Shipped", icon: PackageCheck },
  { key: "out_for_delivery", label: "Out for delivery", icon: Truck },
  { key: "delivered", label: "Delivered", icon: Check },
] as const;

const statusLabels: Record<string, string> = {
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

export const Route = createFileRoute("/orders")({
  head: () => ({ meta: [{ title: "My Orders - LightMart" }] }),
  component: MyOrdersPage,
});

function MyOrdersPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { data = [], isLoading } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => getMyOrders(),
    enabled: !!user,
  });

  if (!authLoading && !user)
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Package className="size-8" />
        </div>
        <h1 className="mt-5 text-2xl font-bold">Sign in to see your orders</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Track every order from confirmation to doorstep delivery.
        </p>
        <Link
          to="/auth"
          search={{ tab: "login" }}
          className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
        >
          Sign in
        </Link>
      </main>
    );

  return (
    <main className="min-h-screen bg-muted/30 pb-20">
      <header className="border-b border-border bg-card">
        <div className="mx-auto max-w-5xl px-4 py-7 md:px-6">
          <h1 className="text-2xl font-extrabold md:text-3xl">My Orders</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track, review and manage your purchases.
          </p>
        </div>
      </header>
      <section className="mx-auto max-w-5xl space-y-4 px-4 py-6 md:px-6">
        {isLoading || authLoading ? (
          [1, 2, 3].map((n) => (
            <div key={n} className="h-56 animate-pulse rounded-2xl border border-border bg-card" />
          ))
        ) : data.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
            <Package className="mx-auto size-10 text-muted-foreground" />
            <h2 className="mt-4 text-lg font-bold">No orders yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Your orders will appear here after checkout.
            </p>
            <Link
              to="/shop"
              search={{}}
              className="mt-5 inline-flex rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
            >
              Start shopping
            </Link>
          </div>
        ) : (
          data.map((order) => <OrderCard key={order.id} order={order} />)
        )}
      </section>
    </main>
  );
}

function OrderCard({ order }: { order: Awaited<ReturnType<typeof getMyOrders>>[number] }) {
  const current = steps.findIndex((s) => s.key === order.status);
  const stopped = order.status === "cancelled" || order.status === "refunded";
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-4 md:px-5">
        <div>
          <p className="font-mono text-sm font-bold">{order.id}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Placed {new Date(order.createdAt).toLocaleDateString()}
          </p>
        </div>
        <div className="text-right">
          <span
            className={cn(
              "inline-flex rounded-full px-3 py-1 text-xs font-bold",
              stopped
                ? "bg-destructive/10 text-destructive"
                : order.status === "delivered"
                  ? "bg-success/10 text-success"
                  : "bg-primary/10 text-primary",
            )}
          >
            {statusLabels[order.status] ?? order.status}
          </span>
          <p className="mt-1 text-sm font-bold">{formatPrice(order.orderTotal, storeConfig)}</p>
        </div>
      </div>
      {!stopped && (
        <div className="overflow-x-auto px-4 py-5 md:px-6">
          <div className="flex min-w-[560px] items-start">
            {steps.map((step, index) => {
              const done = current >= index;
              const Icon = step.icon;
              return (
                <div
                  key={step.key}
                  className="relative flex flex-1 flex-col items-center text-center"
                >
                  {index > 0 && (
                    <span
                      className={cn(
                        "absolute right-1/2 top-4 h-0.5 w-full",
                        done ? "bg-primary" : "bg-border",
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      "relative z-10 grid size-8 place-items-center rounded-full border-2 bg-card",
                      done
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    <Icon className="size-3.5" />
                  </span>
                  <span
                    className={cn(
                      "mt-2 text-[11px] font-semibold",
                      done ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="flex items-center justify-between border-t border-border px-4 py-3 md:px-5">
        <p className="text-xs text-muted-foreground">
          {order.items.length} item{order.items.length === 1 ? "" : "s"}
        </p>
        <Link
          to="/order-confirmation/$orderId"
          params={{ orderId: order.id }}
          className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
        >
          View details <ChevronRight className="size-3.5" />
        </Link>
      </div>
    </article>
  );
}
