/**
 * BUNDLED NEPAL LOCATION DATASETS — ADS Wholesaler (SERVER ONLY)
 * database/seeds/nepal/*.json, produced from the sources listed in
 * database/seeds/nepal/SOURCES.md. They are what `npm run db:import-locations`
 * loads into the database, and what the address dropdowns fall back to (read
 * only) while the database has not been migrated / imported yet.
 */

export type BundledProvince = { id: string; code: string; name: string; nameNe: string };
export type BundledDistrict = {
  id: string;
  code: string;
  provinceId: string;
  name: string;
  nameNe: string;
};
export type BundledLocalLevel = {
  code: string;
  districtCode: string;
  districtId: string;
  name: string;
  baseName: string;
  nameNe: string;
  type: "metropolitan" | "sub_metropolitan" | "municipality" | "rural_municipality";
  aliases: string[];
  wardCount: number;
};
export type BundledAdmin = {
  meta: { dataset: string; generatedAt: string; sources: Record<string, unknown> };
  provinces: BundledProvince[];
  districts: BundledDistrict[];
  localLevels: BundledLocalLevel[];
};

export type BundledLocality = {
  /** Stable id, e.g. "osm-n1772200593" */
  id: string;
  name: string;
  nameNe: string | null;
  aliases: string[];
  type: string;
  districtId: string;
  /** Official local-level code; null when the point is not inside a mapped local level */
  localLevelCode: string | null;
  wardNumber: number | null;
  lat: number;
  lng: number;
  /** "node/1772200593" */
  sourceRef: string;
};
export type BundledLocalities = {
  meta: { dataset: string; source: string; license: string; generatedAt: string; count: number };
  localities: BundledLocality[];
};

let adminPromise: Promise<BundledAdmin> | null = null;
let localitiesPromise: Promise<BundledLocalities> | null = null;

export function loadBundledAdmin(): Promise<BundledAdmin> {
  adminPromise ??= import("@database/seeds/nepal/admin-levels.json").then(
    (m) => ((m as { default?: unknown }).default ?? m) as BundledAdmin,
  );
  return adminPromise;
}

export function loadBundledLocalities(): Promise<BundledLocalities> {
  localitiesPromise ??= import("@database/seeds/nepal/localities-osm.json")
    .then((m) => ((m as { default?: unknown }).default ?? m) as BundledLocalities)
    .catch((err) => {
      console.error("[locations] bundled localities unavailable:", err);
      localitiesPromise = null;
      return {
        meta: { dataset: "none", source: "", license: "", generatedAt: "", count: 0 },
        localities: [],
      };
    });
  return localitiesPromise;
}

/** Id used for an official local level that is not in the database yet. */
export const bundledAreaId = (code: string) => `np-ll-${code}`;
