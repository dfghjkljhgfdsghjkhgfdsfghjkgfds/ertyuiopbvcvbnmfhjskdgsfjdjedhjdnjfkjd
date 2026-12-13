import { createFileRoute, redirect } from "@tanstack/react-router";

/** /basket → /cart (the basket page lives at /cart). */
export const Route = createFileRoute("/basket")({
  beforeLoad: () => {
    throw redirect({ to: "/cart", replace: true });
  },
});
