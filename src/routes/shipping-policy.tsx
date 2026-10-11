import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage, policyHead } from "@/components/content/PolicyPage";
import { loadBootstrap } from "@/lib/bootstrap-query";

/** SHIPPING POLICY — content from Admin → Settings → Pages */
export const Route = createFileRoute("/shipping-policy")({
  loader: ({ context }) => loadBootstrap(context.queryClient),
  head: ({ loaderData }) => policyHead("shipping", loaderData),
  component: () => <PolicyPage pageKey="shipping" />,
});
