import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage, policyHead } from "@/components/content/PolicyPage";
import { loadBootstrap } from "@/lib/bootstrap-query";

/** TERMS & CONDITIONS — content from Admin → Settings → Pages */
export const Route = createFileRoute("/terms")({
  loader: ({ context }) => loadBootstrap(context.queryClient),
  head: ({ loaderData }) => policyHead("terms", loaderData),
  component: () => <PolicyPage pageKey="terms" />,
});
