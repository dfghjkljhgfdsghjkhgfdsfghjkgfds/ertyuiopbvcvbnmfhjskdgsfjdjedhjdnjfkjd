/**
 * ADMIN ADDRESS DATA SERVER FUNCTIONS — ADS Wholesaler
 * Admin → Address Data: overview, local levels, wards, localities (toles /
 * villages), customer suggestions, CSV / JSON import + export, import history.
 * Reads need `shipping.view`; every change needs `shipping.manage` and is
 * audit-logged (who / what / before / after). Safe to import from routes.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function guard(permission: "shipping.view" | "shipping.manage") {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, permission);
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

const repo = () => import("@/lib/db/repositories/locations.repo");
const id = z.string().min(1).max(160);
const aliases = z.array(z.string().trim().min(1).max(120)).max(30);

// ─── Overview ─────────────────────────────────────────────────────────────────

export const getLocationOverview = createServerFn({ method: "GET" }).handler(async () => {
  await guard("shipping.view");
  const r = await repo();
  const [overview, ref] = await Promise.all([r.getLocationOverview(), r.getLocationReference()]);
  return {
    overview,
    provinces: ref.provinces,
    districts: ref.districts.map((d) => ({
      ...d,
      localLevelCount: ref.areas.filter((a) => a.districtId === d.id).length,
    })),
  };
});

// ─── Local levels & wards ────────────────────────────────────────────────────

export const listLocalLevels = createServerFn({ method: "GET" })
  .validator(z.object({ districtId: id }))
  .handler(async ({ data }) => {
    await guard("shipping.view");
    return (await repo()).listAdminLocalLevels(data.districtId);
  });

const localLevelSchema = z.object({
  districtId: id,
  name: z.string().trim().min(2, "Name is required").max(120),
  nameNe: z.string().trim().max(120).nullable(),
  type: z.enum(["metropolitan", "sub_metropolitan", "municipality", "rural_municipality", "area"]),
  code: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Official code is 5 digits (e.g. 30601)")
    .nullable(),
  aliases,
  wardCount: z.number().int().min(1).max(99).nullable(),
  isActive: z.boolean(),
  verification: z.enum(["verified", "unverified"]),
});
export type LocalLevelFormValues = z.infer<typeof localLevelSchema>;

export const saveLocalLevelFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: id.nullable(), localLevel: localLevelSchema }))
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    const { id: savedId, before } = await (await repo()).saveLocalLevel(data.id, data.localLevel);
    await audit({
      userId: admin.id,
      action: before?.stored ? "update" : "create",
      resource: "location_areas",
      resourceId: savedId,
      oldValue: before,
      newValue: data.localLevel,
    });
    return { success: true as const, id: savedId };
  });

export const listWardsFn = createServerFn({ method: "GET" })
  .validator(z.object({ areaId: id }))
  .handler(async ({ data }) => {
    await guard("shipping.view");
    return (await repo()).listWards(data.areaId);
  });

export const setWardActiveFn = createServerFn({ method: "POST" })
  .validator(
    z.object({ areaId: id, number: z.number().int().min(1).max(99), isActive: z.boolean() }),
  )
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    await (await repo()).setWardActive(data.areaId, data.number, data.isActive);
    await audit({
      userId: admin.id,
      action: "update",
      resource: "location_wards",
      resourceId: `${data.areaId}-w${data.number}`,
      newValue: { isActive: data.isActive },
    });
    return { success: true };
  });

export const setDistrictActiveFn = createServerFn({ method: "POST" })
  .validator(z.object({ id, isActive: z.boolean() }))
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

export const locationDependentsFn = createServerFn({ method: "GET" })
  .validator(z.object({ areaId: id.optional(), localityId: id.optional() }))
  .handler(async ({ data }) => {
    await guard("shipping.view");
    return (await repo()).locationDependents({
      ...(data.areaId ? { areaId: data.areaId } : {}),
      ...(data.localityId ? { localityId: data.localityId } : {}),
    });
  });

// ─── Localities ───────────────────────────────────────────────────────────────

export const listLocalitiesAdmin = createServerFn({ method: "GET" })
  .validator(
    z.object({
      districtId: id.nullable().optional(),
      areaId: id.nullable().optional(),
      q: z.string().trim().max(60).nullable().optional(),
      status: z.enum(["active", "inactive", "unverified", "all"]).optional(),
      page: z.number().int().min(0).max(10_000),
    }),
  )
  .handler(async ({ data }) => {
    await guard("shipping.view");
    return (await repo()).listAdminLocalities({ ...data, pageSize: 50 });
  });

const localitySchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  nameNe: z.string().trim().max(120).nullable(),
  aliases,
  type: z.enum([
    "neighbourhood",
    "suburb",
    "village",
    "hamlet",
    "locality",
    "town",
    "city",
    "tole",
    "settlement",
    "other",
  ]),
  districtId: id,
  areaId: id.nullable(),
  wardNumber: z.number().int().min(1).max(99).nullable(),
  lat: z.number().min(26.2).max(30.6).nullable(),
  lng: z.number().min(79.9).max(88.3).nullable(),
  verification: z.enum(["verified", "source", "unverified"]),
  isActive: z.boolean(),
});
export type LocalityFormValues = z.infer<typeof localitySchema>;

export const saveLocalityFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: id.nullable(), locality: localitySchema }))
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    const { id: savedId, before } = await (await repo()).saveLocality(data.id, data.locality);
    await audit({
      userId: admin.id,
      action: before ? "update" : "create",
      resource: "location_localities",
      resourceId: savedId,
      oldValue: before,
      newValue: data.locality,
    });
    return { success: true as const, id: savedId };
  });

export const mergeLocalitiesFn = createServerFn({ method: "POST" })
  .validator(z.object({ fromId: id, intoId: id }))
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    await (await repo()).mergeLocalities(data.fromId, data.intoId);
    await audit({
      userId: admin.id,
      action: "update",
      resource: "location_localities",
      resourceId: data.fromId,
      newValue: { mergedInto: data.intoId },
    });
    return { success: true };
  });

/** Locality picker for admin forms (merge target, zone rules). */
export const searchLocalitiesAdmin = createServerFn({ method: "GET" })
  .validator(
    z.object({
      q: z.string().trim().max(60),
      districtId: id.nullable().optional(),
      areaId: id.nullable().optional(),
    }),
  )
  .handler(async ({ data }) => {
    await guard("shipping.view");
    const r = await (await repo()).searchAddress(data.q, data, 25);
    return r.hits.filter((h) => h.kind === "locality");
  });

// ─── Customer suggestions ────────────────────────────────────────────────────

export const listLocationSuggestions = createServerFn({ method: "GET" })
  .validator(
    z.object({
      status: z.enum(["pending", "approved", "rejected", "merged"]),
      page: z.number().int().min(0).max(10_000),
    }),
  )
  .handler(async ({ data }) => {
    await guard("shipping.view");
    return (await repo()).listSuggestions(data.status, data.page, 50);
  });

export const reviewLocationSuggestion = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id,
      decision: z.discriminatedUnion("action", [
        z.object({ action: z.literal("approve"), locality: localitySchema }),
        z.object({ action: z.literal("merge"), intoLocalityId: id }),
        z.object({ action: z.literal("reject") }),
      ]),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    const result = await (await repo()).reviewSuggestion(data.id, data.decision, admin.id);
    await audit({
      userId: admin.id,
      action: "update",
      resource: "location_suggestions",
      resourceId: data.id,
      newValue: { ...data.decision, localityId: result.localityId },
    });
    return { success: true as const, ...result };
  });

// ─── Import / export ─────────────────────────────────────────────────────────

const MAX_IMPORT_CHARS = 12_000_000; // ~12 MB of text
const importInput = z.object({
  level: z.enum(["local_levels", "localities"]),
  format: z.enum(["csv", "json"]),
  text: z
    .string()
    .min(1, "The file is empty.")
    .max(MAX_IMPORT_CHARS, "The file is too large (max 12 MB)."),
});

export const previewLocationImportFn = createServerFn({ method: "POST" })
  .validator(importInput)
  .handler(async ({ data }) => {
    await guard("shipping.manage");
    return (await repo()).previewLocationImport(data.level, data.format, data.text);
  });

export const applyLocationImportFn = createServerFn({ method: "POST" })
  .validator(
    importInput.extend({
      meta: z.object({
        fileName: z.string().trim().max(200).nullable(),
        sourceName: z.string().trim().min(2, "Name the source of this data").max(200),
        sourceUrl: z.string().trim().url("Enter a valid URL").max(500).nullable(),
        license: z.string().trim().max(200).nullable(),
        datasetVersion: z.string().trim().max(80).nullable(),
      }),
      /** The admin saw the preview and confirmed it */
      confirmed: z.literal(true),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await guard("shipping.manage");
    const result = await (
      await repo()
    ).applyLocationImport(data.level, data.format, data.text, data.meta, admin.id);
    await audit({
      userId: admin.id,
      action: "create",
      resource: "location_import_batches",
      resourceId: result.batchId,
      newValue: { level: data.level, ...data.meta, ...result },
    });
    return result;
  });

export const listLocationImports = createServerFn({ method: "GET" }).handler(async () => {
  await guard("shipping.view");
  return (await repo()).listImportBatches();
});

export const getLocationImportErrors = createServerFn({ method: "GET" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    await guard("shipping.view");
    return (await repo()).getImportBatchErrors(data.id);
  });

export const exportLocationsFn = createServerFn({ method: "GET" })
  .validator(
    z.object({
      level: z.enum(["local_levels", "localities"]),
      format: z.enum(["csv", "json"]),
      districtId: id.nullable(),
    }),
  )
  .handler(async ({ data }) => {
    await guard("shipping.view");
    return (await repo()).exportLocations(data.level, data.format, data.districtId);
  });
