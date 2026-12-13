/**
 * ADMIN SETTINGS SERVER FUNCTIONS — ADS Wholesaler
 * Safe to import from route files; server-only modules are lazy-imported.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { StoreConfig } from "@/config/store";

/** Current effective store config (DB values merged over static defaults). */
export const getAdminStoreConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<StoreConfig> => {
    const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
    const admin = await requireAdmin();
    await requirePermission(admin, "settings.view");
    const { getServerStoreConfig } = await import("@/lib/orders");
    return getServerStoreConfig();
  },
);

export const saveAdminSettings = createServerFn({ method: "POST" })
  .validator(z.object({ values: z.record(z.string(), z.unknown()) }))
  .handler(
    async ({
      data,
    }): Promise<{ success: true } | { success: false; errors: Record<string, string> }> => {
      const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
      const admin = await requireAdmin();
      await requirePermission(admin, "settings.update");

      const { validateSettings } = await import("./settings-schema");
      const result = validateSettings(data.values);
      if (!result.ok) return { success: false, errors: result.errors };

      const { dbSaveSettings } = await import("@/lib/db/repositories/settings.repo");
      const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
      await dbSaveSettings(result.data, admin.id);
      await writeAuditLog({
        userId: admin.id,
        action: "update",
        resource: "settings",
        newValue: result.data,
      });
      return { success: true };
    },
  );
