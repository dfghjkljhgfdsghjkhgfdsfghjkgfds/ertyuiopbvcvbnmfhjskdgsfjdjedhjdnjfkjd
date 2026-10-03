import { createFileRoute } from "@tanstack/react-router";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState } from "@/components/admin/shared/AdminStates";
import { Construction } from "lucide-react";

export const Route = createFileRoute("/admin/settings/shipping")({
  head: () => ({ meta: [{ title: "Shipping Settings — LightMart Admin" }] }),
  component: function Page() {
    return (
      <div>
        <AdminPageHeader title="Shipping" description="Configure shipping settings." />
        <AdminEmptyState
          title="Coming in Step 4"
          description="Shipping configuration will be implemented in the next step."
          icon={Construction}
        />
      </div>
    );
  },
});
