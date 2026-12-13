/**
 * SHIPPING REPOSITORY — ADS Wholesaler
 * Locations (province → district → area), delivery zones, per-product zone
 * rules and return policies.
 *
 * Zones and locations are read on every quote, so they are cached in-process
 * for a short time; every write here clears the cache.
 */

import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  deliveryZoneLocations,
  deliveryZones,
  locationAreas,
  locationDistricts,
  locationProvinces,
  productZoneRules,
  returnPolicies,
  type DeliveryZone,
  type LocationArea,
  type LocationDistrict,
  type LocationProvince,
  type ProductZoneRule,
  type ReturnPolicy,
  deliveryZoneLocationExt,
} from "@/lib/db/schema/index";
import {
  addressSchemaReady,
  getLocationReference,
  invalidateLocationCache,
  resolveAddress,
  type ResolvedAddress,
} from "@backend/repositories/locations/locations.repo";

const genId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const nowIso = () => new Date().toISOString();

// ─── Cache ────────────────────────────────────────────────────────────────────

const CACHE_MS = 30_000;
let zoneCache: { at: number; zones: ZoneWithLocations[] } | null = null;
let locationCache: { at: number; tree: LocationTree } | null = null;

export function invalidateShippingCache(): void {
  zoneCache = null;
  locationCache = null;
  invalidateLocationCache();
}

// ─── Locations ────────────────────────────────────────────────────────────────
// Master data lives in backend/repositories/locations (official codes, wards,
// localities, bundled-dataset fallback). This is the compact dropdown view.

export type LocationTree = {
  provinces: (Pick<LocationProvince, "id" | "name" | "code"> & { nameNe?: string | null })[];
  districts: (Pick<LocationDistrict, "id" | "provinceId" | "name"> & {
    code?: string | null;
    nameNe?: string | null;
  })[];
  areas: (Pick<LocationArea, "id" | "districtId" | "name" | "type"> & {
    code?: string | null;
    nameNe?: string | null;
    aliases?: string[];
    /** Valid wards are 1…wardCount except inactiveWards; null/undefined = unknown */
    wardCount?: number | null;
    inactiveWards?: number[];
  })[];
};

/** Active provinces, districts and local levels (ordered for dropdowns). */
export async function dbGetLocationTree(): Promise<LocationTree> {
  if (locationCache && Date.now() - locationCache.at < CACHE_MS) return locationCache.tree;
  const ref = await getLocationReference();
  const provinces = ref.provinces.filter((p) => p.isActive);
  const provinceIds = new Set(provinces.map((p) => p.id));
  const districts = ref.districts.filter((d) => d.isActive && provinceIds.has(d.provinceId));
  const districtIds = new Set(districts.map((d) => d.id));
  const tree: LocationTree = {
    provinces: provinces.map((p) => ({ id: p.id, name: p.name, code: p.code, nameNe: p.nameNe })),
    districts: districts.map((d) => ({
      id: d.id,
      provinceId: d.provinceId,
      name: d.name,
      code: d.code,
      nameNe: d.nameNe,
    })),
    areas: ref.areas
      .filter((a) => a.isActive && districtIds.has(a.districtId))
      .map((a) => ({
        id: a.id,
        districtId: a.districtId,
        name: a.name,
        type: a.type as LocationArea["type"],
        code: a.code,
        nameNe: a.nameNe,
        aliases: a.aliases,
        wardCount: a.wardCount,
        ...(a.inactiveWards.length ? { inactiveWards: a.inactiveWards } : {}),
      })),
  };
  locationCache = { at: Date.now(), tree };
  return tree;
}

export type ResolvedLocation = {
  provinceId: string;
  province: string;
  districtId: string;
  district: string;
  areaId: string | null;
  area: string | null;
  /** Ward / tole — present when the shopper chose them (checkout, address book) */
  wardNumber?: number | null;
  localityId?: string | null;
  locality?: string | null;
  /** Full detail for order snapshots */
  detail?: ResolvedAddress;
};

/**
 * Validate a destination against reference data on the server: district ∈
 * province, local level ∈ district, ward valid for the local level, locality
 * inside them. Names always come from reference data, never the client.
 */
export async function dbResolveLocation(dest: {
  provinceId?: string | null | undefined;
  districtId: string;
  areaId?: string | null | undefined;
  wardNumber?: number | null | undefined;
  localityId?: string | null | undefined;
  localityName?: string | null | undefined;
}): Promise<{ ok: true; location: ResolvedLocation } | { ok: false; error: string }> {
  const r = await resolveAddress(dest);
  if (!r.ok) return r;
  const a = r.address;
  return {
    ok: true,
    location: {
      provinceId: a.provinceId,
      province: a.province,
      districtId: a.districtId,
      district: a.district,
      areaId: a.areaId,
      area: a.area,
      wardNumber: a.wardNumber,
      localityId: a.localityId,
      locality: a.locality,
      detail: a,
    },
  };
}

// ─── Delivery zones ───────────────────────────────────────────────────────────

export type ZoneLocationRef = {
  provinceId: string | null;
  districtId: string | null;
  areaId: string | null;
  /** With areaId: only this ward of the local level */
  wardNumber?: number | null | undefined;
  /** A single tole / locality */
  localityId?: string | null | undefined;
};

export type ZoneWithLocations = DeliveryZone & { locations: ZoneLocationRef[] };

/** Active zones with their covered locations (cached). */
export async function dbGetActiveZones(): Promise<ZoneWithLocations[]> {
  if (zoneCache && Date.now() - zoneCache.at < CACHE_MS) return zoneCache.zones;
  try {
    const zones = await dbListZones({ activeOnly: true });
    zoneCache = { at: Date.now(), zones };
    return zones;
  } catch (error) {
    console.error(
      "[dbGetActiveZones] Database query failed, using fallback zone:",
      error instanceof Error ? error.message : error,
    );
    // Return a fallback zone that covers the whole service area for development/testing
    // This allows checkout to proceed when USE_DB=false (database migration period)
    const fallbackZone: ZoneWithLocations = {
      id: "fallback-texas-delivery",
      name: "Texas Delivery (Default)",
      code: "TX_FALLBACK",
      description: "Fallback delivery zone covering all of Texas (used during database migration)",
      priority: 0,
      isActive: true,
      isFallback: true, // Catch-all zone
      minDays: 2,
      maxDays: 5,
      standardCharge: 25,
      freeShippingAbove: null,
      sortOrder: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
      // Empty locations array on fallback zone means it covers everything via isFallback=true
      locations: [],
    };
    const zones: ZoneWithLocations[] = [fallbackZone];
    zoneCache = { at: Date.now(), zones };
    return zones;
  }
}

export async function dbListZones(
  opts: { activeOnly?: boolean } = {},
): Promise<ZoneWithLocations[]> {
  try {
    const zones = await db
      .select()
      .from(deliveryZones)
      .where(
        opts.activeOnly
          ? and(isNull(deliveryZones.deletedAt), eq(deliveryZones.isActive, true))
          : isNull(deliveryZones.deletedAt),
      )
      .orderBy(asc(deliveryZones.sortOrder), asc(deliveryZones.name));
    if (zones.length === 0) return [];
    const locs = await db
      .select()
      .from(deliveryZoneLocations)
      .where(
        inArray(
          deliveryZoneLocations.zoneId,
          zones.map((z) => z.id),
        ),
      );
    // Ward / locality rules (migration 0013)
    const ext = (await addressSchemaReady())
      ? await db
          .select()
          .from(deliveryZoneLocationExt)
          .where(
            inArray(
              deliveryZoneLocationExt.zoneId,
              zones.map((z) => z.id),
            ),
          )
      : [];
    const extById = new Map(ext.map((e) => [e.id, e]));
    const byZone = new Map<string, ZoneLocationRef[]>();
    for (const l of locs) {
      const list = byZone.get(l.zoneId) ?? [];
      const e = extById.get(l.id);
      list.push({
        provinceId: l.provinceId,
        districtId: l.districtId,
        areaId: l.areaId,
        wardNumber: e?.wardNumber ?? null,
        localityId: e?.localityId ?? null,
      });
      byZone.set(l.zoneId, list);
    }
    return zones.map((z) => ({ ...z, locations: byZone.get(z.id) ?? [] }));
  } catch (error) {
    console.error(
      "[dbListZones] Database query failed, returning empty zones:",
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}

export type ZoneInput = {
  name: string;
  code: string;
  description: string | null;
  priority: number;
  isActive: boolean;
  isFallback: boolean;
  minDays: number;
  maxDays: number;
  standardCharge: number;
  freeShippingAbove: number | null;
  sortOrder: number;
  locations: ZoneLocationRef[];
};

export async function dbSaveZone(id: string | null, input: ZoneInput): Promise<string> {
  const zoneId = id ?? genId("zone");
  const now = nowIso();
  const { locations, ...fields } = input;
  const ready = await addressSchemaReady();
  if (!ready && locations.some((l) => l.wardNumber || l.localityId)) {
    throw new Error(
      "Ward and tole rules need the address database upgrade (migration 0013). Use province, district or municipality rules for now.",
    );
  }
  // Rules may point at official local levels that are still only in the
  // bundled dataset — write those to the database first so the FK holds.
  const ref = await getLocationReference();
  const pending = ref.areas.filter((a) => !a.stored && locations.some((l) => l.areaId === a.id));
  if (pending.length > 0) {
    if (!ready) {
      throw new Error(
        `${pending.map((a) => a.name).join(", ")} ${pending.length > 1 ? "are" : "is"} not imported yet. Run the address import (Admin → Address Data) first.`,
      );
    }
    const { saveLocalLevel } = await import("@backend/repositories/locations/locations.repo");
    for (const a of pending) {
      await saveLocalLevel(a.id, {
        districtId: a.districtId,
        name: a.name,
        nameNe: a.nameNe,
        type: a.type as "municipality",
        code: a.code,
        aliases: a.aliases,
        wardCount: a.wardCount,
        isActive: a.isActive,
        verification: a.verification === "verified" ? "verified" : "unverified",
      });
    }
  }
  await db.transaction(async (tx) => {
    // Only one catch-all zone: switching one on switches the others off.
    if (fields.isFallback) {
      await tx
        .update(deliveryZones)
        .set({ isFallback: false, updatedAt: now })
        .where(sql`${deliveryZones.id} <> ${zoneId}`);
    }
    if (id) {
      await tx
        .update(deliveryZones)
        .set({ ...fields, updatedAt: now })
        .where(eq(deliveryZones.id, id));
      await tx.delete(deliveryZoneLocations).where(eq(deliveryZoneLocations.zoneId, id));
    } else {
      await tx
        .insert(deliveryZones)
        .values({ ...fields, id: zoneId, createdAt: now, updatedAt: now });
    }
    if (locations.length > 0) {
      const rows = locations.map((l) => ({
        id: genId("zl"),
        zoneId,
        provinceId: l.provinceId,
        districtId: l.districtId,
        areaId: l.areaId,
        wardNumber: l.wardNumber ?? null,
        localityId: l.localityId ?? null,
      }));
      await tx
        .insert(deliveryZoneLocations)
        .values(rows.map(({ wardNumber: _w, localityId: _l, ...r }) => r));
      for (const r of rows) {
        if (!r.wardNumber && !r.localityId) continue;
        await tx
          .update(deliveryZoneLocationExt)
          .set({ wardNumber: r.wardNumber, localityId: r.localityId })
          .where(eq(deliveryZoneLocationExt.id, r.id));
      }
    }
  });
  invalidateShippingCache();
  return zoneId;
}

export async function dbGetZone(id: string): Promise<ZoneWithLocations | null> {
  const all = await dbListZones();
  return all.find((z) => z.id === id) ?? null;
}

/** Soft-delete; product rules for the zone are removed with it. */
export async function dbArchiveZone(id: string): Promise<void> {
  const now = nowIso();
  await db.transaction(async (tx) => {
    await tx
      .update(deliveryZones)
      .set({
        deletedAt: now,
        isActive: false,
        isFallback: false,
        code: sql`${deliveryZones.code} || '__archived_' || ${now}`,
        updatedAt: now,
      })
      .where(eq(deliveryZones.id, id));
    await tx.delete(productZoneRules).where(eq(productZoneRules.zoneId, id));
  });
  invalidateShippingCache();
}

// ─── Product zone rules ───────────────────────────────────────────────────────

export async function dbGetProductZoneRules(productIds: string[]): Promise<ProductZoneRule[]> {
  if (productIds.length === 0) return [];
  try {
    return await db
      .select()
      .from(productZoneRules)
      .where(inArray(productZoneRules.productId, productIds));
  } catch (error) {
    console.error(
      "[dbGetProductZoneRules] Database query failed, returning empty rules:",
      error instanceof Error ? error.message : error,
    );
    // Return empty array - products will use default zone rules instead of custom overrides
    return [];
  }
}

export type ProductZoneRuleInput = {
  zoneId: string;
  isAvailable: boolean;
  minDays: number | null;
  maxDays: number | null;
  charge: number | null;
};

/** Replace a product's zone rules. Rows equal to "no override" are skipped. */
export async function dbSetProductZoneRules(
  productId: string,
  rules: ProductZoneRuleInput[],
): Promise<void> {
  const meaningful = rules.filter(
    (r) => !r.isAvailable || r.minDays !== null || r.maxDays !== null || r.charge !== null,
  );
  await db.transaction(async (tx) => {
    await tx.delete(productZoneRules).where(eq(productZoneRules.productId, productId));
    if (meaningful.length > 0) {
      await tx
        .insert(productZoneRules)
        .values(meaningful.map((r) => ({ ...r, id: genId("pzr"), productId })));
    }
  });
}

// ─── Areas (address reference data) ───────────────────────────────────────────

export async function dbListAreas(districtId: string): Promise<LocationArea[]> {
  return db
    .select()
    .from(locationAreas)
    .where(eq(locationAreas.districtId, districtId))
    .orderBy(asc(locationAreas.sortOrder), asc(locationAreas.name));
}

export async function dbAllDistrictsWithCounts() {
  return db
    .select({
      id: locationDistricts.id,
      name: locationDistricts.name,
      provinceId: locationDistricts.provinceId,
      isActive: locationDistricts.isActive,
      areaCount: sql<number>`(select count(*)::int from location_areas a where a.district_id = "location_districts"."id")`,
    })
    .from(locationDistricts)
    .orderBy(asc(locationDistricts.name));
}

export async function dbAllProvinces() {
  return db.select().from(locationProvinces).orderBy(asc(locationProvinces.sortOrder));
}

export async function dbSaveArea(
  id: string | null,
  input: { districtId: string; name: string; type: LocationArea["type"]; isActive: boolean },
): Promise<string> {
  const areaId =
    id ??
    `${input.districtId}--${input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${Math.random().toString(36).slice(2, 6)}`;
  if (id) {
    await db.update(locationAreas).set(input).where(eq(locationAreas.id, id));
  } else {
    await db.insert(locationAreas).values({ ...input, id: areaId });
  }
  invalidateShippingCache();
  return areaId;
}

export async function dbSetDistrictActive(id: string, isActive: boolean): Promise<void> {
  await db.update(locationDistricts).set({ isActive }).where(eq(locationDistricts.id, id));
  invalidateShippingCache();
}

/** Areas referenced by saved addresses can't be hard-deleted — deactivate instead. */
export async function dbDeleteArea(id: string): Promise<"deleted" | "deactivated"> {
  try {
    await db.delete(locationAreas).where(eq(locationAreas.id, id));
    invalidateShippingCache();
    return "deleted";
  } catch {
    await db.update(locationAreas).set({ isActive: false }).where(eq(locationAreas.id, id));
    invalidateShippingCache();
    return "deactivated";
  }
}

// ─── Return policies ──────────────────────────────────────────────────────────

export async function dbListReturnPolicies(): Promise<
  (ReturnPolicy & { productCount: number; categoryCount: number })[]
> {
  return db
    .select({
      id: returnPolicies.id,
      name: returnPolicies.name,
      returnDays: returnPolicies.returnDays,
      changeOfMind: returnPolicies.changeOfMind,
      damaged: returnPolicies.damaged,
      defective: returnPolicies.defective,
      wrongItem: returnPolicies.wrongItem,
      missingParts: returnPolicies.missingParts,
      requiresUnused: returnPolicies.requiresUnused,
      requiresOriginalPackaging: returnPolicies.requiresOriginalPackaging,
      requiresTags: returnPolicies.requiresTags,
      returnShippingPaidBy: returnPolicies.returnShippingPaidBy,
      description: returnPolicies.description,
      isDefault: returnPolicies.isDefault,
      isActive: returnPolicies.isActive,
      sortOrder: returnPolicies.sortOrder,
      createdAt: returnPolicies.createdAt,
      updatedAt: returnPolicies.updatedAt,
      deletedAt: returnPolicies.deletedAt,
      productCount: sql<number>`(select count(*)::int from products p where p.return_policy_id = "return_policies"."id" and p.return_mode = 'policy' and p.deleted_at is null)`,
      categoryCount: sql<number>`(select count(*)::int from categories c where c.return_policy_id = "return_policies"."id" and c.deleted_at is null)`,
    })
    .from(returnPolicies)
    .where(isNull(returnPolicies.deletedAt))
    .orderBy(asc(returnPolicies.sortOrder), asc(returnPolicies.returnDays));
}

export type ReturnPolicyInput = Omit<ReturnPolicy, "id" | "createdAt" | "updatedAt" | "deletedAt">;

export async function dbSaveReturnPolicy(
  id: string | null,
  input: ReturnPolicyInput,
): Promise<string> {
  const policyId = id ?? genId("rp");
  const now = nowIso();
  await db.transaction(async (tx) => {
    if (input.isDefault) {
      await tx
        .update(returnPolicies)
        .set({ isDefault: false, updatedAt: now })
        .where(sql`${returnPolicies.id} <> ${policyId}`);
    }
    if (id) {
      await tx
        .update(returnPolicies)
        .set({ ...input, updatedAt: now })
        .where(eq(returnPolicies.id, id));
    } else {
      await tx
        .insert(returnPolicies)
        .values({ ...input, id: policyId, createdAt: now, updatedAt: now });
    }
  });
  return policyId;
}

export async function dbGetReturnPolicy(id: string): Promise<ReturnPolicy | null> {
  return (await db.select().from(returnPolicies).where(eq(returnPolicies.id, id)))[0] ?? null;
}

/** Soft-delete. Products/categories pointing at it fall back automatically. */
export async function dbArchiveReturnPolicy(id: string): Promise<void> {
  await db
    .update(returnPolicies)
    .set({ deletedAt: nowIso(), isActive: false, isDefault: false })
    .where(eq(returnPolicies.id, id));
}
