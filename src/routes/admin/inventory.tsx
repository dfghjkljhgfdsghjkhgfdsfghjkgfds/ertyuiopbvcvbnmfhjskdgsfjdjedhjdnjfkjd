/**
 * INVENTORY — Battery Mandu Admin (/admin/inventory)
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
  Download,
  Loader2,
  Minus,
  PackageOpen,
  PackageX,
  Plus,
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
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  adjustStock,
  getStockOverview,
  listInventoryLogs,
  setInventoryTracking,
} from "@/lib/admin/inventory-fn";

const searchSchema = z.object({
  tab: z.enum(["stock", "log"]).optional(),
  filter: z.enum(["all", "low", "out", "untracked"]).optional(),
});

export const Route = createFileRoute("/admin/inventory")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Inventory — Battery Mandu Admin" }] }),
  component: InventoryPage,
});

type Overview = Awaited<ReturnType<typeof getStockOverview>>;
type StockItem = Overview["items"][number];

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
    a.download = `lightmart-stock-${new Date().toISOString().slice(0, 10)}.csv`;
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
        <div className="hidden grid-cols-[2.4fr_1fr_0.8fr_1fr_0.8fr_150px] gap-3 border-b border-border bg-muted/40 px-4 py-2.5 md:grid">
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
            {data.items.map((i) => (
              <div
                key={i.key}
                className="grid grid-cols-2 items-center gap-2 px-4 py-2.5 md:grid-cols-[2.4fr_1fr_0.8fr_1fr_0.8fr_150px] md:gap-3"
              >
                <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
                  <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/40">
                    {i.image && <img src={imgUrl(i.image, 60)} loading="lazy" alt="" className="size-full object-contain" />}
                  </div>
                  <div className="min-w-0">
                    <Link
                      to="/admin/products/$id"
                      params={{ id: i.productId }}
                      className="block truncate text-sm font-medium text-foreground hover:underline"
                    >
                      {i.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {i.variantLabel ? `${i.variantLabel} · ` : ""}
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
                      {!i.variantId && (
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
                      )}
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
            ))}
          </div>
        )}
      </div>

      <AdjustSheet item={adjusting} onClose={() => setAdjusting(null)} />
    </div>
  );
}

function StockBadge({ status }: { status: StockItem["status"] }) {
  const map = {
    in: ["In stock", "border-success/20 bg-success/10 text-success"],
    low: ["Low", "border-warning/30 bg-warning/10 text-warning"],
    out: ["Out of stock", "border-destructive/20 bg-destructive/10 text-destructive"],
    untracked: ["Not tracked", "bg-muted text-muted-foreground"],
  } as const;
  const [label, cls] = map[status];
  return (
    <Badge variant="outline" className={cn("text-[10px]", cls)}>
      {label}
    </Badge>
  );
}

function AdjustSheet({ item, onClose }: { item: StockItem | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [mode, setMode] = React.useState<"add" | "remove" | "set">("add");
  const [qty, setQty] = React.useState("");
  const [reason, setReason] = React.useState<"restock" | "adjustment" | "return">("restock");
  const [note, setNote] = React.useState("");

  React.useEffect(() => {
    if (item) {
      setMode("add");
      setQty("");
      setReason("restock");
      setNote("");
    }
  }, [item?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = item?.stockQty ?? 0;
  const n = Number(qty);
  const valid = qty.trim() !== "" && Number.isInteger(n) && n >= 0;
  const after = !valid ? null : mode === "set" ? n : mode === "add" ? current + n : current - n;

  const mutation = useMutation({
    mutationFn: () =>
      adjustStock({
        data: {
          productId: item!.productId,
          variantId: item!.variantId,
          mode,
          quantity: n,
          reason,
          note: note || undefined,
        },
      }),
    onSuccess: (r) => {
      toast.success(`Stock updated: ${r.before ?? 0} → ${r.after}`);
      qc.invalidateQueries({ queryKey: ["admin", "stock"] });
      qc.invalidateQueries({ queryKey: ["admin", "inventory-log"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Sheet open={item !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="mb-5">
          <SheetTitle>Adjust stock</SheetTitle>
          <p className="text-sm text-muted-foreground">
            {item?.name}
            {item?.variantLabel ? ` — ${item.variantLabel}` : ""}
          </p>
        </SheetHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && after !== null && after >= 0) mutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="rounded-xl bg-muted/50 p-4 text-center">
            <p className="text-xs text-muted-foreground">Current stock</p>
            <p className="text-3xl font-extrabold tabular-nums">
              {item?.tracked ? current : "Not tracked"}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["add", "Add", Plus],
                ["remove", "Remove", Minus],
                ["set", "Set to", SlidersHorizontal],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setReason(m === "add" ? "restock" : "adjustment");
                }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-sm font-medium",
                  mode === m
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border hover:bg-accent",
                )}
              >
                <Icon className="size-3.5" /> {label}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Quantity</span>
            <input
              type="number"
              min="0"
              step="1"
              autoFocus
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-lg font-semibold outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Reason</span>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as typeof reason)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="restock">Restock / new delivery</option>
              <option value="return">Customer return</option>
              <option value="adjustment">Correction (count, damage, loss)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Note (optional)</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Supplier invoice #1234"
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
          {after !== null && (
            <p className={cn("text-sm", after < 0 ? "text-destructive" : "text-muted-foreground")}>
              {after < 0
                ? `Can't go below zero (only ${current} in stock).`
                : `New stock will be ${after}.`}
            </p>
          )}
          <button
            type="submit"
            disabled={!valid || after === null || after < 0 || mutation.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
            Save adjustment
          </button>
        </form>
      </SheetContent>
    </Sheet>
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
                  {log.reference?.startsWith("LM-") ? (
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
