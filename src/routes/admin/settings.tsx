import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { Settings as SettingsIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState, AdminTableSkeleton } from "@/components/admin/shared/AdminStates";
import { z } from "zod";

export const getSettings = createServerFn({ method: "GET" })
  .handler(async () => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "products.view"); // Assuming general admin permission

    const { db } = await import("@/lib/db/client");
    const { storeSettings } = await import("@/lib/db/schema/store");
    
    const rows = await db.select().from(storeSettings);
    return { rows };
  });

export const Route = createFileRoute("/admin/settings")({
  head: () => ({ meta: [{ title: "Settings — LightMart Admin" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => getSettings(),
    staleTime: 30_000,
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Store Settings"
        description="Manage your global store configuration."
      />

      {isError && <AdminErrorState onRetry={() => refetch()} />}

      <div className="rounded-xl border border-border bg-card overflow-hidden p-6 max-w-3xl">
        {isLoading ? (
          <AdminTableSkeleton rows={4} cols={2} />
        ) : (
          <div className="space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-border">
              <SettingsIcon className="size-5 text-muted-foreground" />
              <h2 className="text-lg font-semibold">General configuration</h2>
            </div>
            
            <div className="grid gap-4">
              {data?.rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No settings configured yet.</p>
              ) : (
                data?.rows.map((setting) => (
                  <div key={setting.key} className="grid grid-cols-[1fr_2fr] gap-4 items-center">
                    <div>
                      <p className="text-sm font-medium text-foreground">{setting.key}</p>
                      {setting.description && <p className="text-xs text-muted-foreground">{setting.description}</p>}
                    </div>
                    <div>
                      <input 
                        type="text" 
                        defaultValue={setting.value} 
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                        readOnly
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <div className="pt-4 flex justify-end">
               <button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground opacity-50 cursor-not-allowed">
                  Save Changes
               </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
