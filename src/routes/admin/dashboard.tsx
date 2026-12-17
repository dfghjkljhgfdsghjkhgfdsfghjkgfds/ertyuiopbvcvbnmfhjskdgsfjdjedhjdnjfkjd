/**
 * ADMIN DASHBOARD — ADS Wholesaler (/admin/dashboard)
 * All metrics come from real DB queries via getDashboardData server function.
 * No hardcoded statistics anywhere in this file.
 */

import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  ShoppingCart,
  DollarSign,
  Users,
  Package,
  Star,
  Ticket,
  Clock,
  CheckCircle,
  XCircle,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { getDashboardData, DATE_PRESETS, type DatePreset } from "@/lib/admin/dashboard";
import { StatsCard } from "@/components/admin/shared/StatsCard";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { storeConfig, formatPrice } from "@/config/store";
import { cn } from "@/lib/utils";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

// ─── Route ────────────────────────────────────────────────────────────────────

const searchSchema = z.object({
  preset: z.enum(DATE_PRESETS).optional().default("30d"),
  customFrom: z.string().optional(),
  customTo: z.string().optional(),
});

export const Route = createFileRoute("/admin/dashboard")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Dashboard — ADS Wholesaler Admin" }] }),
  component: DashboardPage,
});

// ─── Date preset labels ───────────────────────────────────────────────────────

const PRESET_LABELS: Record<DatePreset, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "This month",
  custom: "Custom range",
};

const PIE_COLORS = [
  "#6366f1",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#10b981",
];

// ─── Page ─────────────────────────────────────────────────────────────────────

function DashboardPage() {
  const search = Route.useSearch();
  const [preset, setPreset] = React.useState<DatePreset>(search.preset ?? "30d");
  const navigate = Route.useNavigate();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "dashboard", preset],
    queryFn: () => getDashboardData({ data: { preset } }),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  function handlePreset(p: DatePreset) {
    setPreset(p);
    navigate({ search: { preset: p } });
  }

  const d = data?.dashboard;
  const np = (n: number) => formatPrice(n, storeConfig);

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminPageHeader
        title="Dashboard"
        description="Real-time overview of your store performance."
        action={
          <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 scrollbar-hide sm:mx-0 sm:flex-wrap sm:justify-end sm:overflow-visible sm:px-0 sm:pb-0">
            {DATE_PRESETS.filter((p) => p !== "custom").map((p) => (
              <button
                key={p}
                onClick={() => handlePreset(p)}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  preset === p
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {PRESET_LABELS[p]}
              </button>
            ))}
          </div>
        }
      />

      {isError && (
        <AdminErrorState
          title="Failed to load dashboard"
          description="Could not fetch dashboard data. Please try again."
          onRetry={() => refetch()}
        />
      )}

      {/* ── Needs attention + quick actions ──────────────────────────────── */}
      <section className="grid gap-3 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4 lg:col-span-2">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Needs your attention
          </h2>
          {isLoading || !d ? (
            <Skeleton className="h-16 w-full rounded-lg" />
          ) : (
            (() => {
              const items = [
                {
                  n: d.orderKPIs.pending + d.orderKPIs.paymentPending,
                  label: "orders waiting to be confirmed",
                  href: "/admin/orders",
                  tone: "text-warning",
                },
                {
                  n: d.productKPIs.outOfStock,
                  label: "products out of stock",
                  href: "/admin/inventory",
                  tone: "text-destructive",
                },
                {
                  n: d.productKPIs.lowStock,
                  label: "products running low",
                  href: "/admin/inventory",
                  tone: "text-warning",
                },
                {
                  n: d.reviewKPIs.pending,
                  label: "reviews to moderate",
                  href: "/admin/reviews",
                  tone: "text-primary",
                },
              ].filter((i) => i.n > 0);
              if (items.length === 0)
                return (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle className="size-4 text-success" /> You're all caught up.
                  </p>
                );
              return (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {items.map((i) => (
                    <li key={i.label}>
                      <Link
                        to={i.href as "/admin"}
                        className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 transition-colors hover:bg-accent"
                      >
                        <span className={cn("text-xl font-bold tabular-nums", i.tone)}>{i.n}</span>
                        <span className="text-sm text-foreground">{i.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              );
            })()
          )}
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Quick actions
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Add product", href: "/admin/products" },
              { label: "View orders", href: "/admin/orders" },
              { label: "Update stock", href: "/admin/inventory" },
              { label: "New promo", href: "/admin/promo-codes" },
            ].map((a) => (
              <Link
                key={a.label}
                to={a.href as "/admin"}
                className="rounded-lg border border-border px-3 py-2 text-center text-sm font-medium text-foreground transition-colors hover:bg-accent"
              >
                {a.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Sales KPIs ───────────────────────────────────────────────────── */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
          Sales — {PRESET_LABELS[preset]}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatsCard
            title="Total Sales (All Time)"
            value={d ? np(d.salesKPIs.totalSales) : "—"}
            icon={DollarSign}
            colorClass="text-success"
            isLoading={isLoading}
          />
          <StatsCard
            title={`Sales (${PRESET_LABELS[preset]})`}
            value={d ? np(d.salesKPIs.rangeSales) : "—"}
            icon={TrendingUp}
            colorClass="text-primary"
            isLoading={isLoading}
          />
          <StatsCard
            title="Total Orders"
            value={d ? d.orderKPIs.total : "—"}
            icon={ShoppingCart}
            description={d ? `${d.orderKPIs.rangeTotal} in period` : undefined}
            colorClass="text-brand"
            isLoading={isLoading}
          />
          <StatsCard
            title="Active Promo Codes"
            value={d ? d.promoKPIs.activePromos : "—"}
            icon={Ticket}
            colorClass="text-warning"
            isLoading={isLoading}
          />
        </div>
      </section>

      {/* ── Order status KPIs ────────────────────────────────────────────── */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
          Orders by Status
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatsCard
            title="Pending"
            value={d ? d.orderKPIs.pending + d.orderKPIs.paymentPending : "—"}
            icon={Clock}
            colorClass="text-warning"
            isLoading={isLoading}
          />
          <StatsCard
            title="Processing / Confirmed"
            value={d ? d.orderKPIs.confirmed + d.orderKPIs.processing : "—"}
            icon={Package}
            colorClass="text-primary"
            isLoading={isLoading}
          />
          <StatsCard
            title="Completed (Delivered)"
            value={d ? d.orderKPIs.delivered : "—"}
            icon={CheckCircle}
            colorClass="text-success"
            isLoading={isLoading}
          />
          <StatsCard
            title="Cancelled / Refunded"
            value={d ? d.orderKPIs.cancelled + d.orderKPIs.refunded : "—"}
            icon={XCircle}
            colorClass="text-destructive"
            isLoading={isLoading}
          />
        </div>
      </section>

      {/* ── Customer & Product KPIs ──────────────────────────────────────── */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
          Customers & Catalog
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatsCard
            title="Total Customers"
            value={d ? d.customerKPIs.total : "—"}
            icon={Users}
            description={d ? `${d.customerKPIs.new} new in period` : undefined}
            colorClass="text-primary"
            isLoading={isLoading}
          />
          <StatsCard
            title="Total Products"
            value={d ? d.productKPIs.total : "—"}
            icon={Package}
            description={d ? `${d.productKPIs.published} published` : undefined}
            colorClass="text-brand"
            isLoading={isLoading}
          />
          <StatsCard
            title="Low Stock"
            value={d ? d.productKPIs.lowStock : "—"}
            icon={AlertTriangle}
            colorClass="text-warning"
            isLoading={isLoading}
          />
          <StatsCard
            title="Out of Stock"
            value={d ? d.productKPIs.outOfStock : "—"}
            icon={AlertTriangle}
            colorClass="text-destructive"
            isLoading={isLoading}
          />
        </div>
      </section>

      {/* ── Review KPIs ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatsCard
          title="Total Reviews"
          value={d ? d.reviewKPIs.total : "—"}
          icon={Star}
          colorClass="text-star"
          isLoading={isLoading}
        />
        <StatsCard
          title="Pending Moderation"
          value={d ? d.reviewKPIs.pending : "—"}
          icon={Clock}
          colorClass="text-warning"
          isLoading={isLoading}
        />
        <StatsCard
          title="New Customers (Period)"
          value={d ? d.customerKPIs.new : "—"}
          icon={Users}
          colorClass="text-success"
          isLoading={isLoading}
        />
      </div>

      {/* ── Charts row ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Sales over time */}
        <div className="lg:col-span-2 rounded-xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold text-foreground mb-4">Sales Over Time</h3>
          {isLoading ? (
            <Skeleton className="h-52 w-full rounded-lg" />
          ) : !d || d.salesOverTime.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">
              No sales data for this period.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={d.salesOverTime} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--color-card)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(val: number) => [np(val), "Sales"]}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fill="url(#salesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Order status donut */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold text-foreground mb-4">Order Status Distribution</h3>
          {isLoading ? (
            <Skeleton className="h-52 w-full rounded-lg" />
          ) : !d || d.orderStatusDistribution.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">
              No orders yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={d.orderStatusDistribution}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={70}
                  innerRadius={40}
                >
                  {d.orderStatusDistribution.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "var(--color-card)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend iconType="circle" iconSize={8} style={{ fontSize: "11px" }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Tables row ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent orders */}
        <SectionCard title="Recent Orders" href="/admin/orders">
          {isLoading ? (
            <TableSkeleton />
          ) : !d || d.recentOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No orders yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {d.recentOrders.slice(0, 8).map((order) => (
                <div key={order.id} className="flex items-center justify-between py-2.5 gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-mono font-medium text-foreground truncate">
                      {order.id}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{order.fullName}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <OrderStatusBadge status={order.status} />
                    <span className="text-sm font-semibold text-foreground tabular-nums">
                      {np(order.orderTotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Top selling products */}
        <SectionCard title="Top Selling Products" href="/admin/products">
          {isLoading ? (
            <TableSkeleton />
          ) : !d || d.topProducts.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No sales data yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {d.topProducts.map((p, i) => (
                <div key={p.productId} className="flex items-center gap-3 py-2.5">
                  <span className="text-xs font-bold text-muted-foreground w-5 shrink-0">
                    #{i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground truncate">{p.productName}</p>
                    <p className="text-xs text-muted-foreground">{p.totalQty} units sold</p>
                  </div>
                  <span className="text-sm font-semibold text-foreground tabular-nums shrink-0">
                    {np(p.totalRevenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Low stock products */}
        <SectionCard title="Low Stock Alert" href="/admin/inventory">
          {isLoading ? (
            <TableSkeleton />
          ) : !d || d.lowStockProducts.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              All products are sufficiently stocked.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {d.lowStockProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5 gap-3">
                  <p className="text-sm font-medium text-foreground truncate min-w-0">{p.name}</p>
                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 tabular-nums font-semibold",
                      (p.stockQty ?? 0) === 0
                        ? "border-destructive/40 bg-destructive/8 text-destructive"
                        : "border-warning/40 bg-warning/8 text-warning",
                    )}
                  >
                    {p.stockQty ?? 0} left
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Reviews awaiting moderation */}
        <SectionCard title="Reviews Awaiting Moderation" href="/admin/reviews">
          {isLoading ? (
            <TableSkeleton />
          ) : !d || d.pendingReviews.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No reviews pending moderation.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {d.pendingReviews.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2.5 gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{r.reviewerName}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {r.title ?? r.body?.slice(0, 60) ?? "No content"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {"★".repeat(r.rating)}
                    <span className="text-xs text-muted-foreground">({r.rating}/5)</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* ── Recent customers ──────────────────────────────────────────────── */}
      <SectionCard title="Recent Users" href="/admin/users">
        {isLoading ? (
          <TableSkeleton />
        ) : !d || d.recentCustomers.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No customers yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {d.recentCustomers.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-2.5 rounded-lg border border-border p-2.5"
              >
                <div className="size-8 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                  <span className="text-xs font-bold text-primary">
                    {c.name.slice(0, 1).toUpperCase()}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{c.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{c.email}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionCard({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <Link to={href as "/admin"} className="text-xs font-medium text-primary hover:underline">
          View all →
        </Link>
      </div>
      {children}
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="space-y-2 py-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-3">
          <div className="flex-1 space-y-1">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function OrderStatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; className: string }> = {
    pending: { label: "Pending", className: "border-warning/40 bg-warning/8 text-warning" },
    payment_pending: {
      label: "Pay. Pending",
      className: "border-warning/40 bg-warning/8 text-warning",
    },
    confirmed: { label: "Confirmed", className: "border-primary/40 bg-primary/8 text-primary" },
    processing: { label: "Processing", className: "border-primary/40 bg-primary/8 text-primary" },
    shipped: { label: "Shipped", className: "border-brand/40 bg-brand/8 text-brand-foreground" },
    delivered: { label: "Delivered", className: "border-success/40 bg-success/8 text-success" },
    cancelled: {
      label: "Cancelled",
      className: "border-destructive/40 bg-destructive/8 text-destructive",
    },
    refunded: {
      label: "Refunded",
      className: "border-destructive/40 bg-destructive/8 text-destructive",
    },
  };
  const c = config[status] ?? { label: status, className: "" };
  return (
    <Badge variant="outline" className={cn("text-[10px] font-semibold px-1.5", c.className)}>
      {c.label}
    </Badge>
  );
}
