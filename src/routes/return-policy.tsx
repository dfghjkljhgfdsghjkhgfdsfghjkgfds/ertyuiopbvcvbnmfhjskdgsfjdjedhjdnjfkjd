import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage, policyHead } from "@/components/content/PolicyPage";
import { loadBootstrap } from "@/lib/bootstrap-query";

/** RETURN POLICY — content from Admin → Settings → Pages (customer requests live at /returns) */
export const Route = createFileRoute("/return-policy")({
  loader: ({ context }) => loadBootstrap(context.queryClient),
  head: ({ loaderData }) => policyHead("returns", loaderData),
  component: () => <PolicyPage pageKey="returns" />,
});
