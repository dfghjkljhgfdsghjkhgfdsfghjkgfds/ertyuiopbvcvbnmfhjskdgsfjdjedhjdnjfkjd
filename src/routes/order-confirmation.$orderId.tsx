import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Legacy confirmation URL — orders now open on their tracking page
 * (/orders/:orderId), which shows the celebration once right after checkout.
 */
export const Route = createFileRoute("/order-confirmation/$orderId")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/orders/$orderId", params: { orderId: params.orderId }, replace: true });
  },
});
