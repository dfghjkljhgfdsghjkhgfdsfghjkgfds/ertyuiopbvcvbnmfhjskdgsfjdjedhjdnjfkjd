import { createFileRoute, redirect } from "@tanstack/react-router";
import { storeConfig } from "@/config/store";
import { getSession } from "@/lib/auth-server";
import { AccountLayout } from "@/components/account/AccountLayout";
import { RequestList } from "@/components/account/RequestList";

/** MY CANCELLATIONS — ADS Wholesaler (/cancellations) */
export const Route = createFileRoute("/cancellations")({
  head: () => ({
    meta: [{ title: `My Cancellations — ${storeConfig.name}` }, { name: "robots", content: "noindex" }],
  }),
  beforeLoad: async ({ location }) => {
    const session = await getSession();
    if (!session.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href, tab: "login" } });
    }
  },
  component: () => (
    <AccountLayout>
      <h1 className="mb-3 text-2xl font-light">My Cancellations</h1>
      <RequestList type="cancel" />
    </AccountLayout>
  ),
});
