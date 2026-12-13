/**
 * LOCATION REFERENCE — ADS Wholesaler (pure, no I/O)
 * Builds the Province → District → Local level reference from database rows
 * plus the bundled official dataset, and validates a whole address chain
 * against it. Kept free of database imports so it can be unit-tested.
 */

import { looseKey, similarity } from "@/lib/location-search";
import { mergeAliases } from "@/lib/location-import";
import type { BundledAdmin } from "./bundled";

const bundledAreaId = (code: string) => `np-ll-${code}`;

export type RefProvince = {
  id: string;
  name: string;
  code: string | null;
  nameNe: string | null;
  sortOrder: number;
  isActive: boolean;
};
export type RefDistrict = {
  id: string;
  provinceId: string;
  name: string;
  code: string | null;
  nameNe: string | null;
  sortOrder: number;
  isActive: boolean;
};
export type RefArea = {
  id: string;
  districtId: string;
  name: string;
  type: string;
  code: string | null;
  nameNe: string | null;
  aliases: string[];
  /** Valid wards are 1…wardCount (minus inactiveWards); null = unknown */
  wardCount: number | null;
  inactiveWards: number[];
  source: string;
  verification: string;
  sortOrder: number;
  isActive: boolean;
  /** false = official local level from the bundled dataset, not in the database yet */
  stored: boolean;
};
export type LocationReference = {
  provinces: RefProvince[];
  districts: RefDistrict[];
  areas: RefArea[];
  schemaReady: boolean;
  /** Where the lists come from right now */
  origin: "database" | "database+bundled" | "bundled";
};

export type LocalityRef = {
  id: string;
  name: string;
  districtId: string;
  areaId: string | null;
  wardNumber: number | null;
  isActive: boolean;
};

const TYPE_RANK: Record<string, number> = {
  metropolitan: 0,
  sub_metropolitan: 1,
  municipality: 2,
  rural_municipality: 3,
  area: 4,
};

/**
 * Database rows (may be empty or partial) + bundled official data → reference.
 * Official local levels missing from the database are added with the id
 * "np-ll-<code>"; database rows created before codes existed are matched by
 * name within their district and enriched (their id is kept).
 */
export function mergeReference(
  input: {
    provinces: RefProvince[];
    districts: RefDistrict[];
    areas: RefArea[];
    ready: boolean;
    dbOk: boolean;
  },
  bundled: BundledAdmin,
): LocationReference {
  let { provinces, districts, areas } = input;
  const { ready, dbOk } = input;
  if (provinces.length === 0 || districts.length === 0) {
    // Tables empty or unreachable — the bundled official lists stand in.
    provinces = bundled.provinces.map((x) => ({
      id: x.id,
      name: x.name,
      code: `P${x.code}`,
      nameNe: x.nameNe,
      sortOrder: x.id === "bagmati" ? 0 : Number(x.code),
      isActive: true,
    }));
    const priority = ["kathmandu", "lalitpur", "bhaktapur"];
    districts = bundled.districts.map((x) => ({
      id: x.id,
      provinceId: x.provinceId,
      name: x.name,
      code: x.code,
      nameNe: x.nameNe,
      sortOrder: priority.includes(x.id) ? priority.indexOf(x.id) : 100,
      isActive: true,
    }));
    areas = [];
  }

  // Fill official codes / Nepali names the database does not have yet.
  const bp = new Map(bundled.provinces.map((x) => [x.id, x]));
  const bd = new Map(bundled.districts.map((x) => [x.id, x]));
  for (const p of provinces) p.nameNe ??= bp.get(p.id)?.nameNe ?? null;
  for (const d of districts) {
    d.code ??= bd.get(d.id)?.code ?? null;
    d.nameNe ??= bd.get(d.id)?.nameNe ?? null;
  }

  // Official local levels: enrich matching database rows, add the missing ones.
  const knownCodes = new Set(areas.map((a) => a.code).filter(Boolean));
  const byDistrictName = new Map<string, RefArea>();
  for (const a of areas) {
    if (a.code) continue;
    for (const n of [a.name, ...a.aliases]) byDistrictName.set(`${a.districtId}:${looseKey(n)}`, a);
  }
  const districtIds = new Set(districts.map((d) => d.id));
  const enrich = (match: RefArea, ll: BundledAdmin["localLevels"][number]) => {
    match.code = ll.code;
    match.nameNe ??= ll.nameNe;
    match.aliases = mergeAliases(
      match.aliases,
      [ll.name, ll.baseName, ...ll.aliases],
      match.name,
      match.name,
    );
    match.wardCount ??= ll.wardCount;
    if (match.type === "area") match.type = ll.type;
  };
  // 1. Same name (spelling-tolerant) in the same district
  const pending: BundledAdmin["localLevels"] = [];
  for (const ll of bundled.localLevels) {
    if (knownCodes.has(ll.code) || !districtIds.has(ll.districtId)) continue;
    const match = [ll.name, ll.baseName, ...ll.aliases]
      .map((n) => byDistrictName.get(`${ll.districtId}:${looseKey(n)}`))
      .find((a) => a && !a.code);
    if (match) enrich(match, ll);
    else pending.push(ll);
  }
  // 2. Close spelling ("Manohara" / "Manahara"): only when exactly one
  //    uncoded row and one official level in the district are that close
  const remaining: BundledAdmin["localLevels"] = [];
  for (const ll of pending) {
    const names = [ll.baseName, ...ll.aliases].map(looseKey);
    const close = areas.filter(
      (a) =>
        !a.code &&
        a.districtId === ll.districtId &&
        names.some((n) => similarity(n, looseKey(a.name)) >= 0.85),
    );
    const rivals = pending.filter(
      (o) =>
        o !== ll &&
        o.districtId === ll.districtId &&
        close.some((a) =>
          [o.baseName, ...o.aliases].some((n) => similarity(looseKey(n), looseKey(a.name)) >= 0.85),
        ),
    );
    if (close.length === 1 && rivals.length === 0) enrich(close[0]!, ll);
    else remaining.push(ll);
  }
  // 3. Not in the database yet → bundled record
  let added = 0;
  for (const ll of remaining) {
    added++;
    areas.push({
      id: bundledAreaId(ll.code),
      districtId: ll.districtId,
      name: ll.name,
      type: ll.type,
      code: ll.code,
      nameNe: ll.nameNe,
      aliases: [ll.baseName, ...ll.aliases],
      wardCount: ll.wardCount,
      inactiveWards: [],
      source: "official",
      verification: "verified",
      sortOrder: 100,
      isActive: true,
      stored: false,
    });
  }

  provinces.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  districts.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  areas.sort(
    (a, b) =>
      a.sortOrder - b.sortOrder ||
      (TYPE_RANK[a.type] ?? 9) - (TYPE_RANK[b.type] ?? 9) ||
      a.name.localeCompare(b.name),
  );
  return {
    provinces,
    districts,
    areas,
    schemaReady: ready,
    origin: !dbOk ? "bundled" : added > 0 ? "database+bundled" : "database",
  };
}

export function wardNumbersOf(area: Pick<RefArea, "wardCount" | "inactiveWards">): number[] | null {
  if (!area.wardCount) return null;
  const off = new Set(area.inactiveWards);
  return Array.from({ length: area.wardCount }, (_, i) => i + 1).filter((n) => !off.has(n));
}

export type AddressSelection = {
  provinceId?: string | null | undefined;
  districtId: string;
  areaId?: string | null | undefined;
  wardNumber?: number | null | undefined;
  localityId?: string | null | undefined;
  /** Typed by the customer when the place is not listed */
  localityName?: string | null | undefined;
};

export type ResolvedAddress = {
  provinceId: string;
  province: string;
  provinceCode: string | null;
  districtId: string;
  district: string;
  districtCode: string | null;
  areaId: string | null;
  area: string | null;
  areaCode: string | null;
  areaType: string | null;
  /** Local level exists in the database (not only in the bundled dataset) */
  areaStored: boolean;
  wardNumber: number | null;
  localityId: string | null;
  locality: string | null;
  localityCustom: boolean;
};
export function checkAddress(
  ref: Pick<LocationReference, "provinces" | "districts" | "areas">,
  sel: AddressSelection,
  /** The chosen tole, looked up by the caller (null = not found) */
  chosenLocality: LocalityRef | null,
): { ok: true; address: ResolvedAddress } | { ok: false; error: string } {
  const district = ref.districts.find((d) => d.id === sel.districtId && d.isActive);
  if (!district) return { ok: false, error: "Please choose a valid district." };
  if (sel.provinceId && sel.provinceId !== district.provinceId) {
    return { ok: false, error: "The district does not belong to the selected province." };
  }
  const province = ref.provinces.find((p) => p.id === district.provinceId);
  if (!province) return { ok: false, error: "Please choose a valid province." };
  let area: RefArea | undefined;
  if (sel.areaId) {
    area = ref.areas.find((a) => a.id === sel.areaId && a.isActive);
    if (!area || area.districtId !== district.id) {
      return {
        ok: false,
        error: "The municipality / rural municipality does not belong to the selected district.",
      };
    }
  }
  let ward: number | null = null;
  if (sel.wardNumber !== null && sel.wardNumber !== undefined) {
    if (!area) return { ok: false, error: "Choose the municipality before the ward." };
    const valid = wardNumbersOf(area);
    if (!Number.isInteger(sel.wardNumber) || sel.wardNumber < 1 || sel.wardNumber > 99) {
      return { ok: false, error: "Please choose a valid ward number." };
    }
    if (valid && !valid.includes(sel.wardNumber)) {
      return {
        ok: false,
        error: `${area.name} has wards 1–${area.wardCount}. Please choose a valid ward.`,
      };
    }
    ward = sel.wardNumber;
  }
  let localityId: string | null = null;
  let locality: string | null = null;
  let custom = false;
  if (sel.localityId) {
    const l = chosenLocality;
    if (!l || !l.isActive) return { ok: false, error: "That tole / locality is no longer listed." };
    if (l.districtId !== district.id || (area && l.areaId && l.areaId !== area.id)) {
      return { ok: false, error: "The tole / locality is not in the selected municipality." };
    }
    if (ward && l.wardNumber && l.wardNumber !== ward) {
      return { ok: false, error: `${l.name} is in ward ${l.wardNumber}, not ward ${ward}.` };
    }
    localityId = l.id;
    locality = l.name;
  } else if (sel.localityName?.trim()) {
    locality = sel.localityName.trim().replace(/\s+/g, " ").slice(0, 120);
    custom = true;
  }
  return {
    ok: true,
    address: {
      provinceId: province.id,
      province: province.name,
      provinceCode: province.code,
      districtId: district.id,
      district: district.name,
      districtCode: district.code,
      areaId: area?.id ?? null,
      area: area?.name ?? null,
      areaCode: area?.code ?? null,
      areaType: area?.type ?? null,
      areaStored: area?.stored ?? false,
      wardNumber: ward,
      localityId,
      locality,
      localityCustom: custom,
    },
  };
}
