import { createFileRoute } from "@tanstack/react-router";
import { Bell, Package, Gift, AlertCircle, CheckCircle, Clock } from "lucide-react";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications - LightMart" },
      { name: "description", content: "View all your notifications from LightMart - orders, offers, and updates." },
    ],
  }),
  component: Notifications,
});

function Notifications() {
  // Sample notifications - no complex logic as requested
  const notifications = [
    {
      id: 1,
      type: "order",
      title: "Order Shipped",
      message: "Your order #LM-2024-001 has been shipped and is on the way!",
      time: "2 hours ago",
      icon: Package,
      color: "blue",
      read: false
    },
    {
      id: 2,
      type: "offer",
      title: "Special Discount",
      message: "Get 25% off on LED lights. Limited time offer!",
      time: "1 day ago",
      icon: Gift,
      color: "green",
      read: false
    },
    {
      id: 3,
      type: "order",
      title: "Order Delivered",
      message: "Your order #LM-2024-002 has been successfully delivered.",
      time: "2 days ago",
      icon: CheckCircle,
      color: "green",
      read: true
    },
    {
      id: 4,
      type: "alert",
      title: "Stock Alert",
      message: "Philips LED Bulb 9W is back in stock!",
      time: "3 days ago",
      icon: AlertCircle,
      color: "amber",
      read: true
    },
    {
      id: 5,
      type: "order",
      title: "Order Confirmed",
      message: "Your order #LM-2024-003 has been confirmed and is being processed.",
      time: "5 days ago",
      icon: Clock,
      color: "blue",
      read: true
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-primary/5 border-b">
        <div className="mx-auto max-w-4xl px-4 py-12 md:px-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center justify-center size-12 rounded-xl bg-primary/10 relative">
              <Bell className="size-6 text-primary" />
              <div className="absolute -right-1 -top-1 size-3 rounded-full bg-red-500 border-2 border-primary/5" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">
                Notifications
              </h1>
              <p className="text-muted-foreground mt-1">
                Stay updated with your orders, offers, and alerts
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="size-2 rounded-full bg-red-500" />
              <span className="text-sm text-muted-foreground">2 unread notifications</span>
            </div>
            <button className="text-sm text-primary hover:text-primary/80 transition-colors">
              Mark all as read
            </button>
          </div>
        </div>
      </div>

      {/* Notifications List */}
      <div className="mx-auto max-w-4xl px-4 py-8 md:px-6">
        <div className="space-y-4">
          {notifications.map((notification) => {
            const Icon = notification.icon;
            return (
              <div
                key={notification.id}
                className={`relative rounded-lg border border-border bg-card p-6 transition-all hover:shadow-md ${
                  !notification.read ? 'ring-2 ring-primary/20 bg-primary/5' : ''
                }`}
              >
                {/* Unread indicator */}
                {!notification.read && (
                  <div className="absolute top-6 right-6 size-2 rounded-full bg-red-500" />
                )}

                <div className="flex items-start gap-4">
                  {/* Icon */}
                  <div className={`flex items-center justify-center size-10 rounded-lg bg-${notification.color}-100 dark:bg-${notification.color}-900/20`}>
                    <Icon className={`size-5 text-${notification.color}-600 dark:text-${notification.color}-400`} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className={`font-semibold text-foreground ${!notification.read ? 'text-primary' : ''}`}>
                          {notification.title}
                        </h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          {notification.message}
                        </p>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {notification.time}
                      </span>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-3 mt-4">
                      {notification.type === 'order' && (
                        <button className="text-sm text-primary hover:text-primary/80 transition-colors">
                          View Order
                        </button>
                      )}
                      {notification.type === 'offer' && (
                        <button className="text-sm text-primary hover:text-primary/80 transition-colors">
                          Shop Now
                        </button>
                      )}
                      {notification.type === 'alert' && (
                        <button className="text-sm text-primary hover:text-primary/80 transition-colors">
                          View Product
                        </button>
                      )}
                      <button className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Empty state (when no notifications) */}
        {notifications.length === 0 && (
          <div className="text-center py-12">
            <div className="flex items-center justify-center size-16 rounded-full bg-muted mx-auto mb-4">
              <Bell className="size-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              No notifications yet
            </h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              When you have new orders, offers, or updates, they'll appear here.
            </p>
            <button className="bg-primary text-primary-foreground px-6 py-2 rounded-lg hover:bg-primary/90 transition-colors">
              Start Shopping
            </button>
          </div>
        )}

        {/* Load more button */}
        {notifications.length > 0 && (
          <div className="text-center mt-8">
            <button className="bg-card border border-border text-foreground px-6 py-3 rounded-lg hover:bg-accent transition-colors">
              Load More Notifications
            </button>
          </div>
        )}
      </div>
    </div>
  );
}