import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Search, Ticket, Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState, AdminErrorState, AdminTableSkeleton } from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";

const listPromosSchema = z.object({
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  search: z.string().optional(),
});

export const listPromos = createServerFn({ method: "GET" })
  .validator(listPromosSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.view"); // Assuming general admin permission

    const { db } = await import("@/lib/db/client");
    const { vouchers } = await import("@/lib/db/schema/promotions");
    const { eq, or, like, desc, sql, and, isNull } = await import("drizzle-orm");

    const conditions = [isNull(vouchers.deletedAt)];
    if (data.search) {
      conditions.push(
        or(
          like(vouchers.code, `%${data.search}%`),
          like(vouchers.description, `%${data.search}%`)
        )!
      );
    }

    const where = and(...conditions);
    const offset = (data.page - 1) * data.limit;

    const [rows, countRow] = await Promise.all([
      db
        .select()
        .from(vouchers)
        .where(where)
        .orderBy(desc(vouchers.createdAt))
        .limit(data.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)` })
        .from(vouchers)
        .where(where)
        .get(),
    ]);

    return { rows, total: countRow?.count ?? 0, page: data.page, limit: data.limit };
  });

const searchSchema = z.object({
  page: z.coerce.number().default(1),
  q: z.string().optional(),
});

export const Route = createFileRoute("/admin/promo-codes")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Promo Codes — LightMart Admin" }] }),
  component: PromoCodesPage,
});

function PromoCodesPage() {
  const routeSearch = Route.useSearch();
  const navigate = Route.useNavigate();
  const [page, setPage] = React.useState(routeSearch.page ?? 1);
  const [search, setSearch] = React.useState(routeSearch.q ?? "");
  const LIMIT = 20;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "promos", page, search],
    queryFn: () => listPromos({ data: { page, limit: LIMIT, search: search || undefined } }),
    staleTime: 30_000,
  });

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Promo Codes"
        description={`${data?.total ?? 0} active codes`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search code or description..."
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
        <div className="grid grid-cols-[1.5fr_2fr_1fr_1fr_100px] gap-3 px-4 py-2.5 border-b border-border bg-muted/40 items-center">
          {["Code", "Description", "Discount", "Uses", "Status"].map((h) => (
            <span key={h} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              {h}
            </span>
          ))}
        </div>

        {isLoading ? (
          <div className="p-4"><AdminTableSkeleton rows={8} cols={5} /></div>
        ) : !data || data.rows.length === 0 ? (
          <AdminEmptyState
            title="No promo codes found"
            description="Create your first promotion."
            icon={Ticket}
          />
        ) : (
          <div className="divide-y divide-border">
            {data.rows.map((promo) => (
              <div key={promo.id} className="grid grid-cols-[1.5fr_2fr_1fr_1fr_100px] gap-3 px-4 py-3 items-center hover:bg-accent/20 transition-colors">
                <div>
                  <div className="flex items-center gap-2">
                    <Tag className="size-4 text-muted-foreground" />
                    <p className="text-sm font-bold font-mono text-foreground uppercase">{promo.code}</p>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-foreground truncate">{promo.description || "No description"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">
                    {promo.type === "percent" ? `${promo.value}%` : `Rs. ${promo.value}`}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {promo.usesCount} / {promo.maxUses || "∞"}
                  </p>
                </div>
                <div>
                  <Badge variant="outline" className={cn("text-[10px]", promo.isActive ? "bg-success/10 text-success border-success/20" : "bg-muted text-muted-foreground")}>
                    {promo.isActive ? "Active" : "Inactive"}
                  </Badge>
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
