/**
 * INVENTORY — ADS Wholesaler Admin (/admin/inventory)
 * Stock levels at a glance, quick adjustments, and the full movement log.
 */

import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  ChevronRight,
  Download,
  Layers,
  PackageOpen,
  PackageX,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";
import { AdjustSheet, StockBadge } from "@frontend/admin/inventory/StockWidgets";
import {
  getStockOverview,
  listInventoryLogs,
  setInventoryTracking,
  type StockStatus,
} from "@/lib/admin/inventory-fn";

const searchSchema = z.object({
  tab: z.enum(["stock", "log"]).optional(),
  filter: z.enum(["all", "low", "out", "untracked"]).optional(),
});

export const Route = createFileRoute("/admin/inventory")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Inventory — ADS Wholesaler Admin" }] }),
  component: InventoryPage,
});

type Overview = Awaited<ReturnType<typeof getStockOverview>>;
type StockItem = Overview["items"][number];

/** A product row: simple products have one item, products with variants several. */
type StockGroup = {
  productId: string;
  first: StockItem;
  items: StockItem[];
  hasVariants: boolean;
};

const STATUS_RANK: Record<StockStatus, number> = { out: 0, low: 1, in: 2, untracked: 3 };

/** Collapse variant rows into one row per product, keeping the server's sort order. */
function groupByProduct(items: StockItem[]): StockGroup[] {
  const map = new Map<string, StockGroup>();
  for (const i of items) {
    const g = map.get(i.productId);
    if (g) g.items.push(i);
    else
      map.set(i.productId, {
        productId: i.productId,
        first: i,
        items: [i],
        hasVariants: i.variantId !== null,
      });
  }
  return [...map.values()];
}

function groupStatus(g: StockGroup): StockStatus {
  return g.items.reduce<StockStatus>(
    (worst, i) => (STATUS_RANK[i.status] < STATUS_RANK[worst] ? i.status : worst),
    "untracked",
  );
}

function InventoryPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab = search.tab ?? "stock";

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Inventory"
        description="Stock levels, adjustments and stock movement history."
      />
      <div className="flex gap-1 border-b border-border">
        {(
          [
            ["stock", "Stock levels"],
            ["log", "Movement log"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => navigate({ search: { ...search, tab: key } })}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              tab === key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "stock" ? (
        <StockTab
          filter={search.filter ?? "all"}
          setFilter={(f) => navigate({ search: { ...search, filter: f } })}
        />
      ) : (
        <LogTab />
      )}
    </div>
  );
}

// ─── Stock levels ─────────────────────────────────────────────────────────────

function StockTab({
  filter,
  setFilter,
}: {
  filter: "all" | "low" | "out" | "untracked";
  setFilter: (f: "all" | "low" | "out" | "untracked") => void;
}) {
  const qc = useQueryClient();
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [sort, setSort] = React.useState<"stock_asc" | "stock_desc" | "name" | "value">(
    "stock_asc",
  );
  const [adjusting, setAdjusting] = React.useState<StockItem | null>(null);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "stock", debounced, filter, sort],
    queryFn: () => getStockOverview({ data: { search: debounced || undefined, filter, sort } }),
    staleTime: 15_000,
  });

  const tracking = useMutation({
    mutationFn: (v: { productId: string; track: boolean }) => setInventoryTracking({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "stock"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  function exportCsv() {
    if (!data) return;
    const header = ["Product", "Variant", "SKU", "Category", "Price", "Stock", "Status", "Sold"];
    const lines = data.items.map((i) =>
      [
        i.name,
        i.variantLabel ?? "",
        i.sku ?? "",
        i.category ?? "",
        i.price,
        i.tracked ? (i.stockQty ?? "") : "untracked",
        i.status,
        i.soldCount,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" }),
    );
    a.download = `ads-stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const s = data?.summary;
  const cards = [
    {
      key: "all",
      label: "Products / variants",
      value: s?.skus,
      icon: Boxes,
      tone: "text-foreground",
    },
    {
      key: "low",
      label: `Low stock (≤ ${data?.lowStockThreshold ?? 5})`,
      value: s?.low,
      icon: AlertTriangle,
      tone: "text-warning",
    },
    { key: "out", label: "Out of stock", value: s?.out, icon: PackageX, tone: "text-destructive" },
    {
      key: "untracked",
      label: "Not tracked",
      value: s?.untracked,
      icon: PackageOpen,
      tone: "text-muted-foreground",
    },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setFilter(c.key)}
            className={cn(
              "rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent/40",
              filter === c.key ? "border-primary ring-1 ring-primary" : "border-border",
            )}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">{c.label}</p>
              <c.icon className={cn("size-4", c.tone)} />
            </div>
            <p className={cn("mt-1 text-2xl font-extrabold tabular-nums", c.tone)}>
              {c.value ?? "—"}
            </p>
          </button>
        ))}
        <div className="col-span-2 rounded-xl border border-border bg-card p-4 lg:col-span-1">
          <p className="text-xs text-muted-foreground">Stock value (at selling price)</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">
            {s ? formatPrice(Math.round(s.value), storeConfig) : "—"}
          </p>
          <p className="text-xs text-muted-foreground">{s?.units.toLocaleString() ?? "—"} units</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search product or SKU…"
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <ArrowDownUp className="size-3.5" />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="rounded-lg border border-border bg-background px-2 py-2 text-sm text-foreground"
          >
            <option value="stock_asc">Lowest stock first</option>
            <option value="stock_desc">Highest stock first</option>
            <option value="value">Highest stock value</option>
            <option value="name">Name A–Z</option>
          </select>
        </label>
        <button
          type="button"
          onClick={exportCsv}
          className="ml-auto flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent"
        >
          <Download className="size-4" /> Export CSV
        </button>
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="hidden grid-cols-[2.4fr_1fr_0.8fr_1fr_0.8fr_170px] gap-3 border-b border-border bg-muted/40 px-4 py-2.5 md:grid">
          {["Product", "Category", "Price", "In stock", "Sold", ""].map((h) => (
            <span
              key={h}
              className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              {h}
            </span>
          ))}
        </div>
        {isLoading ? (
          <div className="p-4">
            <AdminTableSkeleton rows={8} cols={5} />
          </div>
        ) : !data || data.items.length === 0 ? (
          <AdminEmptyState
            title={filter === "all" ? "No products" : "Nothing here"}
            description={
              filter === "out"
                ? "Every tracked product is in stock."
                : "Try a different filter or search."
            }
            icon={Boxes}
          />
        ) : (
          <div className="divide-y divide-border">
            {groupByProduct(data.items).map((g) => {
              const i = g.first;
              if (!g.hasVariants) {
                return (
                  <div
                    key={i.key}
                    className="grid grid-cols-2 items-center gap-2 px-4 py-2.5 md:grid-cols-[2.4fr_1fr_0.8fr_1fr_0.8fr_170px] md:gap-3"
                  >
                    <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
                      <Thumb src={i.image} />
                      <div className="min-w-0">
                        <Link
                          to="/admin/products/$id"
                          params={{ id: i.productId }}
                          className="block truncate text-sm font-medium text-foreground hover:underline"
                        >
                          {i.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {i.sku ? `SKU ${i.sku}` : "No SKU"}
                          {!i.isPublished && " · Draft"}
                        </p>
                      </div>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{i.category ?? "—"}</p>
                    <p className="text-sm tabular-nums">{formatPrice(i.price, storeConfig)}</p>
                    <div className="flex items-center gap-2">
                      {i.tracked && i.stockQty !== null ? (
                        <span className="text-sm font-bold tabular-nums">{i.stockQty}</span>
                      ) : null}
                      <StockBadge status={i.status} />
                    </div>
                    <p className="text-sm tabular-nums text-muted-foreground">{i.soldCount}</p>
                    <div className="flex items-center justify-end gap-1.5">
                      {data.canUpdate && (
                        <>
                          <button
                            type="button"
                            title={i.tracked ? "Stop tracking stock" : "Track stock"}
                            disabled={tracking.isPending}
                            onClick={() =>
                              tracking.mutate({ productId: i.productId, track: !i.tracked })
                            }
                            className="rounded-lg border border-border px-2 py-1 text-[11px] text-muted-foreground hover:bg-accent"
                          >
                            {i.tracked ? "Untrack" : "Track"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setAdjusting(i)}
                            className="flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
                          >
                            <SlidersHorizontal className="size-3" /> Adjust
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              }

              // Product with variations — one summary row, opens the full page.
              const prices = g.items.map((v) => v.price);
              const min = Math.min(...prices);
              const max = Math.max(...prices);
              const tracked = g.items.filter((v) => v.tracked && v.stockQty !== null);
              const total = tracked.reduce((n, v) => n + Math.max(0, v.stockQty ?? 0), 0);
              const out = g.items.filter((v) => v.status === "out").length;
              const lowCount = g.items.filter((v) => v.status === "low").length;
              return (
                <Link
                  key={g.productId}
                  to="/admin/inventory/$productId"
                  params={{ productId: g.productId }}
                  className="grid grid-cols-2 items-center gap-2 px-4 py-2.5 transition-colors hover:bg-accent/30 md:grid-cols-[2.4fr_1fr_0.8fr_1fr_0.8fr_170px] md:gap-3"
                >
                  <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
                    <Thumb src={i.image} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{i.name}</p>
                      <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                        <Layers className="size-3" />
                        {g.items.length} {g.items.length === 1 ? "variation" : "variations"}
                        {filter !== "all" && " matching"}
                        {out > 0 && <span className="text-destructive">· {out} out</span>}
                        {lowCount > 0 && <span className="text-warning">· {lowCount} low</span>}
                        {!i.isPublished && " · Draft"}
                      </p>
                    </div>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{i.category ?? "—"}</p>
                  <p className="text-sm tabular-nums">
                    {formatPrice(min, storeConfig)}
                    {max !== min && (
                      <span className="text-muted-foreground">
                        {" "}
                        – {formatPrice(max, storeConfig)}
                      </span>
                    )}
                  </p>
                  <div className="flex items-center gap-2">
                    {tracked.length > 0 && (
                      <span className="text-sm font-bold tabular-nums">{total}</span>
                    )}
                    <StockBadge status={groupStatus(g)} />
                  </div>
                  <p className="text-sm tabular-nums text-muted-foreground">{i.soldCount}</p>
                  <div className="flex items-center justify-end">
                    <span className="flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary">
                      Variations <ChevronRight className="size-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <AdjustSheet item={adjusting} onClose={() => setAdjusting(null)} />
    </div>
  );
}

function Thumb({ src }: { src: string | null }) {
  return (
    <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/40">
      {src && (
        <img src={imgUrl(src, 60)} loading="lazy" alt="" className="size-full object-contain" />
      )}
    </div>
  );
}

// ─── Movement log ─────────────────────────────────────────────────────────────

const REASONS = ["all", "sale", "restock", "adjustment", "return", "cancelled"] as const;

function LogTab() {
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [reason, setReason] = React.useState<(typeof REASONS)[number]>("all");
  const LIMIT = 25;
  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "inventory-log", page, debounced, reason],
    queryFn: () =>
      listInventoryLogs({ data: { page, limit: LIMIT, search: debounced || undefined, reason } }),
    staleTime: 15_000,
  });
  const totalPages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search product, SKU or order ID…"
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <select
          value={reason}
          onChange={(e) => {
            setReason(e.target.value as typeof reason);
            setPage(1);
          }}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm capitalize"
        >
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {r === "all" ? "All reasons" : r}
            </option>
          ))}
        </select>
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="hidden grid-cols-[2fr_0.7fr_0.9fr_0.9fr_1.2fr_1.3fr] gap-3 border-b border-border bg-muted/40 px-4 py-2.5 md:grid">
          {["Product", "Change", "Reason", "Before → After", "Reference / By", "Date"].map((h) => (
            <span
              key={h}
              className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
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
            title="No stock movements"
            description="Sales, restocks and adjustments appear here."
            icon={PackageOpen}
          />
        ) : (
          <div className="divide-y divide-border">
            {data.rows.map((log) => (
              <div
                key={log.id}
                className="grid grid-cols-2 items-center gap-2 px-4 py-2.5 md:grid-cols-[2fr_0.7fr_0.9fr_0.9fr_1.2fr_1.3fr] md:gap-3"
              >
                <div className="col-span-2 min-w-0 md:col-span-1">
                  <p className="truncate text-sm font-medium">{log.productName ?? log.productId}</p>
                  <p className="text-xs text-muted-foreground">SKU: {log.productSku ?? "—"}</p>
                </div>
                <span
                  className={cn(
                    "text-sm font-bold tabular-nums",
                    log.changeQty > 0
                      ? "text-success"
                      : log.changeQty < 0
                        ? "text-destructive"
                        : "",
                  )}
                >
                  {log.changeQty > 0 ? "+" : ""}
                  {log.changeQty}
                </span>
                <Badge
                  variant="outline"
                  className="w-fit bg-muted text-[10px] capitalize text-muted-foreground"
                >
                  {log.reason}
                </Badge>
                <p className="text-xs tabular-nums text-muted-foreground">
                  {log.beforeQty ?? "?"} → {log.afterQty ?? "?"}
                </p>
                <div className="min-w-0 text-xs">
                  {/^(LM|FC)-/.test(log.reference ?? "") ? (
                    <Link
                      to="/admin/orders"
                      search={{ page: 1, q: log.reference }}
                      className="text-primary hover:underline"
                    >
                      {log.reference}
                    </Link>
                  ) : (
                    <span className="truncate text-muted-foreground">{log.reference ?? "—"}</span>
                  )}
                  {log.changedBy && (
                    <p className="truncate text-muted-foreground">by {log.changedBy}</p>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {new Date(log.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {page} of {totalPages} · {data?.total} movements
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
    </div>
  );
}
