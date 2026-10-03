import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState } from "@/components/admin/shared/AdminStates";
import { Construction } from "lucide-react";

export const Route = createFileRoute("/admin/roles")({
  head: () => ({ meta: [{ title: "Roles & Permissions — LightMart Admin" }] }),
  component: function Page() {
    return (
      <div>
        <AdminPageHeader title="Roles & Permissions" description="Configure admin roles." />
        <AdminEmptyState
          title="Coming in Step 4"
          description="Roles & Permissions management will be fully implemented in the next step."
          icon={Construction}
        />
      </div>
    );
  },
});
