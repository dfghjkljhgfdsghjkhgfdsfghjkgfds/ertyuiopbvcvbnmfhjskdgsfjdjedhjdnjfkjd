import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState } from "@/components/admin/shared/AdminStates";
import { Construction } from "lucide-react";

export const Route = createFileRoute("/admin/settings/tax")({
  head: () => ({ meta: [{ title: "Tax Settings — LightMart Admin" }] }),
  component: function Page() {
    return (
      <div>
        <AdminPageHeader title="Tax" description="Configure tax settings." />
        <AdminEmptyState
          title="Coming in Step 4"
          description="Tax configuration will be implemented in the next step."
          icon={Construction}
        />
      </div>
    );
  },
});
