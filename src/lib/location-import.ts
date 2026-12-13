/**
 * LOCATION IMPORT PIPELINE — ADS Wholesaler (pure, no I/O)
 * Parses CSV / JSON location files, validates every row against the reference
 * hierarchy and works out what an import would create / update / leave alone.
 * Used by Admin → Address Data → Import (preview + apply) and by
 * scripts/db/import-locations.ts. Nothing here deletes records: rows missing
 * from a file are simply not touched.
 *
 * LOCAL LEVELS (key: official code)
 *   code, district_code | district_id, name, name_ne, type, ward_count, aliases, source, verification
 * LOCALITIES (key: source + source_ref, else district + local level + ward + name)
 *   name, name_ne, aliases, type, district_id | district_code, local_level_code | area_id,
 *   ward_number, lat, lng, source, source_ref, verification
 * `aliases` is "|"-separated in CSV, an array in JSON.
 */

import { LOCAL_LEVEL_TYPE_LABEL, looseKey, normalizeName } from "@/lib/location-search";

export type ImportLevel = "local_levels" | "localities";
export type ImportFormat = "csv" | "json";

export type ImportError = { row: number; field: string; message: string };

export type ReferenceIndex = {
  provinces: { id: string }[];
  districts: { id: string; provinceId: string; code?: string | null | undefined }[];
  areas: {
    id: string;
    districtId: string;
    code?: string | null | undefined;
    wardCount?: number | null | undefined;
  }[];
};

export type LocalLevelRecord = {
  row: number;
  code: string;
  districtId: string;
  name: string;
  nameNe: string | null;
  type: "metropolitan" | "sub_metropolitan" | "municipality" | "rural_municipality";
  wardCount: number | null;
  aliases: string[];
  source: string;
  verification: "verified" | "unverified";
  /** Where the ward count comes from (may differ from the local level's source) */
  wardSource: string;
  wardVerification: "verified" | "unverified";
};

export type LocalityRecord = {
  row: number;
  name: string;
  nameNe: string | null;
  aliases: string[];
  type: string;
  provinceId: string;
  districtId: string;
  areaId: string | null;
  wardNumber: number | null;
  lat: number | null;
  lng: number | null;
  source: string;
  sourceRef: string | null;
  verification: "verified" | "source" | "unverified";
};

const LOCALITY_TYPES = new Set([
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
]);
const LL_TYPES = new Set([
  "metropolitan",
  "sub_metropolitan",
  "municipality",
  "rural_municipality",
]);
export const MAX_IMPORT_ROWS = 50_000;

// ─── Parsing ──────────────────────────────────────────────────────────────────

/** RFC-4180 CSV → objects keyed by the (lower-cased, trimmed) header row. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text; // strip a UTF-8 BOM
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => r.some((v) => v.trim() !== ""));
  const [header, ...body] = nonEmpty;
  if (!header) return [];
  const keys = header.map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

/** File text → plain row objects (CSV, a JSON array, or { localLevels | localities: [...] }). */
export function parseImportFile(
  text: string,
  format: ImportFormat,
  level: ImportLevel,
): { rows: Record<string, unknown>[] } | { error: string } {
  if (format === "csv") {
    const rows = parseCsv(text);
    if (rows.length === 0) return { error: "The CSV file has no data rows." };
    return { rows };
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: "The file is not valid JSON." };
  }
  const key = level === "local_levels" ? "localLevels" : "localities";
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>)[key])
      ? ((data as Record<string, unknown>)[key] as unknown[])
      : null;
  if (!list) return { error: `Expected a JSON array or an object with a "${key}" array.` };
  if (!list.every((r) => r && typeof r === "object" && !Array.isArray(r))) {
    return { error: "Every JSON entry must be an object." };
  }
  return { rows: list as Record<string, unknown>[] };
}

// ─── Field helpers ────────────────────────────────────────────────────────────

/** First present value among several accepted column names (snake_case or camelCase). */
function pick(r: Record<string, unknown>, ...names: string[]): unknown {
  for (const n of names) {
    const v = r[n];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

const str = (v: unknown) => (v === undefined || v === null ? "" : String(v).trim());

function aliasesOf(v: unknown): string[] {
  const list = Array.isArray(v) ? v.map(str) : str(v).split("|");
  return [
    ...new Set(list.map((a) => a.trim()).filter((a) => a.length > 0 && a.length <= 120)),
  ].slice(0, 20);
}

function intOf(v: unknown): number | null | "invalid" {
  const s = str(v);
  if (!s) return null;
  if (!/^\d+$/.test(s)) return "invalid";
  return Number(s);
}

function numOf(v: unknown): number | null | "invalid" {
  const s = str(v);
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : "invalid";
}

// Rough bounding box of Nepal (with margin) for coordinate sanity checks
const inNepal = (lat: number, lng: number) =>
  lat >= 26.2 && lat <= 30.6 && lng >= 79.9 && lng <= 88.3;

// ─── Validation ───────────────────────────────────────────────────────────────

export function validateLocalLevelRows(
  rows: Record<string, unknown>[],
  ref: ReferenceIndex,
): { records: LocalLevelRecord[]; errors: ImportError[]; duplicates: number } {
  const errors: ImportError[] = [];
  const records: LocalLevelRecord[] = [];
  const districtByCode = new Map(ref.districts.filter((d) => d.code).map((d) => [d.code!, d]));
  const districtById = new Map(ref.districts.map((d) => [d.id, d]));
  const seen = new Map<string, number>();
  let duplicates = 0;
  if (rows.length > MAX_IMPORT_ROWS) {
    return {
      records: [],
      errors: [{ row: 0, field: "file", message: `At most ${MAX_IMPORT_ROWS} rows per import.` }],
      duplicates: 0,
    };
  }
  rows.forEach((r, i) => {
    const row = i + 2; // header is row 1 in a CSV
    const err = (field: string, message: string): void => {
      errors.push({ row, field, message });
    };
    const code = str(pick(r, "code", "local_level_code", "localLevelCode"));
    if (!/^\d{5}$/.test(code))
      return err("code", "Official local-level code must be 5 digits (e.g. 30601).");
    const dCode = str(pick(r, "district_code", "districtCode"));
    const dId = str(pick(r, "district_id", "districtId"));
    const district = (dCode && districtByCode.get(dCode)) || (dId && districtById.get(dId)) || null;
    if (!district) return err("district", `Unknown district "${dCode || dId || "(blank)"}".`);
    if (district.code && code.slice(0, 3) !== district.code) {
      return err("code", `Code ${code} does not belong to district ${district.code}.`);
    }
    const name = str(pick(r, "name", "name_en", "nameEn"));
    if (name.length < 2 || name.length > 120) return err("name", "Name must be 2–120 characters.");
    const type = str(pick(r, "type")) || "municipality";
    if (!LL_TYPES.has(type)) {
      return err("type", `Type must be one of: ${[...LL_TYPES].join(", ")}.`);
    }
    const wardCount = intOf(pick(r, "ward_count", "wardCount", "wards"));
    if (wardCount === "invalid" || (wardCount !== null && (wardCount < 1 || wardCount > 99))) {
      return err("ward_count", "Ward count must be a whole number from 1 to 99.");
    }
    const verification = str(pick(r, "verification")) || "unverified";
    if (verification !== "verified" && verification !== "unverified") {
      return err("verification", 'Verification must be "verified" or "unverified".');
    }
    const prev = seen.get(code);
    if (prev) {
      duplicates++;
      return err("code", `Duplicate of row ${prev} (same code ${code}).`);
    }
    seen.set(code, row);
    records.push({
      row,
      code,
      districtId: district.id,
      name,
      nameNe: str(pick(r, "name_ne", "nameNe")) || null,
      type: type as LocalLevelRecord["type"],
      wardCount,
      aliases: aliasesOf(pick(r, "aliases")),
      source: str(pick(r, "source")).slice(0, 60) || "import",
      verification,
      wardSource:
        str(pick(r, "ward_source", "wardSource")).slice(0, 60) ||
        str(pick(r, "source")).slice(0, 60) ||
        "import",
      wardVerification:
        str(pick(r, "ward_verification", "wardVerification")) === "verified"
          ? "verified"
          : "unverified",
    });
  });
  return { records, errors, duplicates };
}

export function validateLocalityRows(
  rows: Record<string, unknown>[],
  ref: ReferenceIndex,
): { records: LocalityRecord[]; errors: ImportError[]; duplicates: number } {
  const errors: ImportError[] = [];
  const records: LocalityRecord[] = [];
  const districtByCode = new Map(ref.districts.filter((d) => d.code).map((d) => [d.code!, d]));
  const districtById = new Map(ref.districts.map((d) => [d.id, d]));
  const areaByCode = new Map(ref.areas.filter((a) => a.code).map((a) => [a.code!, a]));
  const areaById = new Map(ref.areas.map((a) => [a.id, a]));
  const seen = new Map<string, number>();
  let duplicates = 0;
  if (rows.length > MAX_IMPORT_ROWS) {
    return {
      records: [],
      errors: [{ row: 0, field: "file", message: `At most ${MAX_IMPORT_ROWS} rows per import.` }],
      duplicates: 0,
    };
  }
  rows.forEach((r, i) => {
    const row = i + 2;
    const err = (field: string, message: string): void => {
      errors.push({ row, field, message });
    };
    const name = str(pick(r, "name", "name_en", "nameEn"));
    if (name.length < 2 || name.length > 120) return err("name", "Name must be 2–120 characters.");
    const llCode = str(pick(r, "local_level_code", "localLevelCode", "area_code", "areaCode"));
    const areaIdIn = str(pick(r, "area_id", "areaId", "local_level_id"));
    let area: ReferenceIndex["areas"][number] | null = null;
    if (llCode || areaIdIn) {
      area = (llCode && areaByCode.get(llCode)) || (areaIdIn && areaById.get(areaIdIn)) || null;
      if (!area) return err("local_level", `Unknown local level "${llCode || areaIdIn}".`);
    }
    const dCode = str(pick(r, "district_code", "districtCode"));
    const dId = str(pick(r, "district_id", "districtId"));
    let district = (dCode && districtByCode.get(dCode)) || (dId && districtById.get(dId)) || null;
    if ((dCode || dId) && !district) return err("district", `Unknown district "${dCode || dId}".`);
    if (area) {
      if (district && district.id !== area.districtId) {
        return err("local_level", "The local level does not belong to the given district.");
      }
      district = districtById.get(area.districtId) ?? null;
    }
    if (!district) return err("district", "A district or local level is required.");
    const wardNumber = intOf(pick(r, "ward_number", "wardNumber", "ward"));
    if (wardNumber === "invalid" || (wardNumber !== null && (wardNumber < 1 || wardNumber > 99))) {
      return err("ward_number", "Ward must be a whole number from 1 to 99.");
    }
    if (wardNumber !== null && !area) {
      return err("ward_number", "A ward needs its local level (local_level_code).");
    }
    if (wardNumber !== null && area?.wardCount && wardNumber > area.wardCount) {
      return err("ward_number", `This local level has only ${area.wardCount} wards.`);
    }
    const type = str(pick(r, "type", "place")) || "locality";
    if (!LOCALITY_TYPES.has(type)) {
      return err("type", `Type must be one of: ${[...LOCALITY_TYPES].join(", ")}.`);
    }
    const lat = numOf(pick(r, "lat", "latitude"));
    const lng = numOf(pick(r, "lng", "lon", "longitude"));
    if (lat === "invalid" || lng === "invalid" || (lat === null) !== (lng === null)) {
      return err("lat", "Latitude and longitude must both be numbers (or both blank).");
    }
    if (lat !== null && lng !== null && !inNepal(lat, lng)) {
      return err("lat", "Coordinates are outside Nepal.");
    }
    const verification = str(pick(r, "verification")) || "source";
    if (!["verified", "source", "unverified"].includes(verification)) {
      return err("verification", 'Verification must be "verified", "source" or "unverified".');
    }
    const source = str(pick(r, "source")).slice(0, 60) || "import";
    const sourceRef = str(pick(r, "source_ref", "sourceRef")).slice(0, 120) || null;
    const key = localityKey({
      source,
      sourceRef,
      districtId: district.id,
      areaId: area?.id ?? null,
      wardNumber,
      name,
    });
    const prev = seen.get(key);
    if (prev) {
      duplicates++;
      return err("name", `Duplicate of row ${prev}.`);
    }
    seen.set(key, row);
    records.push({
      row,
      name,
      nameNe: str(pick(r, "name_ne", "nameNe")) || null,
      aliases: aliasesOf(pick(r, "aliases", "alt_names")),
      type,
      provinceId: district.provinceId,
      districtId: district.id,
      areaId: area?.id ?? null,
      wardNumber,
      lat,
      lng,
      source,
      sourceRef,
      verification: verification as LocalityRecord["verification"],
    });
  });
  return { records, errors, duplicates };
}

/** Identity used to make re-imports idempotent. */
export function localityKey(l: {
  source: string;
  sourceRef: string | null;
  districtId: string;
  areaId: string | null;
  wardNumber: number | null;
  name: string;
}): string {
  if (l.sourceRef) return `ref:${l.source}:${l.sourceRef}`;
  return `name:${l.districtId}:${l.areaId ?? ""}:${l.wardNumber ?? ""}:${looseKey(l.name)}`;
}

// ─── Diff ─────────────────────────────────────────────────────────────────────

export type ImportPlan<R, E> = {
  create: R[];
  update: { record: R; existing: E }[];
  unchanged: number;
};

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]);

export function planLocalLevelImport(
  records: LocalLevelRecord[],
  existing: {
    id: string;
    code: string | null;
    name: string;
    nameNe: string | null;
    type: string;
    wardCount: number | null;
    aliases: string[];
    districtId: string;
  }[],
): ImportPlan<LocalLevelRecord, (typeof existing)[number]> {
  const byCode = new Map(existing.filter((e) => e.code).map((e) => [e.code!, e]));
  // Rows created before codes existed are matched by name within the district.
  const byName = new Map(
    existing.filter((e) => !e.code).map((e) => [`${e.districtId}:${looseKey(e.name)}`, e]),
  );
  const plan: ImportPlan<LocalLevelRecord, (typeof existing)[number]> = {
    create: [],
    update: [],
    unchanged: 0,
  };
  for (const r of records) {
    const e =
      byCode.get(r.code) ??
      [r.name, ...r.aliases].map((n) => byName.get(`${r.districtId}:${looseKey(n)}`)).find(Boolean);
    if (!e) {
      plan.create.push(r);
      continue;
    }
    const changed =
      e.code !== r.code ||
      e.name !== r.name ||
      (e.nameNe ?? null) !== r.nameNe ||
      e.type !== r.type ||
      e.districtId !== r.districtId ||
      (r.wardCount !== null && e.wardCount !== r.wardCount) ||
      !sameList(mergeAliases(e.aliases, r.aliases, e.name, r.name), e.aliases);
    if (changed) plan.update.push({ record: r, existing: e });
    else plan.unchanged++;
  }
  return plan;
}

/** Existing aliases + new ones + the old name when the name changes (never loses a spelling). */
export function mergeAliases(
  existing: string[],
  incoming: string[],
  oldName: string,
  newName: string,
): string[] {
  const out = new Map<string, string>();
  for (const a of [...existing, ...incoming, ...(oldName !== newName ? [oldName] : [])]) {
    const k = normalizeName(a);
    if (k && k !== normalizeName(newName) && !out.has(k)) out.set(k, a.trim());
  }
  return [...out.values()].slice(0, 30);
}

export function planLocalityImport(
  records: LocalityRecord[],
  existing: {
    id: string;
    source: string;
    sourceRef: string | null;
    districtId: string;
    areaId: string | null;
    wardNumber: number | null;
    name: string;
    nameNe: string | null;
    aliases: string[];
    type: string;
    verification: string;
    lat: number | null;
    lng: number | null;
  }[],
): ImportPlan<LocalityRecord, (typeof existing)[number]> {
  const byKey = new Map(existing.map((e) => [localityKey(e), e]));
  const plan: ImportPlan<LocalityRecord, (typeof existing)[number]> = {
    create: [],
    update: [],
    unchanged: 0,
  };
  for (const r of records) {
    const e = byKey.get(localityKey(r));
    if (!e) {
      plan.create.push(r);
      continue;
    }
    const changed =
      e.name !== r.name ||
      (e.nameNe ?? null) !== r.nameNe ||
      e.type !== r.type ||
      e.districtId !== r.districtId ||
      e.areaId !== r.areaId ||
      e.wardNumber !== r.wardNumber ||
      e.lat !== r.lat ||
      e.lng !== r.lng ||
      !sameList(mergeAliases(e.aliases, r.aliases, e.name, r.name), e.aliases);
    if (changed) plan.update.push({ record: r, existing: e });
    else plan.unchanged++;
  }
  return plan;
}

// ─── Export ───────────────────────────────────────────────────────────────────

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : Array.isArray(v) ? v.join("|") : String(v);
  // Leading = + - @ would run as a formula in spreadsheet apps
  const safe = /^[=+\-@]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function toCsv(columns: string[], rows: Record<string, unknown>[]): string {
  return [columns.join(","), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(","))].join(
    "\n",
  );
}

export const LOCAL_LEVEL_COLUMNS = [
  "code",
  "district_code",
  "district_id",
  "name",
  "name_ne",
  "type",
  "ward_count",
  "aliases",
  "source",
  "verification",
  "ward_source",
  "ward_verification",
  "is_active",
  "id",
];
export const LOCALITY_COLUMNS = [
  "name",
  "name_ne",
  "aliases",
  "type",
  "district_id",
  "local_level_code",
  "area_id",
  "ward_number",
  "lat",
  "lng",
  "source",
  "source_ref",
  "verification",
  "is_active",
  "id",
];

export const localLevelTypeLabel = (t: string) => LOCAL_LEVEL_TYPE_LABEL[t] ?? t;
