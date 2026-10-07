/**
 * SHIPPING REPOSITORY — LightMart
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
} from "@/lib/db/schema/index";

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
}

// ─── Locations ────────────────────────────────────────────────────────────────

export type LocationTree = {
  provinces: Pick<LocationProvince, "id" | "name" | "code">[];
  districts: Pick<LocationDistrict, "id" | "provinceId" | "name">[];
  areas: Pick<LocationArea, "id" | "districtId" | "name" | "type">[];
};

/** Active provinces, districts and areas (ordered for dropdowns). */
export async function dbGetLocationTree(): Promise<LocationTree> {
  if (locationCache && Date.now() - locationCache.at < CACHE_MS) return locationCache.tree;
  try {
    const [provinces, districts, areas] = await Promise.all([
      db
        .select({
          id: locationProvinces.id,
          name: locationProvinces.name,
          code: locationProvinces.code,
        })
        .from(locationProvinces)
        .where(eq(locationProvinces.isActive, true))
        .orderBy(asc(locationProvinces.sortOrder)),
      db
        .select({
          id: locationDistricts.id,
          provinceId: locationDistricts.provinceId,
          name: locationDistricts.name,
        })
        .from(locationDistricts)
        .where(eq(locationDistricts.isActive, true))
        .orderBy(asc(locationDistricts.name)),
      db
        .select({
          id: locationAreas.id,
          districtId: locationAreas.districtId,
          name: locationAreas.name,
          type: locationAreas.type,
        })
        .from(locationAreas)
        .where(eq(locationAreas.isActive, true))
        .orderBy(asc(locationAreas.sortOrder), asc(locationAreas.name)),
    ]);
    const tree = { provinces, districts, areas };
    locationCache = { at: Date.now(), tree };
    return tree;
  } catch (error) {
    console.error(
      "[dbGetLocationTree] Database query failed, falling back to static data:",
      error instanceof Error ? error.message : error,
    );
    // Fallback to static data if DB query fails (during migration period)
    const tree: LocationTree = {
      provinces: [
        { id: "koshi", name: "Koshi", code: "P1" },
        { id: "madhesh", name: "Madhesh", code: "P2" },
        { id: "bagmati", name: "Bagmati", code: "P3" },
        { id: "gandaki", name: "Gandaki", code: "P4" },
        { id: "lumbini", name: "Lumbini", code: "P5" },
        { id: "karnali", name: "Karnali", code: "P6" },
        { id: "sudurpashchim", name: "Sudurpashchim", code: "P7" },
      ],
      districts: [
        // Koshi
        { id: "bhojpur", provinceId: "koshi", name: "Bhojpur" },
        { id: "dhankuta", provinceId: "koshi", name: "Dhankuta" },
        { id: "ilam", provinceId: "koshi", name: "Ilam" },
        { id: "jhapa", provinceId: "koshi", name: "Jhapa" },
        { id: "khotang", provinceId: "koshi", name: "Khotang" },
        { id: "morang", provinceId: "koshi", name: "Morang" },
        { id: "okhaldhunga", provinceId: "koshi", name: "Okhaldhunga" },
        { id: "panchthar", provinceId: "koshi", name: "Panchthar" },
        { id: "sankhuwasabha", provinceId: "koshi", name: "Sankhuwasabha" },
        { id: "solukhumbu", provinceId: "koshi", name: "Solukhumbu" },
        { id: "sunsari", provinceId: "koshi", name: "Sunsari" },
        { id: "taplejung", provinceId: "koshi", name: "Taplejung" },
        { id: "terhathum", provinceId: "koshi", name: "Terhathum" },
        { id: "udayapur", provinceId: "koshi", name: "Udayapur" },
        // Madhesh
        { id: "bara", provinceId: "madhesh", name: "Bara" },
        { id: "dhanusha", provinceId: "madhesh", name: "Dhanusha" },
        { id: "mahottari", provinceId: "madhesh", name: "Mahottari" },
        { id: "parsa", provinceId: "madhesh", name: "Parsa" },
        { id: "rautahat", provinceId: "madhesh", name: "Rautahat" },
        { id: "saptari", provinceId: "madhesh", name: "Saptari" },
        { id: "sarlahi", provinceId: "madhesh", name: "Sarlahi" },
        { id: "siraha", provinceId: "madhesh", name: "Siraha" },
        // Bagmati
        { id: "bhaktapur", provinceId: "bagmati", name: "Bhaktapur" },
        { id: "chitwan", provinceId: "bagmati", name: "Chitwan" },
        { id: "dhading", provinceId: "bagmati", name: "Dhading" },
        { id: "dolakha", provinceId: "bagmati", name: "Dolakha" },
        { id: "kathmandu", provinceId: "bagmati", name: "Kathmandu" },
        { id: "kavrepalanchok", provinceId: "bagmati", name: "Kavrepalanchok" },
        { id: "lalitpur", provinceId: "bagmati", name: "Lalitpur" },
        { id: "makwanpur", provinceId: "bagmati", name: "Makwanpur" },
        { id: "nuwakot", provinceId: "bagmati", name: "Nuwakot" },
        { id: "ramechhap", provinceId: "bagmati", name: "Ramechhap" },
        { id: "rasuwa", provinceId: "bagmati", name: "Rasuwa" },
        { id: "sindhuli", provinceId: "bagmati", name: "Sindhuli" },
        { id: "sindhupalchok", provinceId: "bagmati", name: "Sindhupalchok" },
        // Gandaki
        { id: "baglung", provinceId: "gandaki", name: "Baglung" },
        { id: "gorkha", provinceId: "gandaki", name: "Gorkha" },
        { id: "kaski", provinceId: "gandaki", name: "Kaski" },
        { id: "lamjung", provinceId: "gandaki", name: "Lamjung" },
        { id: "manang", provinceId: "gandaki", name: "Manang" },
        { id: "mustang", provinceId: "gandaki", name: "Mustang" },
        { id: "myagdi", provinceId: "gandaki", name: "Myagdi" },
        {
          id: "nawalpur-nawalparasi-east",
          provinceId: "gandaki",
          name: "Nawalpur (Nawalparasi East)",
        },
        { id: "parbat", provinceId: "gandaki", name: "Parbat" },
        { id: "syangja", provinceId: "gandaki", name: "Syangja" },
        { id: "tanahun", provinceId: "gandaki", name: "Tanahun" },
        // Lumbini
        { id: "arghakhanchi", provinceId: "lumbini", name: "Arghakhanchi" },
        { id: "banke", provinceId: "lumbini", name: "Banke" },
        { id: "bardiya", provinceId: "lumbini", name: "Bardiya" },
        { id: "dang", provinceId: "lumbini", name: "Dang" },
        { id: "gulmi", provinceId: "lumbini", name: "Gulmi" },
        { id: "kapilvastu", provinceId: "lumbini", name: "Kapilvastu" },
        { id: "palpa", provinceId: "lumbini", name: "Palpa" },
        { id: "parasi-nawalparasi-west", provinceId: "lumbini", name: "Parasi (Nawalparasi West)" },
        { id: "pyuthan", provinceId: "lumbini", name: "Pyuthan" },
        { id: "rolpa", provinceId: "lumbini", name: "Rolpa" },
        { id: "rukum-east", provinceId: "lumbini", name: "Rukum East" },
        { id: "rupandehi", provinceId: "lumbini", name: "Rupandehi" },
        // Karnali
        { id: "dailekh", provinceId: "karnali", name: "Dailekh" },
        { id: "dolpa", provinceId: "karnali", name: "Dolpa" },
        { id: "humla", provinceId: "karnali", name: "Humla" },
        { id: "jajarkot", provinceId: "karnali", name: "Jajarkot" },
        { id: "jumla", provinceId: "karnali", name: "Jumla" },
        { id: "kalikot", provinceId: "karnali", name: "Kalikot" },
        { id: "mugu", provinceId: "karnali", name: "Mugu" },
        { id: "rukum-west", provinceId: "karnali", name: "Rukum West" },
        { id: "salyan", provinceId: "karnali", name: "Salyan" },
        { id: "surkhet", provinceId: "karnali", name: "Surkhet" },
        // Sudurpashchim
        { id: "achham", provinceId: "sudurpashchim", name: "Achham" },
        { id: "baitadi", provinceId: "sudurpashchim", name: "Baitadi" },
        { id: "bajhang", provinceId: "sudurpashchim", name: "Bajhang" },
        { id: "bajura", provinceId: "sudurpashchim", name: "Bajura" },
        { id: "dadeldhura", provinceId: "sudurpashchim", name: "Dadeldhura" },
        { id: "darchula", provinceId: "sudurpashchim", name: "Darchula" },
        { id: "doti", provinceId: "sudurpashchim", name: "Doti" },
        { id: "kailali", provinceId: "sudurpashchim", name: "Kailali" },
        { id: "kanchanpur", provinceId: "sudurpashchim", name: "Kanchanpur" },
      ],
      areas: [
        {
          id: "kathmandu--kathmandu-metropolitan-city",
          districtId: "kathmandu",
          name: "Kathmandu Metropolitan City",
          type: "metropolitan",
        },
        {
          id: "kathmandu--kirtipur",
          districtId: "kathmandu",
          name: "Kirtipur",
          type: "municipality",
        },
        {
          id: "kathmandu--budhanilkantha",
          districtId: "kathmandu",
          name: "Budhanilkantha",
          type: "municipality",
        },
        { id: "kathmandu--tokha", districtId: "kathmandu", name: "Tokha", type: "municipality" },
        {
          id: "kathmandu--tarakeshwar",
          districtId: "kathmandu",
          name: "Tarakeshwar",
          type: "municipality",
        },
        {
          id: "kathmandu--nagarjun",
          districtId: "kathmandu",
          name: "Nagarjun",
          type: "municipality",
        },
        {
          id: "kathmandu--chandragiri",
          districtId: "kathmandu",
          name: "Chandragiri",
          type: "municipality",
        },
        {
          id: "kathmandu--gokarneshwar",
          districtId: "kathmandu",
          name: "Gokarneshwar",
          type: "municipality",
        },
        {
          id: "lalitpur--lalitpur-metropolitan-city",
          districtId: "lalitpur",
          name: "Lalitpur Metropolitan City",
          type: "metropolitan",
        },
        {
          id: "bhaktapur--bhaktapur",
          districtId: "bhaktapur",
          name: "Bhaktapur",
          type: "municipality",
        },
        {
          id: "kaski--pokhara-metropolitan-city",
          districtId: "kaski",
          name: "Pokhara Metropolitan City",
          type: "metropolitan",
        },
        {
          id: "chitwan--bharatpur-metropolitan-city",
          districtId: "chitwan",
          name: "Bharatpur Metropolitan City",
          type: "metropolitan",
        },
      ],
    };
    locationCache = { at: Date.now(), tree };
    return tree;
  }
}

export type ResolvedLocation = {
  provinceId: string;
  province: string;
  districtId: string;
  district: string;
  areaId: string | null;
  area: string | null;
};

/**
 * Validate a destination against reference data. The district must exist, the
 * province (if given) must be the district's province, and the area (if given)
 * must belong to the district. Names always come from the database.
 */
export async function dbResolveLocation(dest: {
  provinceId?: string | null | undefined;
  districtId: string;
  areaId?: string | null | undefined;
}): Promise<{ ok: true; location: ResolvedLocation } | { ok: false; error: string }> {
  const tree = await dbGetLocationTree();
  const district = tree.districts.find((d) => d.id === dest.districtId);
  if (!district) return { ok: false, error: "Please choose a valid district." };
  if (dest.provinceId && dest.provinceId !== district.provinceId) {
    return { ok: false, error: "The district does not belong to the selected province." };
  }
  const province = tree.provinces.find((p) => p.id === district.provinceId);
  if (!province) return { ok: false, error: "Please choose a valid province." };
  let area: (typeof tree.areas)[number] | undefined;
  if (dest.areaId) {
    area = tree.areas.find((a) => a.id === dest.areaId);
    if (!area || area.districtId !== district.id) {
      return {
        ok: false,
        error: "The municipality / area does not belong to the selected district.",
      };
    }
  }
  return {
    ok: true,
    location: {
      provinceId: province.id,
      province: province.name,
      districtId: district.id,
      district: district.name,
      areaId: area?.id ?? null,
      area: area?.name ?? null,
    },
  };
}

// ─── Delivery zones ───────────────────────────────────────────────────────────

export type ZoneLocationRef = {
  provinceId: string | null;
  districtId: string | null;
  areaId: string | null;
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
    // Return a fallback zone that covers all Nepal for development/testing
    // This allows checkout to proceed when USE_DB=false (database migration period)
    const fallbackZone: ZoneWithLocations = {
      id: "fallback-nepal-delivery",
      name: "Nepal Delivery (Default)",
      code: "NPL_FALLBACK",
      description: "Fallback delivery zone covering all Nepal (used during database migration)",
      priority: 0,
      isActive: true,
      isFallback: true, // Catch-all zone
      minDays: 2,
      maxDays: 5,
      standardCharge: 100,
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
    const byZone = new Map<string, ZoneLocationRef[]>();
    for (const l of locs) {
      const list = byZone.get(l.zoneId) ?? [];
      list.push({ provinceId: l.provinceId, districtId: l.districtId, areaId: l.areaId });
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
      await tx.insert(deliveryZoneLocations).values(
        locations.map((l) => ({
          id: genId("zl"),
          zoneId,
          provinceId: l.provinceId,
          districtId: l.districtId,
          areaId: l.areaId,
        })),
      );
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
