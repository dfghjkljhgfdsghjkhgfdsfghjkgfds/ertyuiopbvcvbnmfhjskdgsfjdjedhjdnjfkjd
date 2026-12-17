/**
 * ADMIN — CONTACT FORMS
 * Every message sent from the store's Contact page (guests and customers).
 * Staff can reply by email or phone, then mark it replied or archive it.
 */

import { confirmDelete } from "@frontend/admin/shared/ConfirmHost";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Building2, Check, Inbox, Mail, Phone, Reply, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminTableSkeleton,
} from "@/components/admin/shared/AdminStates";
import {
  adminDeleteInquiry,
  adminListInquiries,
  adminSetInquiryStatus,
  type ContactInquiry,
} from "@/lib/admin/inquiries-fn";

export const Route = createFileRoute("/admin/inquiries")({
  head: () => ({ meta: [{ title: "Contact Forms — ADS Wholesaler Admin" }] }),
  component: InquiriesAdmin,
});

type Filter = "open" | "new" | "read" | "replied" | "archived";
type Status = ContactInquiry["status"];

const FILTERS: { key: Filter; label: string }[] = [
  { key: "open", label: "Inbox" },
  { key: "new", label: "New" },
  { key: "replied", label: "Replied" },
  { key: "archived", label: "Archived" },
];

const STATUS_STYLE: Record<Status, string> = {
  new: "bg-primary/10 text-primary",
  read: "bg-slate-100 text-slate-700",
  replied: "bg-green-50 text-green-700",
  archived: "bg-slate-100 text-slate-500",
};

const QK = ["admin", "inquiries"] as const;

function InquiriesAdmin() {
  const [filter, setFilter] = React.useState<Filter>("open");
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [...QK, filter],
    queryFn: () => adminListInquiries({ data: { status: filter } }),
    refetchInterval: 30_000,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: QK });
    void qc.invalidateQueries({ queryKey: ["admin", "inquiries-new"] });
  };

  const setStatus = useMutation({
    mutationFn: (v: { id: string; status: Status }) => adminSetInquiryStatus({ data: v }),
    onSuccess: refresh,
    onError: () => toast.error("Could not update the message."),
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminDeleteInquiry({ data: { id } }),
    onSuccess: () => {
      toast.success("Message deleted");
      refresh();
    },
    onError: () => toast.error("Could not delete the message."),
  });

  const rows = data?.rows ?? [];

  return (
    <>
      <AdminPageHeader
        title="Contact Forms"
        description="Messages sent from the Contact page. Reply by email or phone, then mark them replied."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold",
              filter === f.key ? "border-primary bg-primary/10 text-primary" : "border-border",
            )}
          >
            {f.label}
            {f.key === "new" && (data?.newCount ?? 0) > 0 && (
              <span className="rounded-full bg-primary px-1.5 text-[11px] text-white">{data?.newCount}</span>
            )}
          </button>
        ))}
      </div>

      {isError ? (
        <AdminErrorState onRetry={() => refetch()} />
      ) : isLoading ? (
        <AdminTableSkeleton rows={4} cols={3} />
      ) : rows.length === 0 ? (
        <AdminEmptyState
          icon={Inbox}
          title="No messages here"
          description="When someone sends the contact form, it shows up here."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((m) => (
            <InquiryCard
              key={m.id}
              m={m}
              busy={setStatus.isPending || remove.isPending}
              onStatus={(status) => setStatus.mutate({ id: m.id, status })}
              onDelete={async () => {
                if (await confirmDelete("message", `${m.name} — ${m.subject}`)) remove.mutate(m.id);
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

function InquiryCard({
  m,
  busy,
  onStatus,
  onDelete,
}: {
  m: ContactInquiry;
  busy: boolean;
  onStatus: (s: Status) => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = React.useState(m.status === "new");
  const replyHref = `mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}&body=${encodeURIComponent(
    `Hi ${m.name.split(" ")[0]},\n\n\n\n— ADS Wholesaler\n\n> ${m.message.split("\n").join("\n> ")}`,
  )}`;

  return (
    <article
      className={cn(
        "rounded-xl border bg-card transition-colors",
        m.status === "new" ? "border-primary/40" : "border-border",
      )}
    >
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (m.status === "new") onStatus("read");
        }}
        className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 p-4 text-left"
        aria-expanded={open}
      >
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize", STATUS_STYLE[m.status])}>
          {m.status}
        </span>
        <span className="font-semibold">{m.name}</span>
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
          {m.subject} — {m.message}
        </span>
        <time className="text-xs text-muted-foreground" dateTime={m.createdAt}>
          {formatWhen(m.createdAt)}
        </time>
      </button>

      {open && (
        <div className="border-t border-border p-4">
          <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1.5 text-primary hover:underline">
              <Mail className="size-4" /> {m.email}
            </a>
            {m.phone && (
              <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1.5 hover:underline">
                <Phone className="size-4" /> {m.phone}
              </a>
            )}
            {m.business && (
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="size-4" /> {m.business}
              </span>
            )}
            {m.userId && <span className="text-xs text-muted-foreground">Signed-in customer</span>}
          </div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{m.subject}</p>
          <p className="whitespace-pre-wrap rounded-lg bg-muted/60 p-3 text-sm">{m.message}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={replyHref}
              onClick={() => m.status !== "replied" && onStatus("replied")}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Reply className="size-4" /> Reply by email
            </a>
            {m.status !== "replied" && (
              <ActionBtn disabled={busy} onClick={() => onStatus("replied")} icon={Check} label="Mark replied" />
            )}
            {m.status === "archived" ? (
              <ActionBtn disabled={busy} onClick={() => onStatus("read")} icon={Undo2} label="Move to inbox" />
            ) : (
              <ActionBtn disabled={busy} onClick={() => onStatus("archived")} icon={Archive} label="Archive" />
            )}
            <ActionBtn disabled={busy} onClick={onDelete} icon={Trash2} label="Delete" danger />
          </div>
        </div>
      )}
    </article>
  );
}

function ActionBtn({
  onClick,
  icon: Icon,
  label,
  disabled,
  danger,
}: {
  onClick: () => void;
  icon: React.ElementType;
  label: string;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold disabled:opacity-50",
        danger ? "border-destructive/30 text-destructive hover:bg-destructive/5" : "border-border hover:bg-muted",
      )}
    >
      <Icon className="size-4" /> {label}
    </button>
  );
}

function formatWhen(iso: string) {
  // Postgres gives "2026-12-16 08:25:06.07+00" — make it ISO so every browser parses it.
  const d = new Date(iso.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
