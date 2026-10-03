import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState } from "@/components/admin/shared/AdminStates";
import { Construction } from "lucide-react";

export const Route = createFileRoute("/admin/admin-users")({
  head: () => ({ meta: [{ title: "Admin Users — LightMart Admin" }] }),
  component: function Page() {
    return (
      <div>
        <AdminPageHeader title="Admin Users" description="Manage admin team members." />
        <AdminEmptyState
          title="Coming in Step 4"
          description="Admin Users management will be fully implemented in the next step."
          icon={Construction}
        />
      </div>
    );
  },
});
