/**
 * ADMIN — MESSAGES (seller chat inbox)
 * Conversations started by customers from "Chat with Seller" / "Messages".
 * Replies appear in the customer's Messages widget within a few seconds.
 */

import { confirmAction } from "@frontend/admin/shared/ConfirmHost";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MessageSquareText, Search, Send } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import {
  adminGetChat,
  adminListChats,
  adminSendChat,
  adminSetChatStatus,
} from "@/lib/admin/aftersales-fn";

export const Route = createFileRoute("/admin/messages")({
  component: MessagesAdmin,
});

function timeLabel(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Date().toDateString() === d.toDateString()
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function MessagesAdmin() {
  const [search, setSearch] = React.useState("");
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "chats", search],
    queryFn: () => adminListChats({ data: { search } }),
    refetchInterval: 8000,
  });
  const threads = data?.threads ?? [];

  return (
    <>
      <AdminPageHeader
        title="Messages"
        description={`Chat with customers${data?.unread ? ` · ${data.unread} unread` : ""}`}
      />
      <div className="grid h-[calc(100vh-200px)] min-h-[480px] overflow-hidden rounded-xl border border-border bg-card md:grid-cols-[320px_1fr]">
        <div
          className={cn(
            "flex min-h-0 flex-col border-r border-border",
            activeId && "hidden md:flex",
          )}
        >
          <label className="relative m-3 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer or subject"
              className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm"
            />
          </label>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {isLoading ? (
              <li className="p-4 text-sm text-muted-foreground">Loading…</li>
            ) : threads.length === 0 ? (
              <li className="p-6 text-center text-sm text-muted-foreground">
                No conversations yet.
              </li>
            ) : (
              threads.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(t.id)}
                    className={cn(
                      "w-full border-b border-border px-4 py-3 text-left hover:bg-accent",
                      activeId === t.id && "bg-primary/5",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "truncate text-sm",
                          t.unread > 0 ? "font-bold" : "font-medium",
                        )}
                      >
                        {t.customerName}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {timeLabel(t.lastMessageAt)}
                      </span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {t.subject}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className="line-clamp-1 flex-1 text-xs text-muted-foreground">
                        {t.lastMessage}
                      </span>
                      {t.status === "closed" && (
                        <span className="rounded bg-muted px-1.5 text-[10px] uppercase">
                          closed
                        </span>
                      )}
                      {t.unread > 0 && (
                        <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                          {t.unread}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className={cn("min-h-0", !activeId && "hidden md:block")}>
          {activeId ? (
            <Thread key={activeId} id={activeId} onBack={() => setActiveId(null)} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
              <MessageSquareText className="size-10" />
              <p className="text-sm">Select a conversation</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function Thread({ id, onBack }: { id: string; onBack: () => void }) {
  const qc = useQueryClient();
  const [text, setText] = React.useState("");
  const endRef = React.useRef<HTMLDivElement>(null);
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "chat", id],
    queryFn: () => adminGetChat({ data: { id } }),
    refetchInterval: 4000,
  });
  const messages = data?.messages ?? [];

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = useMutation({
    mutationFn: (body: string) => adminSendChat({ data: { id, body } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setText("");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin", "chat", id] }),
        qc.invalidateQueries({ queryKey: ["admin", "chats"] }),
      ]);
    },
    onError: () => toast.error("Message not sent"),
  });
  const status = useMutation({
    mutationFn: (s: "open" | "closed") => adminSetChatStatus({ data: { id, status: s } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "chat", id] });
      void qc.invalidateQueries({ queryKey: ["admin", "chats"] });
    },
  });

  const submit = () => {
    const body = text.trim();
    if (body && !send.isPending) send.mutate(body);
  };
  const t = data?.thread;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <button type="button" onClick={onBack} className="text-sm text-primary md:hidden">
          ← Back
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{t?.customerName ?? "…"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {t?.customerEmail} · {t?.subject}
          </p>
        </div>
        {t?.orderId && (
          <Link to="/admin/orders" className="text-xs font-semibold text-primary hover:underline">
            Order {t.orderId}
          </Link>
        )}
        {t && (
          <button
            type="button"
            onClick={async () => {
              if (
                t.status === "open" &&
                !(await confirmAction({
                  title: "Close this conversation?",
                  itemName: t.customerName ?? null,
                  description:
                    "It moves out of the open list. It reopens if the customer writes again.",
                  confirmLabel: "Close",
                  variant: "default",
                }))
              )
                return;
              status.mutate(t.status === "open" ? "closed" : "open");
            }}
            className="rounded-lg border border-border px-2.5 py-1 text-xs"
          >
            {t.status === "open" ? "Close" : "Reopen"}
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-muted/30 p-4">
        {isLoading && <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />}
        {messages.map((m) => (
          <div
            key={m.id}
            className={cn("flex", m.sender === "seller" ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[75%] rounded-2xl px-3 py-2 text-sm shadow-sm",
                m.sender === "seller"
                  ? "rounded-br-sm bg-primary text-primary-foreground"
                  : "rounded-bl-sm bg-card",
              )}
            >
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p
                className={cn(
                  "mt-0.5 text-right text-[10px]",
                  m.sender === "seller" ? "text-primary-foreground/75" : "text-muted-foreground",
                )}
              >
                {timeLabel(m.createdAt)}
              </p>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form
        className="flex items-end gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder="Reply to customer…"
          className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={!text.trim() || send.isPending}
          aria-label="Send"
          className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50"
        >
          {send.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Send className="size-4" />
          )}
        </button>
      </form>
    </div>
  );
}
