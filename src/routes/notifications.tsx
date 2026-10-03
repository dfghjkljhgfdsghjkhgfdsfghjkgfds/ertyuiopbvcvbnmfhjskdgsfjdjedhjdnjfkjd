import { createFileRoute } from "@tanstack/react-router";
import { Bell, Gift, MessageCircle, Truck, Heart, Zap, Percent } from "lucide-react";
import { PageHeader } from "@/components/shop/PageHeader";
import { cn } from "@/lib/utils";

const items = [
  { icon: Bell, title: "Suha just uploaded a new product!", time: "12 min ago", unread: true },
  { icon: Gift, title: "Black Friday Deals in One Place", time: "49 min ago", unread: true },
  {
    icon: MessageCircle,
    title: "Share your experience, it is matters!",
    time: "58 min ago",
    unread: true,
  },
  { icon: Truck, title: "Your order has been delivered.", time: "Yesterday", unread: false },
  { icon: Heart, title: "Your wishlist is updated.", time: "2 days ago", unread: false },
  { icon: Zap, title: "11% Price drop! Hurry up.", time: "2 days ago", unread: false },
  { icon: Percent, title: "Use 30% Discount Code", time: "3 days ago", unread: false },
];

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Light Mart" },
      {
        name: "description",
        content: "Order updates, price drops and deal alerts from Light Mart.",
      },
      { property: "og:title", content: "Notifications — Light Mart" },
      {
        property: "og:description",
        content: "Order updates, price drops and deal alerts from Light Mart.",
      },
    ],
  }),
  component: Notifications,
});

function Notifications() {
  return (
    <>
      <div className="md:hidden">
        <PageHeader title="Notifications" />
      </div>
      <main className="mx-auto max-w-3xl px-4 pb-10 md:px-6 md:pt-8">
        <div className="flex items-center justify-between gap-3 py-4">
          <h1 className="text-xl font-extrabold tracking-tight">Notification(s)</h1>
          <button className="text-base font-semibold text-muted-foreground">Clear All</button>
        </div>

        <ul className="space-y-3">
          {items.map(({ icon: Icon, title, time, unread }) => (
            <li
              key={title}
              className={cn(
                "flex items-start gap-3 rounded-2xl bg-card p-4 shadow-[var(--shadow-card)]",
                !unread && "opacity-70",
              )}
            >
              <span
                className={cn(
                  "relative grid size-10 shrink-0 place-items-center rounded-full text-primary-foreground",
                  unread ? "bg-primary" : "bg-new",
                )}
              >
                <Icon className="size-5" />
                {unread && (
                  <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-sale" />
                )}
              </span>
              <div className="min-w-0">
                <p className="font-bold leading-snug">{title}</p>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{time}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
