/**
 * NEW PRODUCT — redirect to the shared form
 */
import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/admin/products/new")({
  component: () => null,
  beforeLoad: () => {
    throw redirect({ to: "/admin/products/$id", params: { id: "new" } });
  },
});
