/**
 * CHAT WIDGET — ADS Wholesaler storefront
 * Daraz-style floating "Messages" button (bottom-right). Customers chat with
 * the seller about an order, a product or anything else; the store replies
 * from Admin → Messages. Polls for new messages while open.
 */

import * as React from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, MessageSquareText, Send, Store, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { playNotifySound, primeNotifySound } from "@/lib/notify-sound";
import { useAuth } from "@/providers/AuthProvider";
import { useStoreConfig, useStoreLogo } from "@/providers/StoreProvider";
import { getMyChat, listMyChats, sendMyChatMessage } from "@/lib/my-orders-fn";
import { askAdsBot } from "@/lib/ads-bot-fn";
import { OPEN_CHAT_EVENT, type ChatContext } from "./chat-events";

type View = { kind: "bot" } | { kind: "list" } | { kind: "thread"; id: string } | { kind: "new"; ctx: ChatContext };

function timeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function ChatWidget({
  className,
  compact = false,
}: {
  className?: string | undefined;
  /** Small round button raised above bottom action bars (product page) */
  compact?: boolean;
}) {
  const { user } = useAuth();
  const { name: storeName, display } = useStoreConfig();
  // Missing from older cached configs → on by default
  const chatWidgetEnabled = display.chatWidgetEnabled ?? true;
  const logo = useStoreLogo();
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [view, setView] = React.useState<View>({ kind: "bot" });

  const { data: chats } = useQuery({
    queryKey: ["my-chats"],
    queryFn: () => listMyChats(),
    enabled: !!user,
    refetchInterval: open ? 5000 : 15_000,
    refetchIntervalInBackground: true,
  });
  const threads = chats?.threads ?? [];
  const unread = chats?.unread ?? 0;

  // New reply from the store → chime + popup (unless that chat is already on screen)
  const seen = React.useRef<Map<string, string> | null>(null);
  const viewRef = React.useRef({ open, view });
  viewRef.current = { open, view };
  React.useEffect(() => primeNotifySound(), []);
  React.useEffect(() => {
    if (!chats) return;
    const next = new Map(chats.threads.map((t) => [t.id, t.lastMessageAt]));
    const prev = seen.current;
    seen.current = next;
    if (!prev) return; // first load: don't announce old replies
    const fresh = chats.threads.filter((t) => t.unread > 0 && t.lastMessageAt !== prev.get(t.id));
    if (fresh.length === 0) return;
    playNotifySound("storefront");
    const { open: isOpen, view: v } = viewRef.current;
    for (const t of fresh.slice(0, 2)) {
      if (isOpen && v.kind === "thread" && v.id === t.id) continue;
      toast(`💬 New message from ${storeName}`, {
        id: `chat-${t.id}`,
        description: (t.lastMessage ?? "").slice(0, 120),
        duration: 8000,
        action: {
          label: "View",
          onClick: () => {
            setOpen(true);
            setView({ kind: "thread", id: t.id });
          },
        },
      });
    }
  }, [chats, storeName]);

  // Open from "Chat with Seller" buttons
  React.useEffect(() => {
    const onOpen = (e: Event) => {
      const ctx = (e as CustomEvent<ChatContext>).detail ?? {};
      setOpen(true);
      if (!ctx.orderId && !ctx.productId) {
        setView({ kind: "bot" });
        return;
      }
      const match = threads.find(
        (t) =>
          t.status === "open" &&
          (t.orderId ?? null) === (ctx.orderId ?? null) &&
          (t.productId ?? null) === (ctx.productId ?? null),
      );
      setView(match ? { kind: "thread", id: match.id } : { kind: "new", ctx });
    };
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, [threads]);

  return (
    <>
      {/* Launcher can be hidden from Admin → Settings; "Chat with Seller" buttons still open the panel */}
      {!open && chatWidgetEnabled && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setView({ kind: "bot" });
          }}
          className={cn(
            compact
              ? "fixed bottom-24 right-6 z-40 hidden size-12 place-items-center rounded-full border border-border bg-card shadow-lg hover:bg-accent md:grid"
              : // Phones: hidden (it covered products) — chat opens from Contact → Start chat
                "fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition-colors hover:bg-[var(--primary-hover)] md:flex",
            className,
          )}
          aria-label={unread > 0 ? `Messages, ${unread} unread` : "Messages"}
        >
          <MessageSquareText className="size-5" />
          {!compact && <span>Chat with us</span>}
          {unread > 0 && (
            <span
              className={cn(
                "grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground",
                compact && "absolute -right-1 -top-1",
              )}
            >
              {unread}
            </span>
          )}
        </button>
      )}

      {open && (
        <>
          {/* Dim the page behind on phones; tap outside to close */}
          <button
            type="button"
            aria-label="Close messages"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[60] bg-black/40 sm:hidden"
          />
          <div
            role="dialog"
            aria-label="Messages"
            className={cn(
              "fixed inset-x-0 bottom-0 z-[61] flex flex-col overflow-hidden border border-border bg-card shadow-2xl",
              "rounded-t-2xl",
              // List / sign-in: only as tall as needed. Open chat: room to scroll.
              (user || view.kind === "bot") && view.kind !== "list"
                ? "h-[min(75dvh,560px)] sm:h-[min(520px,calc(100dvh-2rem))]"
                : "max-h-[75dvh] sm:max-h-[min(460px,calc(100dvh-2rem))]",
              // Laptop / desktop: a card that always fits the window, never cut off at the top
              "sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[min(360px,calc(100vw-2rem))] sm:rounded-2xl lg:right-6",
              "animate-in fade-in slide-in-from-bottom-4 duration-200",
            )}
          >
            {/* Header */}
            <div className="flex shrink-0 items-center gap-2.5 bg-gradient-to-r from-primary to-primary/85 px-3 py-2.5 text-primary-foreground">
              {view.kind !== "list" && view.kind !== "bot" && (
                <button
                  type="button"
                  onClick={() => setView({ kind: "list" })}
                  aria-label="Back to conversations"
                  className="grid size-8 place-items-center rounded-lg hover:bg-white/15"
                >
                  <ArrowLeft className="size-4" />
                </button>
              )}
              <span className="relative shrink-0">
                <img
                  src={logo}
                  alt=""
                  className="size-9 rounded-full bg-white object-contain p-0.5 ring-2 ring-white/40"
                />
                <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-primary bg-emerald-400" />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-bold">{storeName}</p>
                <p className="truncate text-[11px] opacity-85">
                  {view.kind === "bot" ? "Virtual assistant · replies instantly" : "Usually replies within a few hours"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close messages"
                className="grid size-8 place-items-center rounded-lg hover:bg-white/15"
              >
                <X className="size-4" />
              </button>
            </div>

            {view.kind === "bot" ? (
              <BotConversation
                storeName={storeName}
                signedIn={!!user}
                onSeller={() => setView({ kind: "list" })}
              />
            ) : !user ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-6 text-center">
                <span className="grid size-11 place-items-center rounded-full bg-primary/10 text-primary">
                  <Store className="size-5" />
                </span>
                <p className="font-semibold">Sign in to chat with the seller</p>
                <p className="text-sm text-muted-foreground">
                  Ask about products, your orders, delivery or returns.
                </p>
                <Link
                  to="/auth"
                  search={{ tab: "login" }}
                  onClick={() => setOpen(false)}
                  className="rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
                >
                  Sign in
                </Link>
              </div>
            ) : view.kind === "list" ? (
              <ThreadList
                threads={threads}
                onOpen={(id) => setView({ kind: "thread", id })}
                onNew={() => setView({ kind: "new", ctx: {} })}
              />
            ) : (
              <Conversation
                key={view.kind === "thread" ? view.id : "new"}
                threadId={view.kind === "thread" ? view.id : null}
                ctx={view.kind === "new" ? view.ctx : {}}
                onCreated={(id) => {
                  setView({ kind: "thread", id });
                  void qc.invalidateQueries({ queryKey: ["my-chats"] });
                }}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}

/** "Today", "Yesterday" or "12 Oct 2026", shown between messages from different days. */
function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function clockLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function ThreadList({
  threads,
  onOpen,
  onNew,
}: {
  threads: Awaited<ReturnType<typeof listMyChats>>["threads"];
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        {threads.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-6 text-center">
            <span className="mb-1 grid size-11 place-items-center rounded-full bg-primary/10 text-primary">
              <MessageSquareText className="size-5" />
            </span>
            <p className="text-sm font-semibold">No messages yet</p>
            <p className="text-xs text-muted-foreground">
              Ask about a product, your order or delivery — we're happy to help.
            </p>
          </div>
        ) : (
          <ul>
            {threads.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => onOpen(t.id)}
                  className="flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left hover:bg-accent"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <Store className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "truncate text-sm",
                          t.unread > 0 ? "font-bold" : "font-medium",
                        )}
                      >
                        {t.subject ?? "Conversation"}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {timeLabel(t.lastMessageAt)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className="line-clamp-1 flex-1 text-xs text-muted-foreground">
                        {t.lastMessage ?? "—"}
                      </span>
                      {t.unread > 0 && (
                        <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                          {t.unread}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="shrink-0 border-t border-border p-2.5">
        <button
          type="button"
          onClick={onNew}
          className="w-full rounded-full bg-primary py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
        >
          New message to seller
        </button>
      </div>
    </div>
  );
}

function Conversation({
  threadId,
  ctx,
  onCreated,
}: {
  threadId: string | null;
  ctx: ChatContext;
  onCreated: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState("");
  const endRef = React.useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["my-chat", threadId],
    queryFn: () => getMyChat({ data: { id: threadId! } }),
    enabled: !!threadId,
    refetchInterval: 4000,
  });
  const messages = data?.messages ?? [];
  const title =
    data?.thread.subject ?? ctx.title ?? (ctx.orderId ? `Order ${ctx.orderId}` : "New message");

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = useMutation({
    mutationFn: (body: string) =>
      sendMyChatMessage({
        data: {
          threadId,
          orderId: threadId ? null : (ctx.orderId ?? null),
          productId: threadId ? null : (ctx.productId ?? null),
          body,
        },
      }),
    onSuccess: (res) => {
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setText("");
      setError("");
      if (!threadId) onCreated(res.threadId);
      else void qc.invalidateQueries({ queryKey: ["my-chat", threadId] });
      void qc.invalidateQueries({ queryKey: ["my-chats"] });
    },
    onError: () => setError("Message not sent. Please try again."),
  });

  const submit = () => {
    const body = text.trim();
    if (!body || send.isPending) return;
    send.mutate(body);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 truncate border-b border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground">
        {title}
      </div>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain bg-muted/40 px-3 py-3 [scrollbar-width:thin]">
        {isLoading && <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />}
        {!threadId && (
          <p className="mx-auto max-w-[85%] rounded-lg bg-card px-3 py-2 text-center text-xs text-muted-foreground shadow-sm">
            Send a message and the seller will reply here. You'll see a badge on Messages when they
            do.
          </p>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || dayLabel(prev.createdAt) !== dayLabel(m.createdAt);
          const mine = m.sender === "customer";
          const grouped = !newDay && prev?.sender === m.sender;
          return (
            <React.Fragment key={m.id}>
              {newDay && (
                <div className="flex justify-center py-1.5">
                  <span className="rounded-full bg-card px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground shadow-sm">
                    {dayLabel(m.createdAt)}
                  </span>
                </div>
              )}
              <div
                className={cn("flex", mine ? "justify-end" : "justify-start", !grouped && "pt-1")}
              >
                <div
                  className={cn(
                    "max-w-[78%] rounded-2xl px-3 py-1.5 text-sm shadow-sm",
                    mine
                      ? "rounded-br-md bg-primary text-primary-foreground"
                      : "rounded-bl-md border border-border/60 bg-card text-foreground",
                  )}
                >
                  <p className="whitespace-pre-wrap break-words leading-snug">{m.body}</p>
                  <p
                    className={cn(
                      "mt-0.5 text-right text-[10px] leading-none",
                      mine ? "text-primary-foreground/70" : "text-muted-foreground",
                    )}
                  >
                    {clockLabel(m.createdAt)}
                  </p>
                </div>
              </div>
            </React.Fragment>
          );
        })}
        <div ref={endRef} />
      </div>
      {error && <p className="px-3 pt-2 text-xs text-destructive">{error}</p>}
      <form
        className="flex shrink-0 items-end gap-2 border-t border-border bg-card p-2.5"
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
          placeholder="Type a message…"
          className="max-h-28 min-h-10 flex-1 resize-none rounded-full border border-input bg-muted/40 px-4 py-2.5 text-sm [scrollbar-width:none] focus:bg-background focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          disabled={!text.trim() || send.isPending}
          aria-label="Send"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm transition hover:bg-primary-hover disabled:opacity-40"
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

// ─── ADS Assistant (AI bot) ───────────────────────────────────────────────────

type BotChatMessage = { id: number; role: "user" | "assistant"; content: string };

const QUICK_QUESTIONS = [
  "How do I see prices?",
  "Delivery & free shipping",
  "Payment methods",
  "Returns policy",
];

function BotConversation({
  storeName,
  signedIn,
  onSeller,
}: {
  storeName: string;
  signedIn: boolean;
  onSeller: () => void;
}) {
  const [messages, setMessages] = React.useState<BotChatMessage[]>([
    {
      id: 0,
      role: "assistant",
      content: `Hello! 👋 I'm the ${storeName} assistant. Ask me about prices, delivery, payment, returns or how to order.`,
    },
  ]);
  const [text, setText] = React.useState("");
  const [thinking, setThinking] = React.useState(false);
  const idRef = React.useRef(1);
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, thinking]);

  const ask = async (raw: string) => {
    const body = raw.trim();
    if (!body || thinking) return;
    const next: BotChatMessage[] = [...messages, { id: idRef.current++, role: "user", content: body }];
    setMessages(next);
    setText("");
    setThinking(true);
    try {
      const res = await askAdsBot({
        data: { messages: next.map((m) => ({ role: m.role, content: m.content })) },
      });
      setMessages((cur) => [...cur, { id: idRef.current++, role: "assistant", content: res.reply }]);
    } catch {
      setMessages((cur) => [
        ...cur,
        {
          id: idRef.current++,
          role: "assistant",
          content: "Sorry, I couldn't answer that just now. Please try again in a moment.",
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-muted/40 px-3 py-3 [scrollbar-width:thin]">
        {messages.map((m) => (
          <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[82%] rounded-2xl px-3 py-2 text-sm shadow-sm",
                m.role === "user"
                  ? "rounded-br-md bg-primary text-primary-foreground"
                  : "rounded-bl-md border border-border/60 bg-card text-foreground",
              )}
            >
              <p className="whitespace-pre-wrap break-words leading-snug">{m.content}</p>
            </div>
          </div>
        ))}
        {thinking && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-border/60 bg-card px-3 py-2.5 shadow-sm">
              {[0, 150, 300].map((d) => (
                <span
                  key={d}
                  className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60"
                  style={{ animationDelay: `${d}ms` }}
                />
              ))}
            </div>
          </div>
        )}
        {messages.length === 1 && !thinking && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void ask(q)}
                className="rounded-full border border-primary/30 bg-card px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
              >
                {q}
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form
        className="flex shrink-0 items-center gap-2 border-t border-border bg-card p-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(text);
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder="Type your question…"
          aria-label="Type your question"
          className="h-10 min-w-0 flex-1 rounded-full border border-border bg-background px-4 text-sm outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={!text.trim() || thinking}
          aria-label="Send"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary-hover disabled:opacity-50"
        >
          <Send className="size-4" />
        </button>
      </form>
      {signedIn && (
        <button
          type="button"
          onClick={onSeller}
          className="shrink-0 border-t border-border bg-card py-2 text-xs font-semibold text-muted-foreground hover:text-primary"
        >
          Prefer a person? Message the seller →
        </button>
      )}
    </div>
  );
}
