/**
 * AUDIT LOGS — ADS Wholesaler Admin (/admin/audit-logs)
 * Read-only viewer of the audit_logs table. Requires audit_logs.view permission.
 */

import * as React from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ScrollText } from "lucide-react";

// ─── Server function ──────────────────────────────────────────────────────────

const auditListSchema = z.object({
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(50),
  action: z.string().optional(),
  resource: z.string().optional(),
  userId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

export const getAuditLogs = createServerFn({ method: "GET" })
  .validator(auditListSchema)
  .handler(async ({ data }) => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "audit_logs.view");

    const { db } = await import("@/lib/db/client");
    const { auditLogs } = await import("@/lib/db/schema/store");
    const { users } = await import("@/lib/db/schema/users");
    const { desc, and, gte, lte, eq, isNull, ilike, sql } = await import("drizzle-orm");

    const { page, limit, action, resource, userId, from, to } = data;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (action)
      conditions.push(eq(auditLogs.action, action as (typeof auditLogs.action._)["data"]));
    if (resource) conditions.push(eq(auditLogs.resource, resource));
    if (userId) conditions.push(eq(auditLogs.userId, userId));
    if (from) conditions.push(gte(auditLogs.createdAt, from));
    if (to) conditions.push(lte(auditLogs.createdAt, to));

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, countRows] = await Promise.all([
      db
        .select({
          id: auditLogs.id,
          userId: auditLogs.userId,
          action: auditLogs.action,
          resource: auditLogs.resource,
          resourceId: auditLogs.resourceId,
          oldValue: auditLogs.oldValue,
          newValue: auditLogs.newValue,
          ipAddress: auditLogs.ipAddress,
          createdAt: auditLogs.createdAt,
          userName: users.name,
          userEmail: users.email,
        })
        .from(auditLogs)
        .leftJoin(users, eq(auditLogs.userId, users.id))
        .where(where)
        .orderBy(desc(auditLogs.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(auditLogs)
        .where(where)
        .then((rows) => rows[0]),
    ]);

    return { rows, total: countRows?.count ?? 0, page, limit };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/audit-logs")({
  head: () => ({ meta: [{ title: "Audit Logs — ADS Wholesaler Admin" }] }),
  component: AuditLogsPage,
});

// ─── Action badge colours ─────────────────────────────────────────────────────

const ACTION_STYLES: Record<string, string> = {
  create: "bg-success/10 text-success border-success/30",
  update: "bg-primary/10 text-primary border-primary/30",
  delete: "bg-destructive/10 text-destructive border-destructive/30",
  login: "bg-brand/10 text-brand-foreground border-brand/30",
  logout: "bg-muted text-muted-foreground border-border",
  login_failed: "bg-destructive/10 text-destructive border-destructive/30",
  status_change: "bg-warning/10 text-warning border-warning/30",
  publish: "bg-success/10 text-success border-success/30",
  unpublish: "bg-warning/10 text-warning border-warning/30",
};

// ─── Page ─────────────────────────────────────────────────────────────────────

function AuditLogsPage() {
  const [page, setPage] = React.useState(1);
  const LIMIT = 50;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "audit-logs", page],
    queryFn: () => getAuditLogs({ data: { page, limit: LIMIT } }),
    staleTime: 30_000,
  });

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Audit Logs"
        description="Immutable record of all admin actions. Sorted newest first."
      />

      {isError && <AdminErrorState title="Failed to load audit logs" onRetry={() => refetch()} />}

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[1fr_80px_100px_120px_130px] gap-3 px-4 py-2.5 border-b border-border bg-muted/40">
          {["User", "Action", "Resource", "Entity ID", "Timestamp"].map((h) => (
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
            <AdminTableSkeleton rows={12} cols={5} />
          </div>
        ) : !data || data.rows.length === 0 ? (
          <AdminEmptyState
            title="No audit log entries"
            description="Admin actions will be recorded here."
            icon={ScrollText}
          />
        ) : (
          <div className="divide-y divide-border">
            {data.rows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[1fr_80px_100px_120px_130px] gap-3 px-4 py-3 hover:bg-accent/30 transition-colors text-sm"
              >
                {/* User */}
                <div className="min-w-0">
                  {row.userName ? (
                    <>
                      <p className="font-medium text-foreground truncate">{row.userName}</p>
                      <p className="text-xs text-muted-foreground truncate">{row.userEmail}</p>
                    </>
                  ) : (
                    <span className="text-muted-foreground italic text-xs">System / Guest</span>
                  )}
                </div>

                {/* Action */}
                <div>
                  <Badge
                    variant="outline"
                    className={cn("text-[10px] font-bold px-1.5", ACTION_STYLES[row.action] ?? "")}
                  >
                    {row.action}
                  </Badge>
                </div>

                {/* Resource */}
                <p className="text-muted-foreground truncate">{row.resource}</p>

                {/* Entity ID */}
                <p className="font-mono text-xs text-muted-foreground truncate">
                  {row.resourceId ?? "—"}
                </p>

                {/* Timestamp */}
                <p className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Intl.DateTimeFormat("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(row.createdAt))}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, data?.total ?? 0)} of{" "}
            {data?.total ?? 0} entries
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
