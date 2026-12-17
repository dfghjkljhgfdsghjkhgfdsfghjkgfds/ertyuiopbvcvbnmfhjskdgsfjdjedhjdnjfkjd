/**
 * ADMIN — SUBSCRIBERS
 * Emails collected by the "Get the Best Wholesale Deals" box on the store.
 * Copy all active emails or download a CSV for your email tool (Mailchimp, Gmail, …).
 */

import { confirmDelete } from "@frontend/admin/shared/ConfirmHost";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, Mail, RotateCcw, Search, Trash2, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import {
  adminDeleteSubscriber,
  adminListSubscribers,
  adminSetSubscriberStatus,
  type Subscriber,
} from "@/lib/admin/subscribers-fn";

export const Route = createFileRoute("/admin/subscribers")({
  head: () => ({ meta: [{ title: "Subscribers — ADS Wholesaler Admin" }] }),
  component: SubscribersAdmin,
});

const QK = ["admin", "subscribers"] as const;

function formatWhen(raw: string): string {
  const iso = raw.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function SubscribersAdmin() {
  const qc = useQueryClient();
  const [q, setQ] = React.useState("");
  const [show, setShow] = React.useState<"active" | "unsubscribed">("active");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QK,
    queryFn: () => adminListSubscribers(),
  });

  const refresh = () => void qc.invalidateQueries({ queryKey: QK });
  const setStatus = useMutation({
    mutationFn: (v: { id: string; status: Subscriber["status"] }) => adminSetSubscriberStatus({ data: v }),
    onSuccess: refresh,
    onError: () => toast.error("Could not update the subscriber."),
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminDeleteSubscriber({ data: { id } }),
    onSuccess: () => {
      toast.success("Subscriber deleted");
      refresh();
    },
    onError: () => toast.error("Could not delete the subscriber."),
  });

  const all = data?.rows ?? [];
  const rows = all.filter(
    (s) => s.status === show && (!q.trim() || s.email.includes(q.trim().toLowerCase())),
  );
  const activeEmails = all.filter((s) => s.status === "active").map((s) => s.email);

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(activeEmails.join(", "));
      toast.success(`Copied ${activeEmails.length} emails`);
    } catch {
      toast.error("Could not copy — your browser blocked the clipboard.");
    }
  };

  const downloadCsv = () => {
    const lines = ["email,status,signed_up"].concat(
      all.map((s) => `${s.email},${s.status},${formatWhen(s.createdAt)}`.replace(/\n/g, " ")),
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ads-subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <AdminPageHeader
        title="Subscribers"
        description="Emails from the “Get the Best Wholesale Deals” box. Copy them or download a CSV for your email tool."
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground">Active subscribers</p>
          <p className="text-2xl font-extrabold">{data?.active ?? 0}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 sm:justify-end">
          <button
            type="button"
            onClick={copyAll}
            disabled={activeEmails.length === 0}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold disabled:opacity-50"
          >
            <Copy className="size-4" /> Copy all emails
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            disabled={all.length === 0}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            <Download className="size-4" /> Download CSV
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(["active", "unsubscribed"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setShow(k)}
            className={cn(
              "rounded-lg border px-3 py-2 text-sm font-semibold capitalize",
              show === k ? "border-primary bg-primary/10 text-primary" : "border-border",
            )}
          >
            {k}
          </button>
        ))}
        <label className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search email…"
            className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm"
          />
        </label>
      </div>

      {isError ? (
        <AdminErrorState onRetry={() => refetch()} />
      ) : isLoading ? (
        <AdminTableSkeleton rows={5} cols={3} />
      ) : rows.length === 0 ? (
        <AdminEmptyState
          icon={Mail}
          title={show === "active" ? "No subscribers yet" : "No unsubscribed emails"}
          description="When someone enters their email in “Get the Best Wholesale Deals”, it shows up here."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border">
          {rows.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-0"
            >
              <div className="min-w-0 flex-1">
                <a href={`mailto:${s.email}`} className="block truncate text-sm font-semibold hover:underline">
                  {s.email}
                </a>
                <p className="text-xs text-muted-foreground">Signed up {formatWhen(s.createdAt)}</p>
              </div>
              {s.status === "active" ? (
                <button
                  type="button"
                  onClick={() => setStatus.mutate({ id: s.id, status: "unsubscribed" })}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold"
                >
                  <UserMinus className="size-3.5" /> Unsubscribe
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatus.mutate({ id: s.id, status: "active" })}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold"
                >
                  <RotateCcw className="size-3.5" /> Re-activate
                </button>
              )}
              <button
                type="button"
                aria-label={`Delete ${s.email}`}
                onClick={async () => {
                  if (await confirmDelete("subscriber", s.email)) remove.mutate(s.id);
                }}
                className="rounded-lg border border-border p-1.5 text-destructive"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
