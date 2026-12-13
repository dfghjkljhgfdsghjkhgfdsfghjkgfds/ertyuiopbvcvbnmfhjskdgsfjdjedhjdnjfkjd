/**
 * ADMIN SHIPPING / POLICY SERVER FUNCTIONS — ADS Wholesaler
 * Delivery zones, return policies and address reference data.
 * Every mutation checks permissions server-side and is audit-logged
 * (before / after values). Safe to import from route files.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function guard(permission: string) {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, permission as Parameters<typeof requirePermission>[1]);
  return admin;
}

async function audit(entry: {
  userId: string;
  action: "create" | "update" | "delete";
  resource: string;
  resourceId: string;
  oldValue?: unknown;
  newValue?: unknown;
}) {
  const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
  await writeAuditLog(entry as Parameters<typeof writeAuditLog>[0]);
}

// ─── Delivery zones ───────────────────────────────────────────────────────────

export const listDeliveryZones = createServerFn({ method: "GET" }).handler(async () => {
  await guard("shipping.view");
  const repo = await import("@/lib/db/repositories/shipping.repo");
  const [zones, tree] = await Promise.all([repo.dbListZones(), repo.dbGetLocationTree()]);
  // Names for tole rules (zone rows only store the id)
  const { getLocality } = await import("@/lib/db/repositories/locations.repo");
  const ids = [
    ...new Set(zones.flatMap((z) => z.locations.map((l) => l.localityId)).filter(Boolean)),
  ];
  const localityNames: Record<string, string> = {};
  for (const id of ids as string[]) {
    const l = await getLocality(id);
    localityNames[id] = l ? l.name : `${id} (removed)`;
  }
  return { zones, tree, localityNames };
});

const locationRef = z
  .object({
    provinceId: z.string().max(80).nullable(),
    districtId: z.string().max(80).nullable(),
    areaId: z.string().max(160).nullable(),
    /** With areaId: one ward of that municipality */
    wardNumber: z.number().int().min(1).max(99).nullable().optional(),
    /** Alone: one tole / village */
    localityId: z.string().max(160).nullable().optional(),
  })
  .refine(
    (l) =>
      l.localityId
        ? !l.provinceId && !l.districtId && !l.areaId && !l.wardNumber
        : [l.provinceId, l.districtId, l.areaId].filter(Boolean).length === 1 &&
          (!l.wardNumber || !!l.areaId),
    "Each rule must be a province, a district, a municipality, a ward of a municipality or a tole",
  );

const zoneSchema = z
  .object({
    name: z.string().trim().min(2, "Name is required").max(80),
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Z0-9_]+$/, "Use capital letters, digits and _ (e.g. KTM_VALLEY)"),
    description: z.string().trim().max(300).nullable(),
    priority: z.number().int().min(-100).max(1000),
    isActive: z.boolean(),
    isFallback: z.boolean(),
    minDays: z.number().int().min(0, "Can't be negative").max(60),
    maxDays: z.number().int().min(0).max(60),
    standardCharge: z.number().min(0, "Charge can't be negative").max(100_000),
    freeShippingAbove: z.number().min(0).max(10_000_000).nullable(),
    sortOrder: z.number().int().min(0).max(1000),
    locations: z.array(locationRef).max(1000),
  })
  .refine((z) => z.maxDays >= z.minDays, { path: ["maxDays"], message: "Must be ≥ minimum days" })
  .refine((z) => z.isFallback || z.locations.length > 0, {
    path: ["locations"],
    message: "Add at least one province, district or area (or make this the fallback zone)",
  });

export type ZoneFormValues = z.infer<typeof zoneSchema>;

export const saveDeliveryZone = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(80).nullable(), zone: zoneSchema }))
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    const repo = await import("@/lib/db/repositories/shipping.repo");
    const before = data.id ? await repo.dbGetZone(data.id) : null;
    if (data.id && !before) throw new Error("Zone not found.");
    try {
      const id = await repo.dbSaveZone(data.id, data.zone);
      await audit({
        userId: admin.id,
        action: data.id ? "update" : "create",
        resource: "delivery_zones",
        resourceId: id,
        oldValue: before,
        newValue: data.zone,
      });
      return { success: true as const, id };
    } catch (err) {
      const { isUniqueViolation } = await import("@/lib/db/errors");
      if (isUniqueViolation(err)) throw new Error("Another zone already uses this code.");
      throw err;
    }
  });

export const archiveDeliveryZone = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    const repo = await import("@/lib/db/repositories/shipping.repo");
    const before = await repo.dbGetZone(data.id);
    if (!before) throw new Error("Zone not found.");
    await repo.dbArchiveZone(data.id);
    await audit({
      userId: admin.id,
      action: "delete",
      resource: "delivery_zones",
      resourceId: data.id,
      oldValue: before,
    });
    return { success: true };
  });

// ─── Return policies ──────────────────────────────────────────────────────────

export const listReturnPolicies = createServerFn({ method: "GET" }).handler(async () => {
  await guard("policies.view");
  const { dbListReturnPolicies } = await import("@/lib/db/repositories/shipping.repo");
  return dbListReturnPolicies();
});

const policySchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  returnDays: z.number().int().min(0, "Can't be negative").max(365),
  changeOfMind: z.boolean(),
  damaged: z.boolean(),
  defective: z.boolean(),
  wrongItem: z.boolean(),
  missingParts: z.boolean(),
  requiresUnused: z.boolean(),
  requiresOriginalPackaging: z.boolean(),
  requiresTags: z.boolean(),
  returnShippingPaidBy: z.enum(["customer", "store"]),
  description: z.string().trim().max(1000).nullable(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000),
});

export type ReturnPolicyFormValues = z.infer<typeof policySchema>;

export const saveReturnPolicy = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(80).nullable(), policy: policySchema }))
  .handler(async ({ data }) => {
    const admin = await guard("policies.manage");
    if (data.policy.isDefault && !data.policy.isActive) {
      throw new Error("The default policy must be active.");
    }
    const repo = await import("@/lib/db/repositories/shipping.repo");
    const before = data.id ? await repo.dbGetReturnPolicy(data.id) : null;
    if (data.id && !before) throw new Error("Policy not found.");
    const id = await repo.dbSaveReturnPolicy(data.id, data.policy);
    await audit({
      userId: admin.id,
      action: data.id ? "update" : "create",
      resource: "return_policies",
      resourceId: id,
      oldValue: before,
      newValue: data.policy,
    });
    return { success: true as const, id };
  });

export const archiveReturnPolicy = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const admin = await guard("policies.manage");
    const repo = await import("@/lib/db/repositories/shipping.repo");
    const before = await repo.dbGetReturnPolicy(data.id);
    if (!before) throw new Error("Policy not found.");
    if (before.isDefault)
      throw new Error("Choose another default policy before deleting this one.");
    await repo.dbArchiveReturnPolicy(data.id);
    await audit({
      userId: admin.id,
      action: "delete",
      resource: "return_policies",
      resourceId: data.id,
      oldValue: before,
    });
    return { success: true };
  });

// ─── Address reference data ──────────────────────────────────────────────────

export const listLocationAdmin = createServerFn({ method: "GET" }).handler(async () => {
  await guard("shipping.view");
  const repo = await import("@/lib/db/repositories/shipping.repo");
  const [provinces, districts] = await Promise.all([
    repo.dbAllProvinces(),
    repo.dbAllDistrictsWithCounts(),
  ]);
  return { provinces, districts };
});

export const listDistrictAreas = createServerFn({ method: "GET" })
  .validator(z.object({ districtId: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    await guard("shipping.view");
    const { dbListAreas } = await import("@/lib/db/repositories/shipping.repo");
    return dbListAreas(data.districtId);
  });

export const saveArea = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().max(160).nullable(),
      area: z.object({
        districtId: z.string().min(1).max(80),
        name: z.string().trim().min(2, "Name is required").max(120),
        type: z.enum([
          "metropolitan",
          "sub_metropolitan",
          "municipality",
          "rural_municipality",
          "area",
        ]),
        isActive: z.boolean(),
      }),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    const repo = await import("@/lib/db/repositories/shipping.repo");
    try {
      const id = await repo.dbSaveArea(data.id, data.area);
      await audit({
        userId: admin.id,
        action: data.id ? "update" : "create",
        resource: "location_areas",
        resourceId: id,
        newValue: data.area,
      });
      return { success: true as const, id };
    } catch (err) {
      const { isUniqueViolation } = await import("@/lib/db/errors");
      if (isUniqueViolation(err))
        throw new Error("This district already has an area with that name.");
      throw err;
    }
  });

export const deleteArea = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(160) }))
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    const { dbDeleteArea } = await import("@/lib/db/repositories/shipping.repo");
    const result = await dbDeleteArea(data.id);
    await audit({
      userId: admin.id,
      action: "delete",
      resource: "location_areas",
      resourceId: data.id,
    });
    return { result };
  });

export const setDistrictActive = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(80), isActive: z.boolean() }))
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    const { dbSetDistrictActive } = await import("@/lib/db/repositories/shipping.repo");
    await dbSetDistrictActive(data.id, data.isActive);
    await audit({
      userId: admin.id,
      action: "update",
      resource: "location_districts",
      resourceId: data.id,
      newValue: { isActive: data.isActive },
    });
    return { success: true };
  });

// ─── Options for the product / category forms ────────────────────────────────

export const getFulfilmentOptions = createServerFn({ method: "GET" }).handler(async () => {
  await guard("products.view");
  const repo = await import("@/lib/db/repositories/shipping.repo");
  const [zones, policies] = await Promise.all([repo.dbListZones(), repo.dbListReturnPolicies()]);
  return {
    zones: zones.map((z) => ({
      id: z.id,
      name: z.name,
      isActive: z.isActive,
      isFallback: z.isFallback,
      minDays: z.minDays,
      maxDays: z.maxDays,
      standardCharge: z.standardCharge,
    })),
    policies: policies
      .filter((p) => p.isActive)
      .map((p) => ({ id: p.id, name: p.name, returnDays: p.returnDays, isDefault: p.isDefault })),
  };
});
