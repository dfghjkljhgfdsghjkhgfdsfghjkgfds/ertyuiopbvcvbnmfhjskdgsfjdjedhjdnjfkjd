import { imgUrl } from "@/lib/image-url";
/**
 * USERS — ADS Wholesaler Admin (/admin/users)
 * Every shopper account created through sign-up, with full profile detail:
 * contact info, addresses, orders, spend, logins, promo usage and reviews.
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BadgeCheck, Download, Eye, Mail, MapPin, Phone, Search, Users } from "lucide-react";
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

// ─── Server functions ─────────────────────────────────────────────────────────

const listSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(500).default(20),
  search: z.string().max(100).optional(),
  status: z.enum(["all", "active", "inactive", "pending"]).default("all"),
  sort: z.enum(["newest", "oldest", "spent", "orders", "last_login"]).default("newest"),
});

export const listUsers = createServerFn({ method: "GET" })
  .validator(listSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "customers.view");

    const { db } = await import("@/lib/db/client");
    const { users } = await import("@/lib/db/schema/users");
    const { orders } = await import("@/lib/db/schema/commerce");
    const { auditLogs } = await import("@/lib/db/schema/store");
    const { and, eq, or, ilike, isNull, desc, asc, sql } = await import("drizzle-orm");

    const conds = [eq(users.role, "customer"), isNull(users.deletedAt)];
    if (data.status === "pending") conds.push(eq(users.businessStatus, "pending"));
    else if (data.status !== "all") conds.push(eq(users.isActive, data.status === "active"));
    if (data.search) {
      const q = `%${data.search}%`;
      conds.push(or(ilike(users.name, q), ilike(users.email, q), ilike(users.phone, q))!);
    }
    const where = and(...conds);

    // Aggregates as correlated subqueries so pagination stays on users only.
    const orderCount = sql<number>`(select count(*)::int from ${orders} o where o.user_id = "users"."id" and o.deleted_at is null)`;
    const totalSpent = sql<number>`(select coalesce(sum(o.order_total), 0)::float from ${orders} o where o.user_id = "users"."id" and o.deleted_at is null and o.status not in ('cancelled','refunded'))`;
    const lastOrderAt = sql<
      string | null
    >`(select max(o.created_at) from ${orders} o where o.user_id = "users"."id")`;
    const lastLoginAt = sql<
      string | null
    >`(select max(a.created_at) from ${auditLogs} a where a.user_id = "users"."id" and a.action = 'login')`;

    const orderBy = {
      newest: [desc(users.createdAt)],
      oldest: [asc(users.createdAt)],
      spent: [desc(totalSpent), desc(users.createdAt)],
      orders: [desc(orderCount), desc(users.createdAt)],
      last_login: [sql`${lastLoginAt} desc nulls last`],
    }[data.sort];

    const [rows, countRow, stats] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          avatarUrl: users.avatarUrl,
          phone: users.phone,
          isActive: users.isActive,
          businessName: users.businessName,
          businessStatus: users.businessStatus,
          taxExempt: users.taxExempt,
          createdAt: users.createdAt,
          orderCount,
          totalSpent,
          lastOrderAt,
          lastLoginAt,
        })
        .from(users)
        .where(where)
        .orderBy(...orderBy)
        .limit(data.limit)
        .offset((data.page - 1) * data.limit),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(users)
        .where(where)
        .then((r) => r[0]),
      db
        .select({
          total: sql<number>`count(*)::int`,
          active: sql<number>`count(*) filter (where ${users.isActive})::int`,
          pending: sql<number>`count(*) filter (where ${users.businessStatus} = 'pending')::int`,
          new30: sql<number>`count(*) filter (where ${users.createdAt} >= ${new Date(Date.now() - 30 * 864e5).toISOString()})::int`,
        })
        .from(users)
        .where(and(eq(users.role, "customer"), isNull(users.deletedAt)))
        .then((r) => r[0]),
    ]);

    return {
      rows,
      total: countRow?.n ?? 0,
      stats: stats ?? { total: 0, active: 0, new30: 0, pending: 0 },
      canUpdate: admin.permissions.includes("customers.update"),
    };
  });

/** Approve / reject a wholesale account, or mark it tax exempt. */
export const setBusinessAccount = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().min(1).max(80),
      businessStatus: z.enum(["pending", "approved", "rejected"]).optional(),
      taxExempt: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "customers.update");
    const { db } = await import("@/lib/db/client");
    const { users } = await import("@/lib/db/schema/users");
    const { eq } = await import("drizzle-orm");
    const [before] = await db
      .select({ email: users.email, name: users.name, businessStatus: users.businessStatus, taxExempt: users.taxExempt })
      .from(users)
      .where(eq(users.id, data.id));
    if (!before) throw new Error("User not found");
    const patch: { businessStatus?: "pending" | "approved" | "rejected"; taxExempt?: boolean; updatedAt: string } = {
      updatedAt: new Date().toISOString(),
    };
    if (data.businessStatus) patch.businessStatus = data.businessStatus;
    if (data.taxExempt !== undefined) patch.taxExempt = data.taxExempt;
    await db.update(users).set(patch).where(eq(users.id, data.id));

    const { clearPriceGateCache } = await import("@/lib/price-gate.server");
    clearPriceGateCache(data.id);
    const { invalidateCache } = await import("@/lib/server-cache");
    invalidateCache(`user:${data.id}`);

    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "update",
      resource: "business_account",
      resourceId: data.id,
      oldValue: { businessStatus: before.businessStatus, taxExempt: before.taxExempt },
      newValue: { businessStatus: data.businessStatus, taxExempt: data.taxExempt },
    });

    // Let the customer know they can order now (skipped when email isn't set up).
    if (data.businessStatus === "approved" && before.businessStatus !== "approved") {
      try {
        const { getMailTransporter, mailFrom } = await import("@/lib/mailer.server");
        const t = getMailTransporter();
        if (t) {
          const { getServerStoreConfig } = await import("@/lib/orders");
          const config = await getServerStoreConfig();
          await t.sendMail({
            from: mailFrom(config.name),
            to: before.email,
            subject: `Your ${config.name} business account is approved`,
            text: `Hi ${before.name},\n\nGood news — your business account has been approved. Sign in to see wholesale prices and place your first order.\n\n— ${config.name}`,
          });
        }
      } catch (err) {
        console.error("[setBusinessAccount] approval email", err);
      }
    }
    return { success: true };
  });

export const getUserDetail = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "customers.view");

    const { db } = await import("@/lib/db/client");
    const { users } = await import("@/lib/db/schema/users");
    const { orders, customerAddresses } = await import("@/lib/db/schema/commerce");
    const { auditLogs } = await import("@/lib/db/schema/store");
    const { voucherUses, vouchers } = await import("@/lib/db/schema/promotions");
    const { reviews } = await import("@/lib/db/schema/reviews");
    const { products } = await import("@/lib/db/schema/catalog");
    const { and, eq, isNull, desc, inArray } = await import("drizzle-orm");

    const user = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
        isActive: users.isActive,
        businessName: users.businessName,
        businessType: users.businessType,
        taxId: users.taxId,
        businessStatus: users.businessStatus,
        taxExempt: users.taxExempt,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.id, id))
      .then((r) => r[0]);
    if (!user) throw new Error("User not found");

    const [orderRows, addresses, logins, promos, reviewRows] = await Promise.all([
      db
        .select({
          id: orders.id,
          status: orders.status,
          orderTotal: orders.orderTotal,
          paymentMethod: orders.paymentMethod,
          createdAt: orders.createdAt,
          fullName: orders.fullName,
          phone: orders.phone,
          address: orders.address,
          apartment: orders.apartment,
          city: orders.city,
          state: orders.state,
          postalCode: orders.postalCode,
          country: orders.country,
        })
        .from(orders)
        .where(and(eq(orders.userId, id), isNull(orders.deletedAt)))
        .orderBy(desc(orders.createdAt)),
      db
        .select()
        .from(customerAddresses)
        .where(and(eq(customerAddresses.userId, id), isNull(customerAddresses.deletedAt))),
      db
        .select({
          action: auditLogs.action,
          ipAddress: auditLogs.ipAddress,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.userId, id),
            inArray(auditLogs.action, ["login", "logout", "create", "update"]),
          ),
        )
        .orderBy(desc(auditLogs.createdAt))
        .limit(15),
      db
        .select({
          code: vouchers.code,
          amount: voucherUses.amount,
          orderId: voucherUses.orderId,
          usedAt: voucherUses.usedAt,
        })
        .from(voucherUses)
        .innerJoin(vouchers, eq(voucherUses.voucherId, vouchers.id))
        .where(eq(voucherUses.userId, id))
        .orderBy(desc(voucherUses.usedAt)),
      db
        .select({
          id: reviews.id,
          rating: reviews.rating,
          title: reviews.title,
          status: reviews.status,
          productName: products.name,
          createdAt: reviews.createdAt,
        })
        .from(reviews)
        .leftJoin(products, eq(reviews.productId, products.id))
        .where(and(eq(reviews.userId, id), isNull(reviews.deletedAt)))
        .orderBy(desc(reviews.createdAt)),
    ]);

    const counted = orderRows.filter((o) => o.status !== "cancelled" && o.status !== "refunded");
    const totalSpent = counted.reduce((s, o) => s + o.orderTotal, 0);
    return {
      user,
      orders: orderRows,
      addresses,
      lastShipping: orderRows[0] ?? null,
      activity: logins,
      promos,
      reviews: reviewRows,
      summary: {
        orderCount: orderRows.length,
        totalSpent,
        averageOrder: counted.length ? totalSpent / counted.length : 0,
        lastLoginAt: logins.find((l) => l.action === "login")?.createdAt ?? null,
      },
      canUpdate: admin.permissions.includes("customers.update"),
    };
  });

export const setUserActive = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), isActive: z.boolean() }))
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "customers.update");
    const { dbGetUserById, dbUpdateUser, dbDeleteAllRefreshTokensForUser } =
      await import("@/lib/db/repositories/users.repo");
    const target = await dbGetUserById(data.id);
    if (!target || target.role !== "customer") throw new Error("User not found.");
    await dbUpdateUser(data.id, { isActive: data.isActive });
    // Sign a deactivated user out of every device.
    if (!data.isActive) await dbDeleteAllRefreshTokensForUser(data.id);
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await writeAuditLog({
      userId: admin.id,
      action: "status_change",
      resource: "users",
      resourceId: data.id,
      newValue: { isActive: data.isActive },
    });
    return { success: true };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

const searchSchema = z.object({
  page: z.coerce.number().default(1),
  q: z.string().optional(),
});

export const Route = createFileRoute("/admin/users")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Users — ADS Wholesaler Admin" }] }),
  component: UsersPage,
});

type Filters = z.infer<typeof listSchema>;

function UsersPage() {
  const routeSearch = Route.useSearch();
  const [filters, setFilters] = React.useState<Filters>({
    page: routeSearch.page ?? 1,
    limit: 20,
    search: routeSearch.q ?? "",
    status: "all",
    sort: "newest",
  });
  const [search, setSearch] = React.useState(filters.search ?? "");
  const [viewId, setViewId] = React.useState<string | null>(null);

  // Debounce the search box so each keystroke doesn't hit the server.
  React.useEffect(() => {
    const t = setTimeout(() => setFilters((f) => ({ ...f, search, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "users", filters],
    queryFn: () => listUsers({ data: { ...filters, search: filters.search || undefined } }),
    staleTime: 15_000,
  });
  const totalPages = data ? Math.max(1, Math.ceil(data.total / filters.limit)) : 1;

  async function exportCsv() {
    const all = await listUsers({
      data: { ...filters, page: 1, limit: 500, search: filters.search || undefined },
    });
    const header = [
      "Name",
      "Email",
      "Phone",
      "Joined",
      "Last login",
      "Orders",
      "Total spent",
      "Status",
    ];
    const lines = all.rows.map((u) =>
      [
        u.name,
        u.email,
        u.phone ?? "",
        u.createdAt,
        u.lastLoginAt ?? "",
        u.orderCount,
        u.totalSpent,
        u.isActive ? "Active" : "Inactive",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ads-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Users"
        description="Everyone who has signed up on the store."
        action={
          <button
            onClick={() => exportCsv().catch(() => toast.error("Export failed."))}
            className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
          >
            <Download className="size-4" /> Export CSV
          </button>
        }
      />

      {(data?.stats.pending ?? 0) > 0 && filters.status !== "pending" && (
        <button
          type="button"
          onClick={() => setFilters((f) => ({ ...f, page: 1, status: "pending" }))}
          className="mb-4 flex w-full items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-left text-sm text-amber-900 hover:bg-amber-100"
        >
          <BadgeCheck className="size-4 shrink-0" />
          <span>
            <b>{data?.stats.pending}</b> business {data?.stats.pending === 1 ? "account is" : "accounts are"} waiting for
            approval. They can&apos;t see prices or order until you approve them.
          </span>
          <span className="ml-auto font-semibold underline">Review</span>
        </button>
      )}

      <div className="grid grid-cols-3 gap-3">
        {[
          ["Total users", data?.stats.total],
          ["Active", data?.stats.active],
          ["Joined last 30 days", data?.stats.new30],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">{value ?? "—"}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search name, email, phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <select
          value={filters.status}
          onChange={(e) =>
            setFilters((f) => ({ ...f, page: 1, status: e.target.value as Filters["status"] }))
          }
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
          <option value="pending">
            Pending approval{data?.stats.pending ? ` (${data.stats.pending})` : ""}
          </option>
        </select>
        <select
          value={filters.sort}
          onChange={(e) =>
            setFilters((f) => ({ ...f, page: 1, sort: e.target.value as Filters["sort"] }))
          }
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="last_login">Recently active</option>
          <option value="spent">Top spenders</option>
          <option value="orders">Most orders</option>
        </select>
      </div>

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="hidden grid-cols-[2fr_1fr_1fr_0.7fr_1fr_90px_40px] gap-3 border-b border-border bg-muted/40 px-4 py-2.5 lg:grid">
          {["User", "Joined", "Last login", "Orders", "Spent", "Status", ""].map((h) => (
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
            title="No users yet"
            description="Accounts appear here as soon as someone signs up on the store."
            icon={Users}
          />
        ) : (
          <div className="divide-y divide-border">
            {data.rows.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => setViewId(u.id)}
                className="grid w-full grid-cols-2 items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-accent/30 lg:grid-cols-[2fr_1fr_1fr_0.7fr_1fr_90px_40px] lg:gap-3"
              >
                <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                  <UserAvatar name={u.name} src={u.avatarUrl} className="size-9 text-sm" />
                  <div className="min-w-0">
                    <p className="flex min-w-0 items-center gap-1.5 truncate text-sm font-medium text-foreground">
                      <span className="truncate">{u.name}</span>
                      <BusinessBadge status={u.businessStatus} />
                    </p>
                    {u.businessName && <p className="truncate text-xs font-medium text-foreground/80">{u.businessName}</p>}
                    <p className="truncate text-xs text-muted-foreground">
                      {u.email}
                      {u.phone ? ` · ${u.phone}` : ""}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">{formatDate(u.createdAt)}</p>
                <p className="text-xs text-muted-foreground">
                  {u.lastLoginAt ? timeAgo(u.lastLoginAt) : "—"}
                </p>
                <p className="text-sm font-medium tabular-nums">{u.orderCount}</p>
                <p className="text-sm font-semibold tabular-nums text-price">
                  {formatPrice(u.totalSpent, storeConfig)}
                </p>
                <StatusBadge active={u.isActive} />
                <Eye className="hidden size-4 text-muted-foreground lg:block" />
              </button>
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {filters.page} of {totalPages} · {data?.total} users
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              disabled={filters.page === 1}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              disabled={filters.page >= totalPages}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <UserDetailSheet userId={viewId} onClose={() => setViewId(null)} />
    </div>
  );
}

// ─── Detail sheet ─────────────────────────────────────────────────────────────

function UserDetailSheet({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "user-detail", userId],
    queryFn: () => getUserDetail({ data: { id: userId! } }),
    enabled: !!userId,
  });

  const toggle = useMutation({
    mutationFn: (isActive: boolean) => setUserActive({ data: { id: userId!, isActive } }),
    onSuccess: (_, isActive) => {
      toast.success(isActive ? "Account reactivated." : "Account deactivated and signed out.");
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "user-detail", userId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Sheet open={userId !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {isLoading || !data ? (
          <div className="pt-8">
            <AdminTableSkeleton rows={8} cols={2} />
          </div>
        ) : (
          <div className="space-y-5 text-sm">
            <SheetHeader>
              <div className="flex items-center gap-3">
                <UserAvatar
                  name={data.user.name}
                  src={data.user.avatarUrl}
                  className="size-12 text-lg"
                />
                <div className="min-w-0">
                  <SheetTitle className="truncate">{data.user.name}</SheetTitle>
                  <div className="mt-0.5 flex items-center gap-2">
                    <StatusBadge active={data.user.isActive} />
                    <span className="text-xs text-muted-foreground">
                      Member since {formatDate(data.user.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
            </SheetHeader>

            <div className="grid grid-cols-3 gap-2">
              {[
                ["Orders", String(data.summary.orderCount)],
                ["Total spent", formatPrice(data.summary.totalSpent, storeConfig)],
                ["Avg. order", formatPrice(Math.round(data.summary.averageOrder), storeConfig)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-border p-3">
                  <p className="text-[11px] text-muted-foreground">{k}</p>
                  <p className="font-bold tabular-nums">{v}</p>
                </div>
              ))}
            </div>

            <BusinessBlock user={data.user} />

            <Block title="Contact">
              <p className="flex items-center gap-2">
                <Mail className="size-3.5 text-muted-foreground" />
                <a href={`mailto:${data.user.email}`} className="hover:underline">
                  {data.user.email}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="size-3.5 text-muted-foreground" />
                {data.user.phone ?? data.lastShipping?.phone ?? "Not provided"}
              </p>
              <p className="text-xs text-muted-foreground">
                Last login:{" "}
                {data.summary.lastLoginAt
                  ? new Date(data.summary.lastLoginAt).toLocaleString()
                  : "—"}
              </p>
            </Block>

            <Block title="Addresses">
              {data.addresses.length === 0 && !data.lastShipping ? (
                <p className="text-muted-foreground">No address yet — added at first checkout.</p>
              ) : (
                <div className="space-y-2">
                  {data.addresses.map((a) => (
                    <AddressLine
                      key={a.id}
                      label={`${a.label ?? "Saved"}${a.isDefault ? " · default" : ""}`}
                      lines={[
                        a.fullName,
                        a.address,
                        a.apartment,
                        `${a.city}, ${a.state} ${a.postalCode}`,
                        a.country,
                        a.phone,
                      ]}
                    />
                  ))}
                  {data.lastShipping && (
                    <AddressLine
                      label="Last delivery address"
                      lines={[
                        data.lastShipping.fullName,
                        data.lastShipping.address,
                        data.lastShipping.apartment,
                        `${data.lastShipping.city}, ${data.lastShipping.state} ${data.lastShipping.postalCode}`,
                        data.lastShipping.country,
                      ]}
                    />
                  )}
                </div>
              )}
            </Block>

            <Block title={`Orders (${data.orders.length})`}>
              {data.orders.length === 0 ? (
                <p className="text-muted-foreground">No orders yet.</p>
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {data.orders.map((o) => (
                    <Link
                      key={o.id}
                      to="/admin/orders"
                      search={{ page: 1, q: o.id }}
                      className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-accent/40"
                    >
                      <div>
                        <p className="font-medium">{o.id}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(o.createdAt)} · {o.paymentMethod.replace(/_/g, " ")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">
                          {formatPrice(o.orderTotal, storeConfig)}
                        </p>
                        <p className="text-xs capitalize text-muted-foreground">
                          {o.status.replace(/_/g, " ")}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Block>

            {data.promos.length > 0 && (
              <Block title="Promo codes used">
                {data.promos.map((p) => (
                  <p key={`${p.code}-${p.orderId}`} className="flex justify-between">
                    <span className="font-mono font-semibold">{p.code}</span>
                    <span className="text-muted-foreground">
                      -{formatPrice(p.amount, storeConfig)} · {p.orderId}
                    </span>
                  </p>
                ))}
              </Block>
            )}

            {data.reviews.length > 0 && (
              <Block title={`Reviews (${data.reviews.length})`}>
                {data.reviews.map((r) => (
                  <p key={r.id} className="flex justify-between gap-2">
                    <span className="truncate">
                      {"★".repeat(r.rating)} {r.productName ?? "Deleted product"}
                    </span>
                    <span className="shrink-0 text-xs capitalize text-muted-foreground">
                      {r.status}
                    </span>
                  </p>
                ))}
              </Block>
            )}

            <Block title="Recent activity">
              {data.activity.length === 0 ? (
                <p className="text-muted-foreground">No activity recorded.</p>
              ) : (
                data.activity.map((a, i) => (
                  <p key={i} className="flex justify-between gap-2 text-xs">
                    <span className="capitalize">
                      {a.action === "create"
                        ? "Signed up"
                        : a.action === "update"
                          ? "Updated profile"
                          : a.action}
                    </span>
                    <span className="text-muted-foreground">
                      {new Date(a.createdAt).toLocaleString()}
                      {a.ipAddress ? ` · ${a.ipAddress}` : ""}
                    </span>
                  </p>
                ))
              )}
            </Block>

            {data.canUpdate && (
              <button
                type="button"
                disabled={toggle.isPending}
                onClick={async () => {
                  const next = !data.user.isActive;
                  if (
                    next ||
                    (await confirmAction({
                      title: "Deactivate this customer?",
                      itemName: data.user.name,
                      description:
                        "They will be signed out and won't be able to log in until reactivated.",
                      confirmLabel: "Deactivate",
                    }))
                  ) {
                    toggle.mutate(next);
                  }
                }}
                className={cn(
                  "w-full rounded-lg border py-2.5 text-sm font-semibold disabled:opacity-60",
                  data.user.isActive
                    ? "border-destructive/40 text-destructive hover:bg-destructive/10"
                    : "border-success/40 text-success hover:bg-success/10",
                )}
              >
                {data.user.isActive ? "Deactivate account" : "Reactivate account"}
              </button>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5 rounded-xl border border-border p-4">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function AddressLine({ label, lines }: { label: string; lines: (string | null | undefined)[] }) {
  return (
    <div className="flex gap-2">
      <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
      <div>
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <p>{lines.filter(Boolean).join(", ")}</p>
      </div>
    </div>
  );
}

function BusinessBadge({ status }: { status: "pending" | "approved" | "rejected" }) {
  if (status === "approved") return null;
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
        status === "pending" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700",
      )}
    >
      {status === "pending" ? "Pending approval" : "Rejected"}
    </span>
  );
}

function BusinessBlock({
  user,
}: {
  user: {
    id: string;
    businessName: string | null;
    businessType: string | null;
    taxId: string | null;
    businessStatus: "pending" | "approved" | "rejected";
    taxExempt: boolean;
  };
}) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (v: { businessStatus?: "approved" | "rejected" | "pending"; taxExempt?: boolean }) =>
      setBusinessAccount({ data: { id: user.id, ...v } }),
    onSuccess: (_, v) => {
      toast.success(
        v.businessStatus === "approved"
          ? "Account approved — they can see prices and order now."
          : v.businessStatus === "rejected"
            ? "Account rejected."
            : v.taxExempt !== undefined
              ? v.taxExempt
                ? "Marked tax exempt — no sales tax on their orders."
                : "Sales tax will be charged again."
              : "Saved.",
      );
      void qc.invalidateQueries({ queryKey: ["admin", "users"] });
      void qc.invalidateQueries({ queryKey: ["admin", "user-detail", user.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const status = user.businessStatus;

  return (
    <div
      className={cn(
        "rounded-xl border p-4",
        status === "pending" ? "border-amber-300 bg-amber-50/60" : status === "rejected" ? "border-red-200 bg-red-50/40" : "border-border",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Business account</p>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-semibold",
            status === "approved" ? "bg-green-100 text-green-700" : status === "pending" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700",
          )}
        >
          {status === "approved" ? "Approved" : status === "pending" ? "Pending approval" : "Rejected"}
        </span>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-muted-foreground">Business</dt>
        <dd className="font-medium">{user.businessName || "—"}</dd>
        <dt className="text-muted-foreground">Type</dt>
        <dd>{user.businessType || "—"}</dd>
        <dt className="text-muted-foreground">Resale / tax ID</dt>
        <dd>{user.taxId || "—"}</dd>
      </dl>

      <div className="mt-3 flex flex-wrap gap-2">
        {status !== "approved" && (
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => save.mutate({ businessStatus: "approved" })}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-green-600 px-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
          >
            <BadgeCheck className="size-4" /> Approve
          </button>
        )}
        {status !== "rejected" && (
          <button
            type="button"
            disabled={save.isPending}
            onClick={async () => {
              const ok = await confirmAction({
                title: "Reject this business account?",
                description: "They stay signed up but can't see prices or order.",
                confirmLabel: "Reject",
                variant: "destructive",
              });
              if (ok) save.mutate({ businessStatus: "rejected" });
            }}
            className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-50"
          >
            Reject
          </button>
        )}
      </div>

      <label className="mt-4 flex cursor-pointer items-start gap-3 border-t border-border pt-3">
        <input
          type="checkbox"
          checked={user.taxExempt}
          disabled={save.isPending}
          onChange={(e) => save.mutate({ taxExempt: e.target.checked })}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          <span className="font-medium">Tax exempt (resale certificate on file)</span>
          <span className="block text-xs text-muted-foreground">
            No sales tax is charged on this customer&apos;s orders. Keep a copy of their Texas Sales and Use Tax
            Resale Certificate (Form 01-339).
          </span>
        </span>
      </label>
    </div>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "w-fit text-[10px]",
        active ? "border-success/20 bg-success/10 text-success" : "bg-muted text-muted-foreground",
      )}
    >
      {active ? "Active" : "Deactivated"}
    </Badge>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return formatDate(iso);
}

/** Profile photo the customer uploaded in Settings, or their initial. */
function UserAvatar({
  name,
  src,
  className,
}: {
  name: string;
  src: string | null | undefined;
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  if (src && !failed) {
    return (
      <img
        src={src.startsWith("data:") ? src : imgUrl(src, 96)}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className={cn("shrink-0 rounded-full border border-border object-cover", className)}
      />
    );
  }
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-primary/10 font-bold text-primary",
        className,
      )}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
