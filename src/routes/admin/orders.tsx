import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Search, Package, Eye, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState, AdminErrorState, AdminTableSkeleton } from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";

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
    // Reusing products.view for now, or assume admin can view
    await requirePermission(admin, "products.view");

    const { db } = await import("@/lib/db/client");
    const { orders } = await import("@/lib/db/schema/commerce");
    const { eq, or, like, desc, sql, and } = await import("drizzle-orm");

    const conditions = [];
    if (data.search) {
      conditions.push(
        or(
          like(orders.id, `%${data.search}%`),
          like(orders.fullName, `%${data.search}%`),
          like(orders.email, `%${data.search}%`),
          like(orders.phone, `%${data.search}%`)
        )!
      );
    }
    if (data.status && data.status !== "all") {
      conditions.push(eq(orders.status, data.status as any));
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
        .select({ count: sql<number>`count(*)` })
        .from(orders)
        .where(where)
        .get(),
    ]);

    return { rows, total: countRow?.count ?? 0, page: data.page, limit: data.limit };
  });

const searchSchema = z.object({
  page: z.coerce.number().default(1),
  q: z.string().optional(),
  status: z.string().optional(),
});

export const Route = createFileRoute("/admin/orders")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Orders — LightMart Admin" }] }),
  component: OrdersPage,
});

function OrdersPage() {
  const routeSearch = Route.useSearch();
  const navigate = Route.useNavigate();
  const [page, setPage] = React.useState(routeSearch.page ?? 1);
  const [search, setSearch] = React.useState(routeSearch.q ?? "");
  const LIMIT = 20;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "orders", page, search, routeSearch.status],
    queryFn: () => listOrders({ data: { page, limit: LIMIT, search: search || undefined, status: routeSearch.status || "all" } }),
    staleTime: 30_000,
  });

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  const getStatusColor = (status: string) => {
    switch (status) {
      case "delivered": return "bg-success/10 text-success border-success/20";
      case "cancelled":
      case "refunded": return "bg-destructive/10 text-destructive border-destructive/20";
      case "shipped": return "bg-info/10 text-info border-info/20";
      case "processing":
      case "confirmed": return "bg-warning/10 text-warning border-warning/20";
      default: return "bg-muted text-muted-foreground border-border";
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Orders"
        description={`${data?.total ?? 0} orders`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-xs">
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

        {["all", "pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "refunded"].map((s) => (
          <button
            key={s}
            onClick={() => navigate({ search: { ...routeSearch, status: s, page: 1 } })}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors capitalize",
              (routeSearch.status ?? "all") === s
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:bg-accent"
            )}
          >
            {s}
          </button>
        ))}
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="grid grid-cols-[1fr_1.5fr_1fr_1fr_100px] gap-3 px-4 py-2.5 border-b border-border bg-muted/40 items-center">
          {["Order", "Customer", "Date", "Status", "Total"].map((h) => (
            <span key={h} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              {h}
            </span>
          ))}
        </div>

        {isLoading ? (
          <div className="p-4"><AdminTableSkeleton rows={8} cols={5} /></div>
        ) : !data || data.rows.length === 0 ? (
          <AdminEmptyState
            title="No orders found"
            description="Adjust your filters or wait for new orders."
            icon={Package}
          />
        ) : (
          <div className="divide-y divide-border">
            {data.rows.map((order) => (
              <div key={order.id} className="grid grid-cols-[1fr_1.5fr_1fr_1fr_100px] gap-3 px-4 py-3 items-center hover:bg-accent/20 transition-colors">
                <div>
                  <p className="text-sm font-medium text-foreground">{order.id}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground truncate">{order.fullName}</p>
                  <p className="text-xs text-muted-foreground truncate">{order.email}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{new Date(order.createdAt).toLocaleDateString()}</p>
                </div>
                <div>
                  <Badge variant="outline" className={cn("text-[10px] capitalize", getStatusColor(order.status))}>
                    {order.status}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-price tabular-nums">
                    {formatPrice(order.orderTotal, storeConfig)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, data?.total ?? 0)} of {data?.total ?? 0}</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => p - 1)} disabled={page === 1} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40">Previous</button>
            <button onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
