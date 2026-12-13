/**
 * PRODUCT STOCK — ADS Wholesaler Admin (/admin/inventory/:productId)
 * Full page for one product: every variation with its own stock, quick
 * +1 / −1 buttons and the full "Adjust stock" sheet.
 */

import { imgUrl } from "@/lib/image-url";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Boxes,
  Layers,
  Loader2,
  Minus,
  PackageX,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice, storeConfig } from "@/config/store";
import { AdminErrorState, AdminTableSkeleton } from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";
import { AdjustSheet, StockBadge } from "@frontend/admin/inventory/StockWidgets";
import {
  adjustStock,
  getProductStock,
  setInventoryTracking,
  type StockItem,
} from "@/lib/admin/inventory-fn";

export const Route = createFileRoute("/admin/inventory_/$productId")({
  head: () => ({ meta: [{ title: "Product stock — ADS Wholesaler Admin" }] }),
  component: ProductStockPage,
});

function ProductStockPage() {
  const { productId } = Route.useParams();
  const qc = useQueryClient();
  const [adjusting, setAdjusting] = React.useState<StockItem | null>(null);
  const [q, setQ] = React.useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "product-stock", productId],
    queryFn: () => getProductStock({ data: { productId } }),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", "product-stock", productId] });
    qc.invalidateQueries({ queryKey: ["admin", "stock"] });
    qc.invalidateQueries({ queryKey: ["admin", "inventory-log"] });
  };

  const tracking = useMutation({
    mutationFn: (track: boolean) => setInventoryTracking({ data: { productId, track } }),
    onSuccess: (_r, track) => {
      toast.success(track ? "Stock tracking turned on." : "Stock tracking turned off.");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Quick +1 / −1 on a single variation
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const quick = useMutation({
    mutationFn: (v: { item: StockItem; delta: 1 | -1 }) =>
      adjustStock({
        data: {
          productId: v.item.productId,
          variantId: v.item.variantId,
          mode: v.delta > 0 ? "add" : "remove",
          quantity: 1,
          reason: v.delta > 0 ? "restock" : "adjustment",
          note: "quick adjust",
        },
      }),
    onMutate: (v) => setBusyKey(v.item.key),
    onSuccess: (r, v) =>
      toast.success(`${v.item.variantLabel ?? v.item.name}: ${r.before ?? 0} → ${r.after}`),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => {
      setBusyKey(null);
      refresh();
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-5">
        <BackLink />
        <AdminTableSkeleton rows={6} cols={5} />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="space-y-5">
        <BackLink />
        <AdminErrorState onRetry={() => refetch()} />
      </div>
    );
  }

  const { product, items, canUpdate, lowStockThreshold } = data;
  const counted = items.filter((i) => i.tracked && i.stockQty !== null);
  const total = counted.reduce((n, i) => n + Math.max(0, i.stockQty ?? 0), 0);
  const out = items.filter((i) => i.status === "out").length;
  const low = items.filter((i) => i.status === "low").length;
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? items.filter((i) => `${i.variantLabel ?? ""} ${i.sku ?? ""}`.toLowerCase().includes(needle))
    : items;

  const stats = [
    { label: "Total in stock", value: product.tracked ? total : "—", icon: Boxes, tone: "" },
    { label: "Variations", value: items.length, icon: Layers, tone: "" },
    {
      label: `Low (≤ ${lowStockThreshold})`,
      value: low,
      icon: AlertTriangle,
      tone: "text-warning",
    },
    { label: "Out of stock", value: out, icon: PackageX, tone: "text-destructive" },
  ];

  return (
    <div className="space-y-5">
      <BackLink />

      {/* Product header */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-4">
        <div className="size-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/40">
          {product.image && (
            <img src={imgUrl(product.image, 120)} alt="" className="size-full object-contain" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold text-foreground">{product.name}</h1>
          <p className="text-sm text-muted-foreground">
            {product.category ?? "No category"} · {product.soldCount} sold
            {!product.isPublished && (
              <Badge variant="outline" className="ml-2 text-[10px]">
                Draft
              </Badge>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canUpdate && (
            <button
              type="button"
              onClick={() => tracking.mutate(!product.tracked)}
              disabled={tracking.isPending}
              className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
            >
              {product.tracked ? "Stop tracking stock" : "Track stock"}
            </button>
          )}
          <Link
            to="/admin/products/$id"
            params={{ id: product.id }}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent"
          >
            <Pencil className="size-3.5" /> Edit product
          </Link>
        </div>
      </div>

      {!product.tracked && (
        <p className="rounded-lg border border-warning/30 bg-warning/10 px-4 py-2.5 text-sm text-foreground">
          Stock isn't tracked for this product, so it never shows as out of stock.
          {canUpdate && " Click “Track stock” to start counting each variation."}
        </p>
      )}

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <s.icon className={cn("size-4 text-muted-foreground", s.tone)} />
            </div>
            <p className={cn("mt-1 text-2xl font-extrabold tabular-nums", s.tone)}>{s.value}</p>
          </div>
        ))}
      </div>

      {items.length > 6 && (
        <div className="relative max-w-xs">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a variation or SKU…"
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      )}

      {/* Variations */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="hidden grid-cols-[2fr_1fr_0.8fr_1.1fr_220px] gap-3 border-b border-border bg-muted/40 px-4 py-2.5 md:grid">
          {[product.hasVariants ? "Variation" : "Product", "SKU", "Price", "In stock", ""].map(
            (h, i) => (
              <span
                key={i}
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {h}
              </span>
            ),
          )}
        </div>
        <div className="divide-y divide-border">
          {shown.map((i) => {
            const busy = busyKey === i.key;
            return (
              <div
                key={i.key}
                className="grid grid-cols-2 items-center gap-2 px-4 py-3 md:grid-cols-[2fr_1fr_0.8fr_1.1fr_220px] md:gap-3"
              >
                <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
                  <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/40">
                    {i.image && (
                      <img
                        src={imgUrl(i.image, 60)}
                        loading="lazy"
                        alt=""
                        className="size-full object-contain"
                      />
                    )}
                  </div>
                  <p className="truncate text-sm font-semibold text-foreground">
                    {i.variantLabel ?? i.name}
                  </p>
                </div>
                <p className="truncate font-mono text-xs text-muted-foreground">{i.sku ?? "—"}</p>
                <p className="text-sm tabular-nums">{formatPrice(i.price, storeConfig)}</p>
                <div className="flex items-center gap-2">
                  {i.tracked && i.stockQty !== null && (
                    <span className="text-lg font-extrabold tabular-nums">{i.stockQty}</span>
                  )}
                  <StockBadge status={i.status} />
                </div>
                {canUpdate ? (
                  <div className="col-span-2 flex items-center justify-end gap-1.5 md:col-span-1">
                    <button
                      type="button"
                      aria-label={`Remove 1 from ${i.variantLabel ?? i.name}`}
                      onClick={() => quick.mutate({ item: i, delta: -1 })}
                      disabled={busy || !i.tracked || (i.stockQty ?? 0) <= 0}
                      className="grid size-8 place-items-center rounded-lg border border-border hover:bg-accent disabled:opacity-30"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Add 1 to ${i.variantLabel ?? i.name}`}
                      onClick={() => quick.mutate({ item: i, delta: 1 })}
                      disabled={busy || !i.tracked}
                      className="grid size-8 place-items-center rounded-lg border border-border hover:bg-accent disabled:opacity-30"
                    >
                      {busy ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Plus className="size-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjusting(i)}
                      className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
                    >
                      <SlidersHorizontal className="size-3" /> Adjust
                    </button>
                  </div>
                ) : (
                  <span />
                )}
              </div>
            );
          })}
          {shown.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No variation matches “{q}”.
            </p>
          )}
        </div>
      </div>

      <AdjustSheet item={adjusting} onClose={() => setAdjusting(null)} />
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/admin/inventory"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" /> Back to inventory
    </Link>
  );
}
