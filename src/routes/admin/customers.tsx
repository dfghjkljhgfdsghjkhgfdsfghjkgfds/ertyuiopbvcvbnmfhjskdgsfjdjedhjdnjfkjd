/**
 * /admin/customers → /admin/users (the page was renamed to "Users").
 */
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/customers")({
  beforeLoad: () => {
    throw redirect({ to: "/admin/users", search: { page: 1 } });
  },
  component: () => null,
});
