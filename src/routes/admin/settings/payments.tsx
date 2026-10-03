import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState } from "@/components/admin/shared/AdminStates";
import { Construction } from "lucide-react";

export const Route = createFileRoute("/admin/settings/payments")({
  head: () => ({ meta: [{ title: "Payment Methods Settings — LightMart Admin" }] }),
  component: function Page() {
    return (
      <div>
        <AdminPageHeader title="Payment Methods" description="Configure payments settings." />
        <AdminEmptyState
          title="Coming in Step 4"
          description="Payment Methods configuration will be implemented in the next step."
          icon={Construction}
        />
      </div>
    );
  },
});
