import { createServerFn } from "@tanstack/react-start";

export type CustomerNotification = {
  id: string;
  type: "order";
  title: string;
  message: string;
  createdAt: string;
  orderId: string;
};

const statusCopy: Record<string, { title: string; message: (orderId: string) => string }> = {
  pending: {
    title: "Order placed",
    message: (id) => "Your order #" + id + " has been placed successfully.",
  },
  payment_pending: {
    title: "Payment pending",
    message: (id) => "Payment is still pending for order #" + id + ".",
  },
  confirmed: {
    title: "Order confirmed",
    message: (id) => "Your order #" + id + " has been confirmed.",
  },
  processing: {
    title: "Order processing",
    message: (id) => "Your order #" + id + " is being prepared.",
  },
  shipped: {
    title: "Order shipped",
    message: (id) => "Your order #" + id + " has left our warehouse.",
  },
  out_for_delivery: {
    title: "Out for delivery",
    message: (id) => "Your order #" + id + " is with the delivery rider and arriving soon.",
  },
  delivered: {
    title: "Order delivered",
    message: (id) => "Your order #" + id + " was delivered successfully.",
  },
  cancelled: {
    title: "Order cancelled",
    message: (id) => "Your order #" + id + " has been cancelled.",
  },
  refunded: {
    title: "Order refunded",
    message: (id) => "The refund for order #" + id + " has been processed.",
  },
};

export const getCustomerNotifications = createServerFn({ method: "GET" }).handler(
  async (): Promise<CustomerNotification[]> => {
    if (process.env["USE_DB"] === "false") return [];

    const session = await import("@/lib/session.server").then((m) => m.readSession("customer"));
    if (!session) return [];

    const [{ db }, schema, orm] = await Promise.all([
      import("@/lib/db/client"),
      import("@/lib/db/schema/commerce"),
      import("drizzle-orm"),
    ]);
    const { orders, orderStatusHistory } = schema;
    const { and, desc, eq, isNull } = orm;
    const rows = await db
      .select({
        id: orderStatusHistory.id,
        orderId: orderStatusHistory.orderId,
        status: orderStatusHistory.newStatus,
        note: orderStatusHistory.note,
        createdAt: orderStatusHistory.createdAt,
      })
      .from(orderStatusHistory)
      .innerJoin(orders, eq(orderStatusHistory.orderId, orders.id))
      .where(and(eq(orders.userId, session.sub), isNull(orders.deletedAt)))
      .orderBy(desc(orderStatusHistory.createdAt))
      .limit(50);

    return rows.map((row) => {
      const copy = statusCopy[row.status] ?? {
        title: "Order updated",
        message: (id: string) => "There is a new update for order #" + id + ".",
      };
      return {
        id: row.id,
        type: "order" as const,
        title: copy.title,
        message: row.note?.trim() || copy.message(row.orderId),
        createdAt: row.createdAt,
        orderId: row.orderId,
      };
    });
  },
);
