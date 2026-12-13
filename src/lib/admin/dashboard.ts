/**
 * DASHBOARD SERVER FUNCTIONS — ADS Wholesaler Admin
 * All queries return real database data. No hardcoded numbers.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { DateRange } from "@/lib/db/repositories/dashboard.repo";

// ─── Date range presets ───────────────────────────────────────────────────────

export const DATE_PRESETS = ["today", "yesterday", "7d", "30d", "month", "custom"] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];

async function resolveRange(
  preset: DatePreset,
  customFrom?: string,
  customTo?: string,
): Promise<DateRange> {
  const { todayRange, yesterdayRange, last7DaysRange, last30DaysRange, thisMonthRange } =
    await import("@/lib/db/repositories/dashboard.repo");
  switch (preset) {
    case "today":
      return todayRange();
    case "yesterday":
      return yesterdayRange();
    case "7d":
      return last7DaysRange();
    case "30d":
      return last30DaysRange();
    case "month":
      return thisMonthRange();
    case "custom": {
      const now = new Date().toISOString();
      return {
        from: customFrom ?? now,
        to: customTo ?? now,
      };
    }
  }
}

// ─── Schema ───────────────────────────────────────────────────────────────────

const dashboardInputSchema = z.object({
  preset: z.enum(DATE_PRESETS).default("30d"),
  customFrom: z.string().optional(),
  customTo: z.string().optional(),
});

// ─── Server function ──────────────────────────────────────────────────────────

export const getDashboardData = createServerFn({ method: "GET" })
  .validator(dashboardInputSchema)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("@/lib/admin/auth.server");
    await requireAdmin();

    const range = await resolveRange(data.preset, data.customFrom, data.customTo);

    // Low-stock threshold from (cached) store settings, fall back to 5
    const { getServerStoreConfig } = await import("@/lib/orders");
    const stored = (await getServerStoreConfig()).display.lowStockThreshold;
    const threshold = typeof stored === "number" ? stored : 5;

    // ~20 queries against a distant database — reuse the result briefly
    // (cleared by any admin save or new order).
    const { dbGetDashboardData } = await import("@/lib/db/repositories/dashboard.repo");
    const { cached } = await import("@/lib/server-cache");
    const key =
      data.preset === "custom"
        ? `sf:dashboard:${range.from}:${range.to}:${threshold}`
        : `sf:dashboard:${data.preset}:${threshold}`;
    const dashboard = await cached(key, 30_000, () => dbGetDashboardData(range, threshold));

    return { dashboard, range, preset: data.preset };
  });
