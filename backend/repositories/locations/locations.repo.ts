/**
 * LOCATION MASTER DATA — ADS Wholesaler (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 * Nepal → Province → District → Local level (municipality / rural
 * municipality, table location_areas) → Ward → Locality (tole / village /
 * neighbourhood).
 *
 * SOURCE OF TRUTH
 *   The database. Until migration 0013 has run and the official dataset has
 *   been imported (`npm run db:import-locations`), the read side falls back to
 *   the bundled, verified files in database/seeds/nepal (read only), so the
 *   dropdowns already show all 753 local levels, their wards and the OSM
 *   localities. Official local levels that are not in the database yet get the
 *   id "np-ll-<code>"; the importer creates them with exactly that id, and
 *   rows that existed before codes (e.g. "kathmandu--kirtipur") keep their id.
 *
 * Writes require the migration (`addressSchemaReady()`); nothing here deletes
 * reference rows — records are deactivated or merged instead.
 */

import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  customerAddresses,
  deliveryZoneLocationExt,
  deliveryZoneLocations,
  locationAreaMeta,
  locationAreas,
  locationDistrictMeta,
  locationDistricts,
  locationImportBatches,
  locationLocalities,
  locationProvinceMeta,
  locationProvinces,
  locationSuggestions,
  locationWards,
  customerAddressExt,
} from "@/lib/db/schema/index";
import {
  LOCAL_LEVEL_TYPE_LABEL,
  buildSearchText,
  looseKey,
  normalizeName,
  prepareNames,
  scorePrepared,
  type AddressSearchHit,
  type PreparedNames,
} from "@/lib/location-search";
import {
  mergeAliases,
  parseImportFile,
  planLocalLevelImport,
  planLocalityImport,
  toCsv,
  validateLocalLevelRows,
  validateLocalityRows,
  LOCAL_LEVEL_COLUMNS,
  LOCALITY_COLUMNS,
  type ImportError,
  type ImportFormat,
  type ImportLevel,
  type LocalLevelRecord,
  type LocalityRecord,
  type ReferenceIndex,
} from "@/lib/location-import";
import {
  bundledAreaId,
  loadBundledAdmin,
  loadBundledLocalities,
  type BundledLocality,
} from "./bundled";
import {
  checkAddress,
  mergeReference,
  wardNumbersOf,
  type AddressSelection,
  type LocationReference,
  type RefArea,
  type RefDistrict,
  type RefProvince,
  type ResolvedAddress,
} from "./reference";

export {
  checkAddress,
  mergeReference,
  wardNumbersOf,
  type AddressSelection,
  type LocationReference,
  type RefArea,
  type RefDistrict,
  type RefProvince,
  type ResolvedAddress,
};

const nowIso = () => new Date().toISOString();
const genId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// ─── Schema readiness ─────────────────────────────────────────────────────────

let schemaState: { at: number; ready: boolean } | null = null;

/** True once migration 0013 has been applied (checked once a minute until it is). */
export async function addressSchemaReady(): Promise<boolean> {
  if (schemaState && (schemaState.ready || Date.now() - schemaState.at < 60_000)) {
    return schemaState.ready;
  }
  try {
    const rows = (await db.execute(sql`
      select (to_regclass('public.location_localities') is not null
          and to_regclass('public.location_import_batches') is not null
          and exists (select 1 from information_schema.columns
                      where table_name = 'orders' and column_name = 'address_snapshot')) as ready
    `)) as unknown as { ready: boolean }[];
    schemaState = { at: Date.now(), ready: rows[0]?.ready === true };
  } catch (err) {
    console.error("[locations] schema check failed:", err instanceof Error ? err.message : err);
    schemaState = { at: Date.now(), ready: false };
  }
  return schemaState.ready;
}

export class LocationSchemaMissingError extends Error {
  constructor() {
    super(
      "The address database upgrade (migration 0013_nepal_address_system) has not been applied yet. Run it, then try again.",
    );
  }
}

async function requireSchema() {
  if (!(await addressSchemaReady())) throw new LocationSchemaMissingError();
}

// ─── Reference data (provinces / districts / local levels) ───────────────────

const REF_CACHE_MS = 30_000;
let refCache: { at: number; ref: LocationReference } | null = null;

export function invalidateLocationCache(): void {
  refCache = null;
  localityIndex = null;
  dbLocalityState = null;
}

export async function getLocationReference(): Promise<LocationReference> {
  if (refCache && Date.now() - refCache.at < REF_CACHE_MS) return refCache.ref;
  const bundled = await loadBundledAdmin();
  let ready = false;
  let provinces: RefProvince[] = [];
  let districts: RefDistrict[] = [];
  let areas: RefArea[] = [];
  let dbOk = true;
  try {
    ready = await addressSchemaReady();
    const [p, d, a] = await Promise.all([
      db
        .select({
          id: locationProvinces.id,
          name: locationProvinces.name,
          code: locationProvinces.code,
          sortOrder: locationProvinces.sortOrder,
          isActive: locationProvinces.isActive,
        })
        .from(locationProvinces),
      db
        .select({
          id: locationDistricts.id,
          provinceId: locationDistricts.provinceId,
          name: locationDistricts.name,
          sortOrder: locationDistricts.sortOrder,
          isActive: locationDistricts.isActive,
        })
        .from(locationDistricts),
      ready
        ? db.select().from(locationAreaMeta)
        : db
            .select({
              id: locationAreas.id,
              districtId: locationAreas.districtId,
              name: locationAreas.name,
              type: locationAreas.type,
              sortOrder: locationAreas.sortOrder,
              isActive: locationAreas.isActive,
            })
            .from(locationAreas),
    ]);
    const [pMeta, dMeta, inactiveWards] = ready
      ? await Promise.all([
          db.select().from(locationProvinceMeta),
          db.select().from(locationDistrictMeta),
          db
            .select({ areaId: locationWards.areaId, number: locationWards.number })
            .from(locationWards)
            .where(eq(locationWards.isActive, false)),
        ])
      : [[], [], []];
    const pNe = new Map(pMeta.map((x) => [x.id, x.nameNe]));
    const dM = new Map(dMeta.map((x) => [x.id, x]));
    const offWards = new Map<string, number[]>();
    for (const w of inactiveWards)
      offWards.set(w.areaId, [...(offWards.get(w.areaId) ?? []), w.number]);
    provinces = p.map((x) => ({ ...x, nameNe: pNe.get(x.id) ?? null }));
    districts = d.map((x) => ({
      ...x,
      code: dM.get(x.id)?.code ?? null,
      nameNe: dM.get(x.id)?.nameNe ?? null,
    }));
    areas = a.map((x) => {
      const m = x as Partial<typeof locationAreaMeta.$inferSelect> & typeof x;
      return {
        id: x.id,
        districtId: x.districtId,
        name: x.name,
        type: x.type,
        code: m.code ?? null,
        nameNe: m.nameNe ?? null,
        aliases: m.aliases ?? [],
        wardCount: m.wardCount ?? null,
        inactiveWards: offWards.get(x.id) ?? [],
        source: m.source ?? "manual",
        verification: m.verification ?? "unverified",
        sortOrder: x.sortOrder,
        isActive: x.isActive,
        stored: true,
      };
    });
  } catch (err) {
    dbOk = false;
    console.error(
      "[locations] reference query failed, using bundled data:",
      err instanceof Error ? err.message : err,
    );
  }
  const ref = mergeReference({ provinces, districts, areas, ready, dbOk }, bundled);
  refCache = { at: Date.now(), ref };
  return ref;
}

/** Valid ward numbers for a local level (null = unknown; any 1–99 accepted). */

// ─── Localities ───────────────────────────────────────────────────────────────

export type LocalityInfo = {
  id: string;
  name: string;
  nameNe: string | null;
  aliases: string[];
  type: string;
  provinceId: string;
  districtId: string;
  areaId: string | null;
  wardNumber: number | null;
  verification: string;
  source: string;
  isActive: boolean;
};

type IndexedLocality = LocalityInfo & { names: PreparedNames };

let localityIndex: {
  at: number;
  list: IndexedLocality[];
  byId: Map<string, IndexedLocality>;
} | null = null;
let dbLocalityState: { at: number; osmImported: boolean } | null = null;

/** Whether the OSM localities have been imported (then the DB alone is searched). */
async function osmImported(): Promise<boolean> {
  if (!(await addressSchemaReady())) return false;
  if (dbLocalityState && Date.now() - dbLocalityState.at < 60_000)
    return dbLocalityState.osmImported;
  const rows = await db
    .select({ id: locationLocalities.id })
    .from(locationLocalities)
    .where(eq(locationLocalities.source, "osm"))
    .limit(1);
  dbLocalityState = { at: Date.now(), osmImported: rows.length > 0 };
  return dbLocalityState.osmImported;
}

/** Bundled OSM localities mapped onto the current reference ids (used until imported). */
async function bundledLocalityIndex(): Promise<NonNullable<typeof localityIndex>> {
  if (localityIndex && Date.now() - localityIndex.at < 10 * 60_000) return localityIndex;
  const [ref, data] = await Promise.all([getLocationReference(), loadBundledLocalities()]);
  const areaByCode = new Map(ref.areas.filter((a) => a.code).map((a) => [a.code!, a]));
  const districtById = new Map(ref.districts.map((d) => [d.id, d]));
  const list: IndexedLocality[] = [];
  for (const l of data.localities as BundledLocality[]) {
    const district = districtById.get(l.districtId);
    if (!district) continue;
    const area = l.localLevelCode ? areaByCode.get(l.localLevelCode) : undefined;
    list.push({
      id: l.id,
      name: l.name,
      nameNe: l.nameNe,
      aliases: l.aliases,
      type: l.type,
      provinceId: district.provinceId,
      districtId: district.id,
      areaId: area?.id ?? null,
      wardNumber: area ? l.wardNumber : null,
      verification: "source",
      source: "osm",
      isActive: true,
      names: prepareNames([l.name, l.nameNe, ...l.aliases]),
    });
  }
  localityIndex = { at: Date.now(), list, byId: new Map(list.map((l) => [l.id, l])) };
  return localityIndex;
}

function rowToLocality(r: typeof locationLocalities.$inferSelect): LocalityInfo {
  return {
    id: r.id,
    name: r.name,
    nameNe: r.nameNe,
    aliases: r.aliases ?? [],
    type: r.type,
    provinceId: r.provinceId,
    districtId: r.districtId,
    areaId: r.areaId,
    wardNumber: r.wardNumber,
    verification: r.verification,
    source: r.source,
    isActive: r.isActive && !r.mergedIntoId,
  };
}

export async function getLocality(id: string): Promise<LocalityInfo | null> {
  if (await addressSchemaReady()) {
    const [row] = await db.select().from(locationLocalities).where(eq(locationLocalities.id, id));
    if (row) {
      if (row.mergedIntoId) return getLocality(row.mergedIntoId);
      return rowToLocality(row);
    }
    if (await osmImported()) return null;
  }
  const idx = await bundledLocalityIndex();
  return idx.byId.get(id) ?? null;
}

/**
 * ILIKE prefilter on search_text (normalised + spelling-folded names, see
 * buildSearchText): the whole query, its loose form, and each 4+ letter word.
 * Ranking happens afterwards in scorePrepared().
 */
function searchTextFilter(query: string) {
  const qn = normalizeName(query);
  const patterns = new Set([qn, looseKey(query)]);
  for (const w of qn.split(" ")) if (w.length >= 4) patterns.add(w).add(looseKey(w));
  const parts = [...patterns]
    .filter(Boolean)
    .map((p) => sql`${locationLocalities.searchText} ilike ${`%${p}%`}`);
  return sql`(${sql.join(parts, sql` or `)})`;
}

export type SearchScope = {
  districtId?: string | null | undefined;
  areaId?: string | null | undefined;
  wardNumber?: number | null | undefined;
};

/**
 * Localities (and, without a local-level scope, local levels) matching `q`.
 * Same-name places come back separately, each with its parents spelled out.
 * With an empty `q` and a local-level scope, lists that local level's places.
 */
export async function searchAddress(
  q: string,
  scope: SearchScope,
  limit = 20,
): Promise<{ hits: AddressSearchHit[]; truncated: boolean }> {
  const ref = await getLocationReference();
  const qn = normalizeName(q);
  const ql = looseKey(q);
  const browse = !qn;
  if (browse && !scope.areaId) return { hits: [], truncated: false };
  const areaById = new Map(ref.areas.map((a) => [a.id, a]));
  const districtById = new Map(ref.districts.map((d) => [d.id, d]));
  const provinceById = new Map(ref.provinces.map((p) => [p.id, p]));
  const label = (districtId: string, areaId: string | null, ward: number | null) =>
    [
      ward ? `Ward ${ward}` : null,
      areaId ? areaById.get(areaId)?.name : null,
      districtById.get(districtId)?.name,
      provinceById.get(districtById.get(districtId)?.provinceId ?? "")?.name,
    ]
      .filter(Boolean)
      .join(", ");
  const inScope = (l: { districtId: string; areaId: string | null }) =>
    (!scope.districtId || l.districtId === scope.districtId) &&
    (!scope.areaId || l.areaId === scope.areaId);
  const activeArea = (id: string | null) => !id || areaById.get(id)?.isActive !== false;
  const activeDistrict = (id: string) => districtById.get(id)?.isActive !== false;

  type Scored = { hit: AddressSearchHit; score: number };
  const scored: Scored[] = [];
  const consider = (l: LocalityInfo, names: PreparedNames) => {
    if (!l.isActive || !inScope(l) || !activeArea(l.areaId) || !activeDistrict(l.districtId))
      return;
    let score = browse ? 50 : scorePrepared(qn, ql, names);
    if (score <= 0) return;
    if (scope.wardNumber && l.wardNumber === scope.wardNumber) score += 8;
    if (l.verification === "verified") score += 3;
    if (["neighbourhood", "suburb", "village", "town", "city", "tole"].includes(l.type)) score += 2;
    scored.push({
      score,
      hit: {
        kind: "locality",
        id: l.id,
        name: l.name,
        nameNe: l.nameNe,
        type: l.type,
        provinceId: l.provinceId,
        districtId: l.districtId,
        areaId: l.areaId,
        wardNumber: l.wardNumber,
        parentLabel: label(l.districtId, l.areaId, l.wardNumber),
        verification: l.verification,
        source: l.source,
      },
    });
  };

  const useDb = await osmImported();
  const ready = ref.schemaReady;
  if (ready) {
    const filters = [
      eq(locationLocalities.isActive, true),
      isNull(locationLocalities.mergedIntoId),
    ];
    if (scope.districtId) filters.push(eq(locationLocalities.districtId, scope.districtId));
    if (scope.areaId) filters.push(eq(locationLocalities.areaId, scope.areaId));
    if (!browse) filters.push(searchTextFilter(q));
    const rows = await db
      .select()
      .from(locationLocalities)
      .where(and(...filters))
      .orderBy(asc(locationLocalities.name))
      .limit(400);
    for (const r of rows) {
      const l = rowToLocality(r);
      consider(l, prepareNames([l.name, l.nameNe, ...l.aliases]));
    }
  }
  if (!useDb) {
    const idx = await bundledLocalityIndex();
    for (const l of idx.list) consider(l, l.names);
  }
  // Local levels themselves, when the shopper types "Kirtipur" in a global search
  if (!browse && !scope.areaId) {
    for (const a of ref.areas) {
      if (!a.isActive || !activeDistrict(a.districtId)) continue;
      if (scope.districtId && a.districtId !== scope.districtId) continue;
      const score = scorePrepared(qn, ql, prepareNames([a.name, a.nameNe, ...a.aliases]));
      if (score <= 0) continue;
      const d = districtById.get(a.districtId);
      if (!d) continue;
      scored.push({
        score: score + 1,
        hit: {
          kind: "local_level",
          id: a.id,
          name: a.name,
          nameNe: a.nameNe,
          type: a.type,
          provinceId: d.provinceId,
          districtId: d.id,
          areaId: a.id,
          wardNumber: null,
          parentLabel: label(d.id, null, null),
          verification: a.verification,
          source: a.source,
        },
      });
    }
  }
  // Same record from DB + bundled → keep one
  const seen = new Set<string>();
  const unique = scored.filter((s) => {
    const k = `${s.hit.kind}:${s.hit.id}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  unique.sort((a, b) => b.score - a.score || a.hit.name.localeCompare(b.hit.name));
  return { hits: unique.slice(0, limit).map((s) => s.hit), truncated: unique.length > limit };
}

// ─── Validation of a full address ────────────────────────────────────────────

/**
 * Check the whole chain on the server: district ∈ province, local level ∈
 * district, ward valid for the local level, locality inside the chosen
 * district / local level / ward. Names always come from reference data.
 */
/**
 * Check the whole chain on the server: district ∈ province, local level ∈
 * district, ward valid for the local level, tole inside the chosen district /
 * local level / ward. Names always come from reference data.
 */
export async function resolveAddress(
  sel: AddressSelection,
): Promise<{ ok: true; address: ResolvedAddress } | { ok: false; error: string }> {
  const ref = await getLocationReference();
  const locality = sel.localityId ? await getLocality(sel.localityId) : null;
  return checkAddress(ref, sel, locality);
}

// ─── Customer suggestions ─────────────────────────────────────────────────────

/** Remember a locality a customer typed (kept apart from reference data until reviewed). */
export async function recordLocalitySuggestion(input: {
  name: string;
  districtId: string;
  areaId: string | null;
  wardNumber: number | null;
  userId: string | null;
  orderId: string | null;
}): Promise<void> {
  try {
    if (!(await addressSchemaReady())) return;
    const name = input.name.trim().replace(/\s+/g, " ").slice(0, 120);
    if (name.length < 2) return;
    // Already listed there? Nothing to suggest.
    const known = await searchAddress(
      name,
      { districtId: input.districtId, areaId: input.areaId },
      5,
    );
    if (known.hits.some((h) => h.kind === "locality" && looseKey(h.name) === looseKey(name)))
      return;
    const areaStored = input.areaId
      ? (await getLocationReference()).areas.find((a) => a.id === input.areaId)?.stored
      : false;
    const now = nowIso();
    await db.execute(sql`
      insert into location_suggestions (id, name, district_id, area_id, ward_number, last_user_id, last_order_id, created_at, updated_at)
      values (${genId("sug")}, ${name}, ${input.districtId}, ${areaStored ? input.areaId : null},
              ${input.wardNumber}, ${input.userId}, ${input.orderId}, ${now}, ${now})
      on conflict (district_id, coalesce(area_id, ''), coalesce(ward_number, 0), lower(name)) where status = 'pending'
      do update set times_seen = location_suggestions.times_seen + 1,
                    last_user_id = excluded.last_user_id,
                    last_order_id = excluded.last_order_id,
                    updated_at = excluded.updated_at
    `);
  } catch (err) {
    // Never block checkout over a suggestion
    console.error("[locations] suggestion not recorded:", err instanceof Error ? err.message : err);
  }
}

// ─── Admin: overview ──────────────────────────────────────────────────────────

export type LocationOverview = {
  schemaReady: boolean;
  origin: LocationReference["origin"];
  provinces: { total: number; active: number };
  districts: { total: number; active: number };
  localLevels: {
    total: number;
    active: number;
    inDatabase: number;
    withOfficialCode: number;
    withWardCount: number;
    unverified: number;
  };
  wards: { inDatabase: number; expected: number };
  localities: {
    inDatabase: number;
    active: number;
    verified: number;
    unverified: number;
    bySource: { source: string; count: number }[];
    bundledAvailable: number;
  };
  suggestionsPending: number;
  lastImport: {
    at: string;
    level: string;
    sourceName: string | null;
    datasetVersion: string | null;
  } | null;
  bundled: { dataset: string; generatedAt: string; localitiesDataset: string };
};

export async function getLocationOverview(): Promise<LocationOverview> {
  const [ref, bundled, bundledLoc] = await Promise.all([
    getLocationReference(),
    loadBundledAdmin(),
    loadBundledLocalities(),
  ]);
  const areas = ref.areas;
  const out: LocationOverview = {
    schemaReady: ref.schemaReady,
    origin: ref.origin,
    provinces: {
      total: ref.provinces.length,
      active: ref.provinces.filter((p) => p.isActive).length,
    },
    districts: {
      total: ref.districts.length,
      active: ref.districts.filter((d) => d.isActive).length,
    },
    localLevels: {
      total: areas.length,
      active: areas.filter((a) => a.isActive).length,
      inDatabase: areas.filter((a) => a.stored).length,
      withOfficialCode: areas.filter((a) => a.code).length,
      withWardCount: areas.filter((a) => a.wardCount).length,
      unverified: areas.filter((a) => a.verification !== "verified").length,
    },
    wards: { inDatabase: 0, expected: areas.reduce((s, a) => s + (a.wardCount ?? 0), 0) },
    localities: {
      inDatabase: 0,
      active: 0,
      verified: 0,
      unverified: 0,
      bySource: [],
      bundledAvailable: bundledLoc.localities.length,
    },
    suggestionsPending: 0,
    lastImport: null,
    bundled: {
      dataset: bundled.meta.dataset,
      generatedAt: bundled.meta.generatedAt,
      localitiesDataset: bundledLoc.meta.dataset,
    },
  };
  if (!ref.schemaReady) return out;
  const [wards, locs, bySource, pending, last] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(locationWards),
    db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${locationLocalities.isActive} and ${locationLocalities.mergedIntoId} is null)::int`,
        verified: sql<number>`count(*) filter (where ${locationLocalities.verification} = 'verified')::int`,
        unverified: sql<number>`count(*) filter (where ${locationLocalities.verification} = 'unverified')::int`,
      })
      .from(locationLocalities),
    db
      .select({ source: locationLocalities.source, count: sql<number>`count(*)::int` })
      .from(locationLocalities)
      .groupBy(locationLocalities.source),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(locationSuggestions)
      .where(eq(locationSuggestions.status, "pending")),
    db
      .select()
      .from(locationImportBatches)
      .where(eq(locationImportBatches.status, "applied"))
      .orderBy(desc(locationImportBatches.createdAt))
      .limit(1),
  ]);
  out.wards.inDatabase = wards[0]?.n ?? 0;
  out.localities.inDatabase = locs[0]?.total ?? 0;
  out.localities.active = locs[0]?.active ?? 0;
  out.localities.verified = locs[0]?.verified ?? 0;
  out.localities.unverified = locs[0]?.unverified ?? 0;
  out.localities.bySource = bySource;
  out.suggestionsPending = pending[0]?.n ?? 0;
  const l = last[0];
  out.lastImport = l
    ? {
        at: l.createdAt,
        level: l.level,
        sourceName: l.sourceName,
        datasetVersion: l.datasetVersion,
      }
    : null;
  return out;
}

// ─── Admin: local levels & wards ─────────────────────────────────────────────

export type AdminLocalLevel = RefArea & {
  localityCount: number;
  savedAddressCount: number;
  zoneRuleCount: number;
};

export async function listAdminLocalLevels(districtId: string): Promise<AdminLocalLevel[]> {
  const ref = await getLocationReference();
  const list = ref.areas.filter((a) => a.districtId === districtId);
  const stored = list.filter((a) => a.stored).map((a) => a.id);
  const counts = new Map<string, { l: number; s: number; z: number }>();
  if (stored.length > 0) {
    const [addr, zones, locs] = await Promise.all([
      db
        .select({ id: customerAddresses.areaId, n: sql<number>`count(*)::int` })
        .from(customerAddresses)
        .where(and(inArray(customerAddresses.areaId, stored), isNull(customerAddresses.deletedAt)))
        .groupBy(customerAddresses.areaId),
      db
        .select({ id: deliveryZoneLocations.areaId, n: sql<number>`count(*)::int` })
        .from(deliveryZoneLocations)
        .where(inArray(deliveryZoneLocations.areaId, stored))
        .groupBy(deliveryZoneLocations.areaId),
      ref.schemaReady
        ? db
            .select({ id: locationLocalities.areaId, n: sql<number>`count(*)::int` })
            .from(locationLocalities)
            .where(inArray(locationLocalities.areaId, stored))
            .groupBy(locationLocalities.areaId)
        : Promise.resolve([] as { id: string | null; n: number }[]),
    ]);
    const bump = (id: string | null, k: "l" | "s" | "z", n: number) => {
      if (!id) return;
      const c = counts.get(id) ?? { l: 0, s: 0, z: 0 };
      c[k] = n;
      counts.set(id, c);
    };
    addr.forEach((r) => bump(r.id, "s", r.n));
    zones.forEach((r) => bump(r.id, "z", r.n));
    locs.forEach((r) => bump(r.id, "l", r.n));
  }
  if (!(await osmImported())) {
    const idx = await bundledLocalityIndex();
    for (const l of idx.list) {
      if (l.districtId !== districtId || !l.areaId) continue;
      const c = counts.get(l.areaId) ?? { l: 0, s: 0, z: 0 };
      c.l++;
      counts.set(l.areaId, c);
    }
  }
  return list.map((a) => ({
    ...a,
    localityCount: counts.get(a.id)?.l ?? 0,
    savedAddressCount: counts.get(a.id)?.s ?? 0,
    zoneRuleCount: counts.get(a.id)?.z ?? 0,
  }));
}

export type LocalLevelInput = {
  districtId: string;
  name: string;
  nameNe: string | null;
  type: "metropolitan" | "sub_metropolitan" | "municipality" | "rural_municipality" | "area";
  code: string | null;
  aliases: string[];
  wardCount: number | null;
  isActive: boolean;
  verification: "verified" | "unverified";
};

/** Make sure ward rows 1…count exist; wards above the count are deactivated, never deleted. */
async function syncWards(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  areaId: string,
  wardCount: number | null,
  source: string,
  verification: string,
) {
  if (!wardCount) return;
  const now = nowIso();
  const rows = Array.from({ length: wardCount }, (_, i) => ({
    id: `${areaId}-w${i + 1}`,
    areaId,
    number: i + 1,
    source,
    verification,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  }));
  await tx.insert(locationWards).values(rows).onConflictDoNothing();
  await tx
    .update(locationWards)
    .set({ isActive: false, updatedAt: now })
    .where(and(eq(locationWards.areaId, areaId), sql`${locationWards.number} > ${wardCount}`));
}

/**
 * Create / update a local level. An official local level still only in the
 * bundled dataset ("np-ll-…") is written to the database on first edit.
 * Moving it to another district is refused while anything points at it.
 */
export async function saveLocalLevel(
  id: string | null,
  input: LocalLevelInput,
): Promise<{ id: string; before: RefArea | null }> {
  await requireSchema();
  const ref = await getLocationReference();
  if (!ref.districts.some((d) => d.id === input.districtId)) throw new Error("Unknown district.");
  const before = id ? (ref.areas.find((a) => a.id === id) ?? null) : null;
  if (id && !before) throw new Error("Local level not found.");
  if (input.code && ref.areas.some((a) => a.code === input.code && a.id !== id)) {
    throw new Error(`Another local level already has code ${input.code}.`);
  }
  if (
    ref.areas.some(
      (a) =>
        a.id !== id &&
        a.districtId === input.districtId &&
        normalizeName(a.name) === normalizeName(input.name),
    )
  ) {
    throw new Error("This district already has a local level with that name.");
  }
  if (before?.stored && before.districtId !== input.districtId) {
    const deps = await locationDependents({ areaId: before.id });
    if (deps.savedAddresses + deps.localities + deps.zoneRules > 0) {
      throw new Error(
        `Can't move it to another district: ${deps.savedAddresses} saved address(es), ${deps.localities} localit(ies) and ${deps.zoneRules} delivery-zone rule(s) use it. Create the local level in the right district and deactivate this one instead.`,
      );
    }
  }
  const areaId =
    id ??
    (input.code
      ? bundledAreaId(input.code)
      : `${input.districtId}--${input.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")}-${Math.random().toString(36).slice(2, 6)}`);
  const now = nowIso();
  const aliases = mergeAliases(
    before?.aliases ?? [],
    input.aliases,
    before?.name ?? input.name,
    input.name,
  );
  await db.transaction(async (tx) => {
    const values = {
      districtId: input.districtId,
      name: input.name,
      type: input.type,
      isActive: input.isActive,
    };
    if (before?.stored) {
      await tx.update(locationAreas).set(values).where(eq(locationAreas.id, areaId));
    } else {
      await tx
        .insert(locationAreas)
        .values({ ...values, id: areaId, sortOrder: before?.sortOrder ?? 100, createdAt: now });
    }
    await tx
      .update(locationAreaMeta)
      .set({
        code: input.code,
        nameNe: input.nameNe,
        aliases,
        wardCount: input.wardCount,
        verification: input.verification,
        source: before?.stored ? before.source : before ? "official" : "manual",
        updatedAt: now,
      })
      .where(eq(locationAreaMeta.id, areaId));
    await syncWards(tx, areaId, input.wardCount, "admin", input.verification);
  });
  invalidateAll();
  return { id: areaId, before };
}

export async function listWards(areaId: string) {
  const ref = await getLocationReference();
  const area = ref.areas.find((a) => a.id === areaId);
  if (!area) return [];
  const rows =
    ref.schemaReady && area.stored
      ? await db
          .select()
          .from(locationWards)
          .where(eq(locationWards.areaId, areaId))
          .orderBy(asc(locationWards.number))
      : [];
  const byNumber = new Map(rows.map((r) => [r.number, r]));
  return Array.from({ length: area.wardCount ?? 0 }, (_, i) => {
    const r = byNumber.get(i + 1);
    return {
      number: i + 1,
      isActive: r?.isActive ?? true,
      code: r?.code ?? null,
      source: r?.source ?? (area.stored ? "—" : "bundled"),
      verification: r?.verification ?? area.verification,
      stored: !!r,
    };
  });
}

export async function setWardActive(areaId: string, number: number, isActive: boolean) {
  await requireSchema();
  const ref = await getLocationReference();
  const area = ref.areas.find((a) => a.id === areaId);
  if (!area?.stored) throw new Error("Import or save this local level first.");
  if (!area.wardCount || number < 1 || number > area.wardCount) throw new Error("No such ward.");
  await db.transaction(async (tx) => {
    await syncWards(tx, areaId, area.wardCount, "admin", area.verification);
    await tx
      .update(locationWards)
      .set({ isActive, updatedAt: nowIso() })
      .where(and(eq(locationWards.areaId, areaId), eq(locationWards.number, number)));
  });
  invalidateAll();
}

// ─── Admin: localities ───────────────────────────────────────────────────────

export type AdminLocalityRow = LocalityInfo & {
  stored: boolean;
  lat: number | null;
  lng: number | null;
  mergedIntoId: string | null;
  updatedAt: string | null;
};

export async function listAdminLocalities(opts: {
  districtId?: string | null | undefined;
  areaId?: string | null | undefined;
  q?: string | null | undefined;
  status?: "active" | "inactive" | "unverified" | "all" | undefined;
  page: number;
  pageSize: number;
}): Promise<{ rows: AdminLocalityRow[]; total: number }> {
  const ready = await addressSchemaReady();
  const q = normalizeName(opts.q ?? "");
  const ql = looseKey(opts.q ?? "");
  if (ready && (await osmImported())) {
    const f = [];
    if (opts.districtId) f.push(eq(locationLocalities.districtId, opts.districtId));
    if (opts.areaId) f.push(eq(locationLocalities.areaId, opts.areaId));
    if (q) f.push(searchTextFilter(opts.q ?? ""));
    if (opts.status === "active") f.push(eq(locationLocalities.isActive, true));
    if (opts.status === "inactive") f.push(eq(locationLocalities.isActive, false));
    if (opts.status === "unverified") f.push(eq(locationLocalities.verification, "unverified"));
    const where = f.length ? and(...f) : undefined;
    const [rows, count] = await Promise.all([
      db
        .select()
        .from(locationLocalities)
        .where(where)
        .orderBy(asc(locationLocalities.name), asc(locationLocalities.id))
        .limit(opts.pageSize)
        .offset(opts.page * opts.pageSize),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(locationLocalities)
        .where(where),
    ]);
    return {
      rows: rows.map((r) => ({
        ...rowToLocality(r),
        isActive: r.isActive,
        stored: true,
        lat: r.lat,
        lng: r.lng,
        mergedIntoId: r.mergedIntoId,
        updatedAt: r.updatedAt,
      })),
      total: count[0]?.n ?? 0,
    };
  }
  // Before the OSM import: bundled records (read-only) + any admin-added rows
  const extra: AdminLocalityRow[] = [];
  if (ready) {
    const rows = await db.select().from(locationLocalities).limit(5000);
    for (const r of rows)
      extra.push({
        ...rowToLocality(r),
        isActive: r.isActive,
        stored: true,
        lat: r.lat,
        lng: r.lng,
        mergedIntoId: r.mergedIntoId,
        updatedAt: r.updatedAt,
      });
  }
  const idx = await bundledLocalityIndex();
  const bundledRows = await loadBundledLocalities();
  const coords = new Map(bundledRows.localities.map((l) => [l.id, l]));
  const all: AdminLocalityRow[] = [
    ...extra,
    ...idx.list.map((l) => ({
      ...l,
      stored: false,
      lat: coords.get(l.id)?.lat ?? null,
      lng: coords.get(l.id)?.lng ?? null,
      mergedIntoId: null,
      updatedAt: null,
    })),
  ];
  const filtered = all.filter(
    (l) =>
      (!opts.districtId || l.districtId === opts.districtId) &&
      (!opts.areaId || l.areaId === opts.areaId) &&
      (!q || scorePrepared(q, ql, prepareNames([l.name, l.nameNe, ...l.aliases])) > 0) &&
      (opts.status !== "active" || l.isActive) &&
      (opts.status !== "inactive" || !l.isActive) &&
      (opts.status !== "unverified" || l.verification === "unverified"),
  );
  filtered.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return {
    rows: filtered.slice(opts.page * opts.pageSize, (opts.page + 1) * opts.pageSize),
    total: filtered.length,
  };
}

export type LocalityInput = {
  name: string;
  nameNe: string | null;
  aliases: string[];
  type: string;
  districtId: string;
  areaId: string | null;
  wardNumber: number | null;
  lat: number | null;
  lng: number | null;
  verification: "verified" | "source" | "unverified";
  isActive: boolean;
};

async function materializeArea(areaId: string | null) {
  if (!areaId) return;
  const ref = await getLocationReference();
  const a = ref.areas.find((x) => x.id === areaId);
  if (a && !a.stored) {
    await saveLocalLevel(a.id, {
      districtId: a.districtId,
      name: a.name,
      nameNe: a.nameNe,
      type: a.type as LocalLevelInput["type"],
      code: a.code,
      aliases: a.aliases,
      wardCount: a.wardCount,
      isActive: a.isActive,
      verification: a.verification === "verified" ? "verified" : "unverified",
    });
  }
}

export async function saveLocality(
  id: string | null,
  input: LocalityInput,
): Promise<{ id: string; before: LocalityInfo | null }> {
  await requireSchema();
  const check = await resolveAddress({
    districtId: input.districtId,
    areaId: input.areaId,
    wardNumber: input.wardNumber,
  });
  if (!check.ok) throw new Error(check.error);
  const before = id ? await getLocality(id) : null;
  if (id && !before) throw new Error("Locality not found.");
  await materializeArea(input.areaId);
  const aliases = mergeAliases(
    before?.aliases ?? [],
    input.aliases,
    before?.name ?? input.name,
    input.name,
  );
  const now = nowIso();
  const values = {
    provinceId: check.address.provinceId,
    districtId: input.districtId,
    areaId: input.areaId,
    wardNumber: input.wardNumber,
    name: input.name,
    nameNe: input.nameNe,
    aliases,
    searchText: buildSearchText([input.name, input.nameNe, ...aliases]),
    type: input.type,
    lat: input.lat,
    lng: input.lng,
    verification: input.verification,
    isActive: input.isActive,
    lastVerifiedAt: input.verification === "verified" ? now : null,
    updatedAt: now,
  };
  const existingRow = id
    ? (
        await db
          .select({ id: locationLocalities.id })
          .from(locationLocalities)
          .where(eq(locationLocalities.id, id))
      )[0]
    : undefined;
  const localityId = id ?? genId("loc");
  if (existingRow) {
    await db.update(locationLocalities).set(values).where(eq(locationLocalities.id, localityId));
  } else {
    // New, or a bundled OSM record edited before the OSM import: keep its id + source
    await db.insert(locationLocalities).values({
      ...values,
      id: localityId,
      source: before?.source ?? "admin",
      sourceRef:
        before?.source === "osm"
          ? localityId.replace(/^osm-n/, "node/").replace(/^osm-w/, "way/")
          : null,
      createdAt: now,
    });
  }
  invalidateAll();
  return { id: localityId, before };
}

/** Merge a duplicate into another record: names kept as aliases, references moved. */
export async function mergeLocalities(fromId: string, intoId: string): Promise<void> {
  await requireSchema();
  if (fromId === intoId) throw new Error("Choose a different locality to merge into.");
  const [from, into] = await Promise.all([getLocality(fromId), getLocality(intoId)]);
  if (!from || !into) throw new Error("Locality not found.");
  if (from.districtId !== into.districtId) {
    throw new Error("Only localities in the same district can be merged.");
  }
  for (const l of [from, into]) {
    const stored = (
      await db
        .select({ id: locationLocalities.id })
        .from(locationLocalities)
        .where(eq(locationLocalities.id, l.id))
    )[0];
    if (!stored)
      await saveLocality(l.id, {
        ...l,
        lat: null,
        lng: null,
        verification: l.verification as LocalityInput["verification"],
      });
  }
  const now = nowIso();
  const aliases = mergeAliases(
    into.aliases,
    [from.name, ...(from.nameNe ? [from.nameNe] : []), ...from.aliases],
    into.name,
    into.name,
  );
  await db.transaction(async (tx) => {
    await tx
      .update(locationLocalities)
      .set({
        aliases,
        searchText: buildSearchText([into.name, into.nameNe, ...aliases]),
        updatedAt: now,
      })
      .where(eq(locationLocalities.id, intoId));
    await tx
      .update(locationLocalities)
      .set({ isActive: false, mergedIntoId: intoId, updatedAt: now })
      .where(eq(locationLocalities.id, fromId));
    await tx
      .update(customerAddressExt)
      .set({ localityId: intoId })
      .where(eq(customerAddressExt.localityId, fromId));
    await tx
      .update(deliveryZoneLocationExt)
      .set({ localityId: intoId })
      .where(eq(deliveryZoneLocationExt.localityId, fromId));
  });
  invalidateAll();
}

/** What uses a local level / locality — shown before deactivating or moving it. */
export async function locationDependents(target: { areaId?: string; localityId?: string }) {
  const out = { savedAddresses: 0, orders: 0, zoneRules: 0, localities: 0 };
  const count = (rows: { n: number }[]) => rows[0]?.n ?? 0;
  if (target.areaId) {
    const ready = await addressSchemaReady();
    const [a, o, z, l] = await Promise.all([
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(customerAddresses)
        .where(
          and(eq(customerAddresses.areaId, target.areaId), isNull(customerAddresses.deletedAt)),
        ),
      db.execute(
        sql`select count(*)::int as n from orders where area_id = ${target.areaId}`,
      ) as unknown as Promise<{ n: number }[]>,
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(deliveryZoneLocations)
        .where(eq(deliveryZoneLocations.areaId, target.areaId)),
      ready
        ? db
            .select({ n: sql<number>`count(*)::int` })
            .from(locationLocalities)
            .where(eq(locationLocalities.areaId, target.areaId))
        : Promise.resolve([{ n: 0 }]),
    ]);
    Object.assign(out, {
      savedAddresses: count(a),
      orders: count(o),
      zoneRules: count(z),
      localities: count(l),
    });
  }
  if (target.localityId && (await addressSchemaReady())) {
    const [a, o, z] = await Promise.all([
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(customerAddressExt)
        .where(eq(customerAddressExt.localityId, target.localityId)),
      db.execute(
        sql`select count(*)::int as n from orders where locality_id = ${target.localityId}`,
      ) as unknown as Promise<{ n: number }[]>,
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(deliveryZoneLocationExt)
        .where(eq(deliveryZoneLocationExt.localityId, target.localityId)),
    ]);
    Object.assign(out, { savedAddresses: count(a), orders: count(o), zoneRules: count(z) });
  }
  return out;
}

// ─── Admin: suggestions ──────────────────────────────────────────────────────

export async function listSuggestions(status: string, page: number, pageSize: number) {
  if (!(await addressSchemaReady())) return { rows: [], total: 0 };
  const where = eq(locationSuggestions.status, status);
  const [rows, count] = await Promise.all([
    db
      .select()
      .from(locationSuggestions)
      .where(where)
      .orderBy(desc(locationSuggestions.timesSeen), desc(locationSuggestions.updatedAt))
      .limit(pageSize)
      .offset(page * pageSize),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(locationSuggestions)
      .where(where),
  ]);
  return { rows, total: count[0]?.n ?? 0 };
}

export async function reviewSuggestion(
  id: string,
  decision:
    | { action: "approve"; locality: LocalityInput }
    | { action: "merge"; intoLocalityId: string }
    | { action: "reject" },
  adminId: string,
): Promise<{ localityId: string | null }> {
  await requireSchema();
  const [s] = await db.select().from(locationSuggestions).where(eq(locationSuggestions.id, id));
  if (!s) throw new Error("Suggestion not found.");
  if (s.status !== "pending") throw new Error("This suggestion has already been reviewed.");
  let localityId: string | null = null;
  if (decision.action === "approve") {
    localityId = (await saveLocality(null, decision.locality)).id;
  } else if (decision.action === "merge") {
    const into = await getLocality(decision.intoLocalityId);
    if (!into) throw new Error("Locality not found.");
    await saveLocality(into.id, {
      ...into,
      aliases: [...into.aliases, s.name],
      lat: null,
      lng: null,
      verification: into.verification as LocalityInput["verification"],
    });
    localityId = into.id;
  }
  await db
    .update(locationSuggestions)
    .set({
      status:
        decision.action === "approve"
          ? "approved"
          : decision.action === "merge"
            ? "merged"
            : "rejected",
      localityId,
      reviewedBy: adminId,
      reviewedAt: nowIso(),
      updatedAt: nowIso(),
    })
    .where(eq(locationSuggestions.id, id));
  return { localityId };
}

// ─── Import / export ─────────────────────────────────────────────────────────

export type ImportPreview = {
  level: ImportLevel;
  totalRows: number;
  valid: number;
  create: number;
  update: number;
  unchanged: number;
  duplicates: number;
  errors: ImportError[];
  errorCount: number;
  /** JSON of up to 5 new records / 3 updates (before → after), for the preview */
  sampleCreateJson: string;
  sampleUpdateJson: string;
};

async function referenceIndex(): Promise<ReferenceIndex> {
  const ref = await getLocationReference();
  return {
    provinces: ref.provinces,
    districts: ref.districts,
    areas: ref.areas,
  };
}

async function existingLocalLevels() {
  const ref = await getLocationReference();
  // Bundled-only records count as "new" for an import (they are not in the DB)
  return ref.areas
    .filter((a) => a.stored)
    .map((a) => ({
      id: a.id,
      code: a.code,
      name: a.name,
      nameNe: a.nameNe,
      type: a.type,
      wardCount: a.wardCount,
      aliases: a.aliases,
      districtId: a.districtId,
    }));
}

async function existingLocalities() {
  if (!(await addressSchemaReady())) return [];
  return db
    .select({
      id: locationLocalities.id,
      source: locationLocalities.source,
      sourceRef: locationLocalities.sourceRef,
      districtId: locationLocalities.districtId,
      areaId: locationLocalities.areaId,
      wardNumber: locationLocalities.wardNumber,
      name: locationLocalities.name,
      nameNe: locationLocalities.nameNe,
      aliases: locationLocalities.aliases,
      type: locationLocalities.type,
      verification: locationLocalities.verification,
      lat: locationLocalities.lat,
      lng: locationLocalities.lng,
    })
    .from(locationLocalities);
}

async function analyse(level: ImportLevel, format: ImportFormat, text: string) {
  const parsed = parseImportFile(text, format, level);
  if ("error" in parsed) throw new Error(parsed.error);
  // Never plan against the bundled fallback: existing rows would look new and be duplicated
  invalidateLocationCache();
  if ((await getLocationReference()).origin === "bundled") {
    throw new Error("Could not read the current address data from the database. Please try again.");
  }
  const ref = await referenceIndex();
  if (level === "local_levels") {
    const v = validateLocalLevelRows(parsed.rows, ref);
    const plan = planLocalLevelImport(v.records, await existingLocalLevels());
    return { kind: "ll" as const, total: parsed.rows.length, v, plan };
  }
  // Localities in local levels that exist only in the bundled list get those
  // local levels written first (same ids), so references stay valid.
  const v = validateLocalityRows(parsed.rows, ref);
  const plan = planLocalityImport(v.records, await existingLocalities());
  return { kind: "loc" as const, total: parsed.rows.length, v, plan };
}

export async function previewLocationImport(
  level: ImportLevel,
  format: ImportFormat,
  text: string,
): Promise<ImportPreview> {
  const a = await analyse(level, format, text);
  const strip = (r: LocalLevelRecord | LocalityRecord) => {
    const { row: _row, ...rest } = r;
    return rest as Record<string, unknown>;
  };
  return {
    level,
    totalRows: a.total,
    valid: a.v.records.length,
    create: a.plan.create.length,
    update: a.plan.update.length,
    unchanged: a.plan.unchanged,
    duplicates: a.v.duplicates,
    errors: a.v.errors.slice(0, 500),
    errorCount: a.v.errors.length,
    sampleCreateJson: JSON.stringify(
      (a.plan.create as (LocalLevelRecord | LocalityRecord)[]).slice(0, 5).map(strip),
      null,
      1,
    ),
    sampleUpdateJson: JSON.stringify(
      (
        a.plan.update as {
          record: LocalLevelRecord | LocalityRecord;
          existing: Record<string, unknown>;
        }[]
      )
        .slice(0, 3)
        .map((u) => ({ before: u.existing, after: strip(u.record) })),
      null,
      1,
    ),
  };
}

export type ImportMeta = {
  fileName: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  license: string | null;
  datasetVersion: string | null;
};

/**
 * Apply an import in one transaction. Valid rows are created / updated, invalid
 * rows are skipped and reported, and nothing absent from the file is touched.
 */
export async function applyLocationImport(
  level: ImportLevel,
  format: ImportFormat,
  text: string,
  meta: ImportMeta,
  adminId: string | null,
): Promise<{
  batchId: string;
  created: number;
  updated: number;
  unchanged: number;
  errors: number;
}> {
  await requireSchema();
  const a = await analyse(level, format, text);
  const now = nowIso();
  const batchId = genId("imp");
  const ref = await getLocationReference();
  await db.transaction(async (tx) => {
    if (a.kind === "ll") {
      for (const r of a.plan.create) {
        const id = bundledAreaId(r.code);
        await tx
          .insert(locationAreas)
          .values({
            id,
            districtId: r.districtId,
            name: r.name,
            type: r.type,
            isActive: true,
            sortOrder: 100,
            createdAt: now,
          })
          .onConflictDoNothing();
        await tx
          .update(locationAreaMeta)
          .set({
            code: r.code,
            nameNe: r.nameNe,
            aliases: mergeAliases([], r.aliases, r.name, r.name),
            wardCount: r.wardCount,
            source: r.source,
            verification: r.verification,
            updatedAt: now,
          })
          .where(eq(locationAreaMeta.id, id));
        await syncWards(tx, id, r.wardCount, r.wardSource, r.wardVerification);
      }
      for (const { record: r, existing: e } of a.plan.update) {
        await tx
          .update(locationAreas)
          .set({ name: r.name, type: r.type, districtId: r.districtId })
          .where(eq(locationAreas.id, e.id));
        await tx
          .update(locationAreaMeta)
          .set({
            code: r.code,
            nameNe: r.nameNe,
            aliases: mergeAliases(e.aliases, r.aliases, e.name, r.name),
            wardCount: r.wardCount ?? e.wardCount,
            source: r.source,
            verification: r.verification,
            updatedAt: now,
          })
          .where(eq(locationAreaMeta.id, e.id));
        await syncWards(tx, e.id, r.wardCount ?? e.wardCount, r.wardSource, r.wardVerification);
      }
    } else {
      // Local levels referenced by localities must exist in the DB first
      const needed = new Set(
        a.plan.create.map((r) => r.areaId).concat(a.plan.update.map((u) => u.record.areaId)),
      );
      const missing = ref.areas.filter((x) => !x.stored && needed.has(x.id));
      for (const m of missing) {
        await tx
          .insert(locationAreas)
          .values({
            id: m.id,
            districtId: m.districtId,
            name: m.name,
            type: m.type as (typeof locationAreas.$inferInsert)["type"],
            isActive: true,
            sortOrder: 100,
            createdAt: now,
          })
          .onConflictDoNothing();
        await tx
          .update(locationAreaMeta)
          .set({
            code: m.code,
            nameNe: m.nameNe,
            aliases: m.aliases,
            wardCount: m.wardCount,
            source: "official",
            verification: "verified",
            updatedAt: now,
          })
          .where(eq(locationAreaMeta.id, m.id));
        await syncWards(tx, m.id, m.wardCount, "local-states-nepal", "unverified");
      }
      const rows = a.plan.create.map((r) => ({
        id: r.source === "osm" && r.sourceRef ? osmId(r.sourceRef) : genId("loc"),
        provinceId: r.provinceId,
        districtId: r.districtId,
        areaId: r.areaId,
        wardNumber: r.wardNumber,
        name: r.name,
        nameNe: r.nameNe,
        aliases: r.aliases,
        searchText: buildSearchText([r.name, r.nameNe, ...r.aliases]),
        type: r.type,
        source: r.source,
        sourceRef: r.sourceRef,
        verification: r.verification,
        lat: r.lat,
        lng: r.lng,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      }));
      for (let i = 0; i < rows.length; i += 1000) {
        await tx
          .insert(locationLocalities)
          .values(rows.slice(i, i + 1000))
          .onConflictDoNothing();
      }
      for (const { record: r, existing: e } of a.plan.update) {
        const aliases = mergeAliases(e.aliases, r.aliases, e.name, r.name);
        await tx
          .update(locationLocalities)
          .set({
            provinceId: r.provinceId,
            districtId: r.districtId,
            areaId: r.areaId,
            wardNumber: r.wardNumber,
            name: r.name,
            nameNe: r.nameNe,
            aliases,
            searchText: buildSearchText([r.name, r.nameNe, ...aliases]),
            type: r.type,
            lat: r.lat,
            lng: r.lng,
            // An admin-verified record is not downgraded by a re-import
            verification: e.verification === "verified" ? "verified" : r.verification,
            updatedAt: now,
          })
          .where(eq(locationLocalities.id, e.id));
      }
    }
    await tx.insert(locationImportBatches).values({
      id: batchId,
      adminId,
      level,
      format,
      fileName: meta.fileName,
      sourceName: meta.sourceName,
      sourceUrl: meta.sourceUrl,
      license: meta.license,
      datasetVersion: meta.datasetVersion,
      status: "applied",
      createdCount: a.plan.create.length,
      updatedCount: a.plan.update.length,
      unchangedCount: a.plan.unchanged,
      errorCount: a.v.errors.length,
      errors: a.v.errors.slice(0, 1000),
      createdAt: now,
    });
  });
  invalidateAll();
  return {
    batchId,
    created: a.plan.create.length,
    updated: a.plan.update.length,
    unchanged: a.plan.unchanged,
    errors: a.v.errors.length,
  };
}

/** "node/123" → "osm-n123" (same id the bundled fallback uses) */
export const osmId = (ref: string) =>
  `osm-${ref.startsWith("way/") ? "w" : ref.startsWith("relation/") ? "r" : "n"}${ref.split("/")[1] ?? ref}`;

export async function listImportBatches(limit = 50) {
  if (!(await addressSchemaReady())) return [];
  return db
    .select({
      id: locationImportBatches.id,
      adminId: locationImportBatches.adminId,
      level: locationImportBatches.level,
      format: locationImportBatches.format,
      fileName: locationImportBatches.fileName,
      sourceName: locationImportBatches.sourceName,
      sourceUrl: locationImportBatches.sourceUrl,
      license: locationImportBatches.license,
      datasetVersion: locationImportBatches.datasetVersion,
      status: locationImportBatches.status,
      createdCount: locationImportBatches.createdCount,
      updatedCount: locationImportBatches.updatedCount,
      unchangedCount: locationImportBatches.unchangedCount,
      errorCount: locationImportBatches.errorCount,
      createdAt: locationImportBatches.createdAt,
    })
    .from(locationImportBatches)
    .orderBy(desc(locationImportBatches.createdAt))
    .limit(limit);
}

export async function getImportBatchErrors(id: string): Promise<ImportError[]> {
  if (!(await addressSchemaReady())) return [];
  const [b] = await db
    .select({ errors: locationImportBatches.errors })
    .from(locationImportBatches)
    .where(eq(locationImportBatches.id, id));
  return (b?.errors as ImportError[] | null) ?? [];
}

export async function exportLocations(
  level: ImportLevel,
  format: ImportFormat,
  districtId: string | null,
): Promise<{ fileName: string; mime: string; body: string; count: number }> {
  const ref = await getLocationReference();
  const districtCode = new Map(ref.districts.map((d) => [d.id, d.code]));
  const areaCode = new Map(ref.areas.map((a) => [a.id, a.code]));
  let rows: Record<string, unknown>[];
  if (level === "local_levels") {
    rows = ref.areas
      .filter((a) => !districtId || a.districtId === districtId)
      .map((a) => ({
        code: a.code,
        district_code: districtCode.get(a.districtId) ?? null,
        district_id: a.districtId,
        name: a.name,
        name_ne: a.nameNe,
        type: a.type,
        ward_count: a.wardCount,
        aliases: a.aliases,
        source: a.stored ? a.source : "official (bundled)",
        verification: a.verification,
        ward_source: null,
        ward_verification: null,
        is_active: a.isActive,
        id: a.id,
      }));
  } else {
    const all: AdminLocalityRow[] = [];
    for (let page = 0; ; page++) {
      const r = await listAdminLocalities({ districtId, status: "all", page, pageSize: 5000 });
      all.push(...r.rows);
      if (r.rows.length < 5000) break;
    }
    const refs = new Map<string, string | null>();
    if (await addressSchemaReady()) {
      const sr = await db
        .select({ id: locationLocalities.id, sourceRef: locationLocalities.sourceRef })
        .from(locationLocalities);
      sr.forEach((r) => refs.set(r.id, r.sourceRef));
    }
    rows = all.map((l) => ({
      name: l.name,
      name_ne: l.nameNe,
      aliases: l.aliases,
      type: l.type,
      district_id: l.districtId,
      local_level_code: l.areaId ? (areaCode.get(l.areaId) ?? null) : null,
      area_id: l.areaId,
      ward_number: l.wardNumber,
      lat: l.lat,
      lng: l.lng,
      source: l.source,
      source_ref:
        refs.get(l.id) ??
        (l.id.startsWith("osm-n")
          ? `node/${l.id.slice(5)}`
          : l.id.startsWith("osm-w")
            ? `way/${l.id.slice(5)}`
            : null),
      verification: l.verification,
      is_active: l.isActive,
      id: l.id,
    }));
  }
  const stamp = new Date().toISOString().slice(0, 10);
  const base = `lightmart-${level.replace("_", "-")}${districtId ? `-${districtId}` : ""}-${stamp}`;
  if (format === "json") {
    return {
      fileName: `${base}.json`,
      mime: "application/json",
      body: JSON.stringify(rows, null, 1),
      count: rows.length,
    };
  }
  const cols = level === "local_levels" ? LOCAL_LEVEL_COLUMNS : LOCALITY_COLUMNS;
  return { fileName: `${base}.csv`, mime: "text/csv", body: toCsv(cols, rows), count: rows.length };
}

// ─── Cache plumbing ──────────────────────────────────────────────────────────

function invalidateAll() {
  invalidateLocationCache();
  // The shipping repo caches zones + the dropdown tree built from this data
  void import("@backend/repositories/shipping/shipping.repo").then((m) =>
    m.invalidateShippingCache(),
  );
}

export { LOCAL_LEVEL_TYPE_LABEL };
