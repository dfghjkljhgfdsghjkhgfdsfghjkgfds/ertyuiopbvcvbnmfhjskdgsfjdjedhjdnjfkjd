import * as React from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Clock3,
  Gift,
  PackageCheck,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getCustomerNotifications, type CustomerNotification } from "@/lib/notifications";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications - LightMart" },
      {
        name: "description",
        content: "View your LightMart order, offer, and stock updates.",
      },
    ],
  }),
  component: Notifications,
});

type Notification = {
  id: string;
  type: "order";
  title: string;
  message: string;
  time: string;
  read: boolean;
  orderId: string;
};

const READ_KEY = "lm_read_notifications";
const DISMISSED_KEY = "lm_dismissed_notifications";

function relativeTime(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h";
  return Math.floor(seconds / 86400) + "d";
}

function readIds(key: string) {
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(key) ?? "[]"));
  } catch {
    return new Set<string>();
  }
}

const styles = {
  order: {
    icon: PackageCheck,
    iconClass: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300",
    label: "Order",
  },
  offer: {
    icon: Gift,
    iconClass: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300",
    label: "Offer",
  },
  alert: {
    icon: AlertCircle,
    iconClass: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300",
    label: "Stock",
  },
} as const;

function Notifications() {
  const { data = [], isLoading } = useQuery<CustomerNotification[]>({
    queryKey: ["customer-notifications"],
    queryFn: () => getCustomerNotifications(),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
  const [items, setItems] = React.useState<Notification[]>([]);

  React.useEffect(() => {
    const read = readIds(READ_KEY);
    const dismissed = readIds(DISMISSED_KEY);
    setItems(
      data
        .filter((event) => !dismissed.has(event.id))
        .map((event) => ({
          id: event.id,
          type: event.type,
          title: event.title,
          message: event.message,
          time: relativeTime(event.createdAt),
          read: read.has(event.id),
          orderId: event.orderId,
        })),
    );
  }, [data]);
  const unread = items.filter((item) => !item.read).length;

  const markAllRead = () => {
    localStorage.setItem(READ_KEY, JSON.stringify(items.map((item) => item.id)));
    setItems((current) => current.map((item) => ({ ...item, read: true })));
  };
  const markRead = (id: string) =>
    setItems((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        const read = readIds(READ_KEY);
        read.add(id);
        localStorage.setItem(READ_KEY, JSON.stringify([...read]));
        return { ...item, read: true };
      }),
    );
  const dismiss = (id: string) => {
    const dismissed = readIds(DISMISSED_KEY);
    dismissed.add(id);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...dismissed]));
    setItems((current) => current.filter((item) => item.id !== id));
  };

  return (
    <main className="min-h-screen bg-muted/30 pb-24 md:pb-12">
      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-3xl px-4 py-5 md:px-6 md:py-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                <Bell className="size-5" />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full border-2 border-card bg-sale text-[9px] font-bold text-sale-foreground">
                    {unread}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-extrabold tracking-tight text-foreground md:text-3xl">
                  Notifications
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground md:text-sm">
                  Orders, offers and important updates
                </p>
              </div>
            </div>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="shrink-0 rounded-full bg-primary/10 px-3 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/15"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <span className={cn("size-2 rounded-full", unread ? "bg-sale" : "bg-success")} />
            <span>{unread ? unread + " unread" : "You're all caught up"}</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-4 md:px-6 md:py-6">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
        ) : items.length > 0 ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {items.map((item) => {
              const tone = styles[item.type];
              const Icon = tone.icon;
              return (
                <article
                  key={item.id}
                  onClick={() => markRead(item.id)}
                  className={cn(
                    "group relative flex gap-3 border-b border-border p-4 last:border-b-0 md:p-5",
                    "transition-colors hover:bg-accent/40",
                    !item.read && "bg-primary/[0.045]",
                  )}
                >
                  {!item.read && <span className="absolute left-0 top-0 h-full w-1 bg-primary" />}
                  <div
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl",
                      tone.iconClass,
                    )}
                  >
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            {tone.label}
                          </span>
                          {!item.read && <span className="size-1.5 rounded-full bg-primary" />}
                        </div>
                        <h2
                          className={cn(
                            "mt-0.5 text-sm text-foreground md:text-base",
                            !item.read ? "font-bold" : "font-semibold",
                          )}
                        >
                          {item.title}
                        </h2>
                      </div>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {item.time}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground md:text-sm">
                      {item.message}
                    </p>
                    <div className="mt-3 flex items-center gap-4">
                      <Link
                        to="/order-confirmation/$orderId"
                        params={{ orderId: item.orderId }}
                        onClick={(event) => event.stopPropagation()}
                        className="text-xs font-bold text-primary hover:underline"
                      >
                        View order
                      </Link>
                      {!item.read && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            markRead(item.id);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                        >
                          <Check className="size-3.5" /> Mark read
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={"Dismiss " + item.title}
                        onClick={(event) => {
                          event.stopPropagation();
                          dismiss(item.id);
                        }}
                        className="ml-auto grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center shadow-sm">
            <div className="mx-auto grid size-16 place-items-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="size-8" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-foreground">You're all caught up</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              New order updates and offers will appear here.
            </p>
            <Link
              to="/shop"
              className="mt-5 inline-flex rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
            >
              Continue shopping
            </Link>
          </div>
        )}

        {items.length > 0 && (
          <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <Clock3 className="size-3.5" />
            Notifications are kept for 30 days
          </div>
        )}
      </section>
    </main>
  );
}
