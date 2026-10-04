import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Search, PackageOpen } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";

const listInventoryLogsSchema = z.object({
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  search: z.string().optional(),
});

export const listInventoryLogs = createServerFn({ method: "GET" })
  .validator(listInventoryLogsSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.view");

    const { db } = await import("@/lib/db/client");
    const { inventoryLogs } = await import("@/lib/db/schema/commerce");
    const { products } = await import("@/lib/db/schema/catalog");
    const { eq, desc, sql, or, like, and } = await import("drizzle-orm");

    let where;
    if (data.search) {
      where = or(like(products.name, `%${data.search}%`), like(products.sku, `%${data.search}%`));
    }

    const offset = (data.page - 1) * data.limit;

    const query = db
      .select({
        id: inventoryLogs.id,
        changeQty: inventoryLogs.changeQty,
        reason: inventoryLogs.reason,
        reference: inventoryLogs.reference,
        beforeQty: inventoryLogs.beforeQty,
        afterQty: inventoryLogs.afterQty,
        createdAt: inventoryLogs.createdAt,
        productName: products.name,
        productSku: products.sku,
      })
      .from(inventoryLogs)
      .leftJoin(products, eq(inventoryLogs.productId, products.id));

    const [rows, countRow] = await Promise.all([
      (where ? query.where(where) : query)
        .orderBy(desc(inventoryLogs.createdAt))
        .limit(data.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)` })
        .from(inventoryLogs)
        .leftJoin(products, eq(inventoryLogs.productId, products.id))
        .where(where)
        .get(),
    ]);

    return { rows, total: countRow?.count ?? 0, page: data.page, limit: data.limit };
  });

const searchSchema = z.object({
  page: z.coerce.number().default(1),
  q: z.string().optional(),
});

export const Route = createFileRoute("/admin/inventory")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Inventory — LightMart Admin" }] }),
  component: InventoryPage,
});

function InventoryPage() {
  const routeSearch = Route.useSearch();
  const [page, setPage] = React.useState(routeSearch.page ?? 1);
  const [search, setSearch] = React.useState(routeSearch.q ?? "");
  const LIMIT = 20;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "inventoryLogs", page, search],
    queryFn: () => listInventoryLogs({ data: { page, limit: LIMIT, search: search || undefined } }),
    staleTime: 30_000,
  });

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Inventory Logs"
        description="Track stock movements and adjustments."
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search product or SKU..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1.5fr] gap-3 px-4 py-2.5 border-b border-border bg-muted/40 items-center">
          {["Product", "Adjustment", "Reason", "Stock Before/After", "Date"].map((h) => (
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
            title="No inventory logs found"
            description="Stock changes will appear here."
            icon={PackageOpen}
          />
        ) : (
          <div className="divide-y divide-border">
            {data.rows.map((log) => (
              <div
                key={log.id}
                className="grid grid-cols-[2fr_1fr_1fr_1fr_1.5fr] gap-3 px-4 py-3 items-center hover:bg-accent/20 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-foreground truncate">
                    {log.productName || "Unknown Product"}
                  </p>
                  <p className="text-xs text-muted-foreground">SKU: {log.productSku || "N/A"}</p>
                </div>
                <div>
                  <span
                    className={`text-sm font-bold ${log.changeQty > 0 ? "text-success" : log.changeQty < 0 ? "text-destructive" : ""}`}
                  >
                    {log.changeQty > 0 ? "+" : ""}
                    {log.changeQty}
                  </span>
                </div>
                <div>
                  <Badge
                    variant="outline"
                    className="text-[10px] capitalize bg-muted text-muted-foreground"
                  >
                    {log.reason}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    {log.beforeQty !== null ? log.beforeQty : "?"} →{" "}
                    {log.afterQty !== null ? log.afterQty : "?"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString()}
                  </p>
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
    </div>
  );
}
