import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage, policyHead } from "@/components/content/PolicyPage";
import { loadBootstrap } from "@/lib/bootstrap-query";

/** PRIVACY POLICY — content from Admin → Settings → Pages */
export const Route = createFileRoute("/privacy")({
  loader: ({ context }) => loadBootstrap(context.queryClient),
  head: ({ loaderData }) => policyHead("privacy", loaderData),
  component: () => <PolicyPage pageKey="privacy" />,
});
