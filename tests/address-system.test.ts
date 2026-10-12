/**
 * Nepal address system — data quality, hierarchy, import pipeline, search,
 * server-side validation, delivery-zone precedence, order snapshots and
 * admin permission guards.
 *
 *   npx tsx --test tests/address-system.test.ts
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  loadBundledAdmin,
  loadBundledLocalities,
  type BundledAdmin,
} from "../backend/repositories/locations/bundled";
import {
  checkAddress,
  mergeReference,
  wardNumbersOf,
  type LocalityRef,
  type LocationReference,
  type RefArea,
} from "../backend/repositories/locations/reference";
import {
  localityKey,
  parseCsv,
  parseImportFile,
  planLocalLevelImport,
  planLocalityImport,
  toCsv,
  validateLocalityRows,
  validateLocalLevelRows,
} from "../src/lib/location-import";
import { looseKey, matchScore, normalizeName } from "../src/lib/location-search";
import { resolveZone, quoteProduct } from "../src/lib/delivery.server";
import { buildAddressSnapshot } from "../src/lib/orders";
import { storeConfig } from "../src/config/store";
import type { ZoneWithLocations } from "../src/lib/db/repositories/shipping.repo";

const admin: BundledAdmin = await loadBundledAdmin();
const osm = await loadBundledLocalities();
/** Reference as it is on a database with only provinces / districts (bundled data fills the rest) */
const emptyDbRef: LocationReference = mergeReference(
  { provinces: [], districts: [], areas: [], ready: false, dbOk: true },
  admin,
);
const llByCode = new Map(admin.localLevels.map((l) => [l.code, l]));
const area = (code: string) => emptyDbRef.areas.find((a) => a.code === code)!;

// ─── 1–5. Official dataset quality ────────────────────────────────────────────

test("all seven provinces are present with official codes 1–7", () => {
  assert.equal(admin.provinces.length, 7);
  assert.deepEqual(admin.provinces.map((p) => p.code).sort(), ["1", "2", "3", "4", "5", "6", "7"]);
  assert.deepEqual(admin.provinces.map((p) => p.name).sort(), [
    "Bagmati",
    "Gandaki",
    "Karnali",
    "Koshi",
    "Lumbini",
    "Madhesh",
    "Sudurpashchim",
  ]);
  assert.equal(emptyDbRef.provinces.length, 7);
});

test("77 districts with unique official codes, each in its province", () => {
  assert.equal(admin.districts.length, 77);
  assert.equal(new Set(admin.districts.map((d) => d.code)).size, 77);
  assert.equal(new Set(admin.districts.map((d) => d.id)).size, 77);
  const provinceCode = new Map(admin.provinces.map((p) => [p.id, p.code]));
  for (const d of admin.districts) {
    assert.equal(d.code[0], provinceCode.get(d.provinceId), `${d.name} code ${d.code}`);
  }
});

test("753 local levels: 6 metropolitan, 11 sub-metropolitan, 276 municipalities, 460 rural", () => {
  assert.equal(admin.localLevels.length, 753);
  assert.equal(new Set(admin.localLevels.map((l) => l.code)).size, 753);
  const byType: Record<string, number> = {};
  for (const l of admin.localLevels) byType[l.type] = (byType[l.type] ?? 0) + 1;
  assert.deepEqual(byType, {
    metropolitan: 6,
    sub_metropolitan: 11,
    municipality: 276,
    rural_municipality: 460,
  });
  // Official per-province totals
  const perProvince: Record<string, number> = {};
  for (const l of admin.localLevels) perProvince[l.code[0]!] = (perProvince[l.code[0]!] ?? 0) + 1;
  assert.deepEqual(perProvince, {
    "1": 137,
    "2": 136,
    "3": 119,
    "4": 85,
    "5": 109,
    "6": 79,
    "7": 88,
  });
});

test("parent-child relationships are consistent", () => {
  const district = new Map(admin.districts.map((d) => [d.id, d]));
  for (const l of admin.localLevels) {
    const d = district.get(l.districtId);
    assert.ok(d, `${l.name}: unknown district ${l.districtId}`);
    assert.equal(l.districtCode, d!.code, l.name);
    assert.equal(l.code.slice(0, 3), d!.code, `${l.name} code ${l.code} vs district ${d!.code}`);
  }
  // No duplicate name inside one district
  const seen = new Set<string>();
  for (const l of admin.localLevels) {
    const k = `${l.districtId}:${l.name}`;
    assert.ok(!seen.has(k), `duplicate ${k}`);
    seen.add(k);
  }
});

test("ward counts belong to valid local levels and total the official 6,743", () => {
  let total = 0;
  for (const l of admin.localLevels) {
    assert.ok(Number.isInteger(l.wardCount) && l.wardCount >= 1 && l.wardCount <= 40, l.name);
    total += l.wardCount;
  }
  assert.equal(total, 6743);
  assert.equal(llByCode.get("30608")!.wardCount, 32); // Kathmandu Metropolitan City
});

test("bundled localities reference real districts / local levels and lie inside Nepal", () => {
  const districts = new Set(admin.districts.map((d) => d.id));
  assert.ok(osm.localities.length > 15_000, `only ${osm.localities.length}`);
  assert.equal(new Set(osm.localities.map((l) => l.id)).size, osm.localities.length);
  for (const l of osm.localities) {
    assert.ok(districts.has(l.districtId), l.id);
    if (l.localLevelCode) {
      const ll = llByCode.get(l.localLevelCode);
      assert.ok(ll, `${l.id}: unknown local level ${l.localLevelCode}`);
      assert.equal(ll!.districtId, l.districtId, `${l.id} district mismatch`);
    }
    assert.ok(l.lat > 26.2 && l.lat < 30.6 && l.lng > 79.9 && l.lng < 88.3, l.id);
  }
});

// ─── 6–7. Import pipeline ─────────────────────────────────────────────────────

test("re-importing the same localities creates no duplicates", () => {
  const rows = [
    {
      name: "Maitidevi",
      district_id: "kathmandu",
      local_level_code: "30608",
      source: "osm",
      source_ref: "node/1",
    },
    { name: "Bhatbhateni", district_id: "kathmandu", local_level_code: "30608", source: "admin" },
  ];
  const v = validateLocalityRows(rows, emptyDbRef);
  assert.equal(v.errors.length, 0);
  const first = planLocalityImport(v.records, []);
  assert.equal(first.create.length, 2);
  // Pretend the first import was applied
  const stored = first.create.map((r, i) => ({ ...r, id: `loc${i}` }));
  const again = planLocalityImport(validateLocalityRows(rows, emptyDbRef).records, stored);
  assert.equal(again.create.length, 0);
  assert.equal(again.update.length, 0);
  assert.equal(again.unchanged, 2);
  // Same rows twice in one file are reported, not doubled
  const dup = validateLocalityRows([...rows, rows[0]!], emptyDbRef);
  assert.equal(dup.duplicates, 1);
  assert.equal(dup.records.length, 2);
});

test("re-importing local levels matches by official code (idempotent, keeps old names as aliases)", () => {
  const rows = admin.localLevels.slice(0, 20).map((l) => ({
    code: l.code,
    district_code: l.districtCode,
    name: l.name,
    type: l.type,
    ward_count: l.wardCount,
  }));
  const v = validateLocalLevelRows(rows, emptyDbRef);
  assert.equal(v.errors.length, 0);
  const existing = v.records.map((r) => ({
    id: `np-ll-${r.code}`,
    code: r.code,
    name: r.name,
    nameNe: r.nameNe,
    type: r.type,
    wardCount: r.wardCount,
    aliases: r.aliases,
    districtId: r.districtId,
  }));
  const plan = planLocalLevelImport(v.records, existing);
  assert.equal(plan.create.length, 0);
  assert.equal(plan.unchanged, 20);
  // A row saved before codes existed is matched by name in its district
  const legacy = [
    { ...existing[0]!, id: "legacy", code: null, name: admin.localLevels[0]!.baseName },
  ];
  const p2 = planLocalLevelImport(v.records.slice(0, 1), legacy);
  assert.equal(p2.create.length, 0);
  assert.equal(p2.update[0]?.existing.id, "legacy");
});

test("invalid import rows are reported with row numbers", () => {
  const csv = [
    "name,district_id,local_level_code,ward_number,lat,lng,type",
    "Maitidevi,kathmandu,30608,30,27.705,85.333,neighbourhood", // row 2 ok
    ",kathmandu,30608,,,,tole", // row 3 no name
    "Somewhere,atlantis,,,,,tole", // row 4 bad district
    "Ward Too High,kathmandu,30608,40,,,tole", // row 5 KMC has 32 wards
    "Wrong Parent,lalitpur,30608,,,,tole", // row 6 local level not in district
    "Far Away,kathmandu,,,51.5,-0.12,tole", // row 7 outside Nepal
    "Odd Type,kathmandu,30608,,,,castle", // row 8 unknown type
  ].join("\n");
  const parsed = parseImportFile(csv, "csv", "localities");
  assert.ok("rows" in parsed);
  const v = validateLocalityRows((parsed as { rows: Record<string, unknown>[] }).rows, emptyDbRef);
  assert.equal(v.records.length, 1);
  assert.deepEqual(
    v.errors.map((e) => [e.row, e.field]),
    [
      [3, "name"],
      [4, "district"],
      [5, "ward_number"],
      [6, "local_level"],
      [7, "lat"],
      [8, "type"],
    ],
  );
  const bad = validateLocalLevelRows(
    [
      { code: "123", district_code: "306", name: "X Municipality" },
      { code: "30699", district_code: "308", name: "Wrong District" },
      { code: "30698", district_code: "306", name: "Y", type: "kingdom" },
    ],
    emptyDbRef,
  );
  assert.deepEqual(
    bad.errors.map((e) => [e.row, e.field]),
    [
      [2, "code"],
      [3, "code"],
      [4, "name"],
    ],
  );
  assert.ok("error" in parseImportFile("{not json", "json", "localities"));
});

test("CSV parsing and export round-trip quotes, commas and formula-looking cells", () => {
  const out = toCsv(["name", "aliases"], [{ name: 'Tole "A", Ward 2', aliases: ["=cmd", "B"] }]);
  const back = parseCsv(out);
  assert.equal(back[0]!["name"], 'Tole "A", Ward 2');
  assert.equal(back[0]!["aliases"], "'=cmd|B");
});

// ─── 8–10. Cascading hierarchy ───────────────────────────────────────────────

test("a province offers only its districts", () => {
  const bagmati = emptyDbRef.districts.filter((d) => d.provinceId === "bagmati").map((d) => d.id);
  assert.equal(bagmati.length, 13);
  assert.ok(bagmati.includes("kathmandu"));
  assert.ok(!bagmati.includes("kaski"));
});

test("a district offers only its local levels", () => {
  const ktm = emptyDbRef.areas.filter((a) => a.districtId === "kathmandu");
  assert.equal(ktm.length, 11);
  assert.ok(ktm.every((a) => a.code?.startsWith("306")));
  assert.equal(emptyDbRef.areas.filter((a) => a.districtId === "mahottari").length, 15);
});

test("a local level offers only its valid wards (inactive wards hidden, unknown = null)", () => {
  assert.deepEqual(
    wardNumbersOf(area("30608")),
    Array.from({ length: 32 }, (_, i) => i + 1),
  );
  assert.deepEqual(wardNumbersOf({ wardCount: 5, inactiveWards: [2, 4] }), [1, 3, 5]);
  assert.equal(wardNumbersOf({ wardCount: null, inactiveWards: [] }), null);
});

test("database rows created before codes keep their id and get the official code", () => {
  const dbRows: RefArea[] = [
    {
      id: "kathmandu--kirtipur",
      districtId: "kathmandu",
      name: "Kirtipur",
      type: "municipality",
      code: null,
      nameNe: null,
      aliases: [],
      wardCount: null,
      inactiveWards: [],
      source: "manual",
      verification: "unverified",
      sortOrder: 1,
      isActive: true,
      stored: true,
    },
    {
      id: "kathmandu--kageshwori-manohara",
      districtId: "kathmandu",
      name: "Kageshwori Manohara", // official spelling: Kageshwori Manahara
      type: "municipality",
      code: null,
      nameNe: null,
      aliases: [],
      wardCount: null,
      inactiveWards: [],
      source: "manual",
      verification: "unverified",
      sortOrder: 2,
      isActive: true,
      stored: true,
    },
  ];
  const ref = mergeReference(
    {
      provinces: emptyDbRef.provinces.map((p) => ({ ...p })),
      districts: emptyDbRef.districts.map((d) => ({ ...d })),
      areas: dbRows,
      ready: false,
      dbOk: true,
    },
    admin,
  );
  const ktm = ref.areas.filter((a) => a.districtId === "kathmandu");
  assert.equal(ktm.length, 11, "no duplicate municipalities");
  assert.equal(ktm.find((a) => a.id === "kathmandu--kirtipur")?.code, "30609");
  assert.equal(ktm.find((a) => a.id === "kathmandu--kageshwori-manohara")?.code, "30602");
  assert.equal(ktm.find((a) => a.id === "kathmandu--kirtipur")?.wardCount, 10);
});

// ─── 11–13. Search, custom entry, server-side validation ────────────────────

test("locality search matches English, Nepali, spelling variants and aliases", () => {
  const maiti = osm.localities.find((l) => l.name === "Maitidevi" && l.districtId === "kathmandu");
  assert.ok(maiti, "Maitidevi is in the bundled OSM data");
  assert.equal(maiti!.localLevelCode, "30608");
  const names = [maiti!.name, maiti!.nameNe, ...maiti!.aliases];
  for (const q of ["Maitidevi", "maiti devi", "MAITIDEVI", "maitidebi", "मैतीदेवी", "maiti"]) {
    assert.ok(matchScore(q, names) > 0, `"${q}" should find Maitidevi`);
  }
  assert.equal(matchScore("Baneshwor", names), 0);
  // Alias-only match (e.g. old name of a renamed local level)
  const bheri = llByCode.get("60706")!;
  assert.ok(matchScore("Bheri", [bheri.name, ...bheri.aliases]) >= 80);
  // A multi-word query still finds a one-word place ("Damhi Madai" → Damhi)
  const damhi = osm.localities.find((l) => l.name === "Damhi" && l.districtId === "mahottari");
  assert.ok(damhi, "Damhi (Mahottari) is in the bundled OSM data");
  assert.ok(matchScore("Damhi Madai", [damhi!.name, damhi!.nameNe]) > 0);
  assert.equal(looseKey("Kageshwori Manohara Municipality"), looseKey("kageswori manohara"));
  assert.equal(normalizeName("  Lakeside,  Pokhara "), "lakeside pokhara");
});

test("same-name places in different districts stay separate records", () => {
  const sunkoshi = admin.localLevels.filter((l) => l.baseName === "Sunkoshi");
  assert.equal(new Set(sunkoshi.map((l) => l.districtId)).size, sunkoshi.length);
  assert.ok(sunkoshi.length >= 2);
  const byNameDistrict = new Set(
    osm.localities.map(
      (l) =>
        `${l.localLevelCode}:${looseKey(l.name)}:${Math.round(l.lat * 300)}:${Math.round(l.lng * 300)}`,
    ),
  );
  assert.ok(byNameDistrict.size > 0);
});

const valid = { provinceId: "bagmati", districtId: "kathmandu", areaId: "np-ll-30608" };

test("a typed (unlisted) tole is accepted and marked as custom", () => {
  const r = checkAddress(
    emptyDbRef,
    { ...valid, wardNumber: 30, localityName: "  Naya   Tole " },
    null,
  );
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.address.locality, "Naya Tole");
  assert.equal(r.address.localityCustom, true);
  assert.equal(r.address.localityId, null);
  assert.equal(r.address.areaCode, "30608");
  assert.equal(r.address.wardNumber, 30);
});

test("mismatched province / district / local level / ward / tole are rejected", () => {
  const reject = (sel: Parameters<typeof checkAddress>[1], loc: LocalityRef | null = null) => {
    const r = checkAddress(emptyDbRef, sel, loc);
    assert.equal(r.ok, false, JSON.stringify(sel));
  };
  reject({ provinceId: "gandaki", districtId: "kathmandu" });
  reject({ districtId: "atlantis" });
  reject({ provinceId: "bagmati", districtId: "lalitpur", areaId: "np-ll-30608" });
  reject({ ...valid, wardNumber: 33 }); // KMC has 32 wards
  reject({ provinceId: "bagmati", districtId: "kathmandu", wardNumber: 3 }); // ward without municipality
  const elsewhere: LocalityRef = {
    id: "osm-n1",
    name: "Lakeside",
    districtId: "kaski",
    areaId: "np-ll-40504",
    wardNumber: 6,
    isActive: true,
  };
  reject({ ...valid, localityId: "osm-n1" }, elsewhere);
  reject({ ...valid, localityId: "gone" }, null);
  const inWard5: LocalityRef = {
    ...elsewhere,
    districtId: "kathmandu",
    areaId: "np-ll-30608",
    wardNumber: 5,
  };
  reject({ ...valid, wardNumber: 6, localityId: "osm-n1" }, inWard5);
  const ok = checkAddress(emptyDbRef, { ...valid, wardNumber: 5, localityId: "osm-n1" }, inWard5);
  assert.ok(ok.ok);
});

// ─── 15. Order snapshots ──────────────────────────────────────────────────────

test("an order's address snapshot does not change when master data is edited later", () => {
  const ref = mergeReference(
    {
      provinces: emptyDbRef.provinces.map((p) => ({ ...p })),
      districts: emptyDbRef.districts.map((d) => ({ ...d })),
      areas: [],
      ready: false,
      dbOk: true,
    },
    admin,
  );
  const r = checkAddress(ref, { ...valid, wardNumber: 30, localityName: "Maitidevi" }, null);
  assert.ok(r.ok);
  if (!r.ok) return;
  const snap = buildAddressSnapshot(r.address, {
    address: "House 12",
    landmark: null,
    name: "Test",
    phone: "9800000000",
  });
  const frozen = JSON.stringify(snap);
  // Admin renames the municipality and the district afterwards
  const kmc = ref.areas.find((a) => a.code === "30608")!;
  kmc.name = "Renamed City";
  ref.districts.find((d) => d.id === "kathmandu")!.name = "Renamed District";
  assert.equal(JSON.stringify(snap), frozen);
  assert.equal(snap.localLevel?.name, "Kathmandu Metropolitan City");
  assert.equal(snap.localLevel?.code, "30608");
  assert.equal(snap.district.code, "306");
  assert.equal(snap.ward, 30);
  assert.deepEqual(snap.locality, { id: null, name: "Maitidevi", custom: true });
});

// ─── 16–17. Delivery zones ────────────────────────────────────────────────────

const zone = (
  id: string,
  locations: ZoneWithLocations["locations"],
  extra: Partial<ZoneWithLocations> = {},
): ZoneWithLocations => ({
  id,
  name: id,
  code: id.toUpperCase(),
  description: null,
  priority: 0,
  isActive: true,
  isFallback: false,
  minDays: 1,
  maxDays: 3,
  standardCharge: 100,
  freeShippingAbove: null,
  sortOrder: 0,
  createdAt: "",
  updatedAt: "",
  deletedAt: null,
  locations,
  ...extra,
});
const at = (
  over: Partial<{
    areaId: string | null;
    wardNumber: number | null;
    localityId: string | null;
  }> = {},
) => ({
  provinceId: "bagmati",
  province: "Bagmati",
  districtId: "kathmandu",
  district: "Kathmandu",
  areaId: "np-ll-30608",
  area: "Kathmandu Metropolitan City",
  wardNumber: null,
  localityId: null,
  ...over,
});

test("delivery zone precedence: tole > ward > municipality > district > province > fallback", () => {
  const zones = [
    zone("province", [{ provinceId: "bagmati", districtId: null, areaId: null }]),
    zone("district", [{ provinceId: null, districtId: "kathmandu", areaId: null }]),
    zone("municipality", [{ provinceId: null, districtId: null, areaId: "np-ll-30608" }]),
    zone("ward", [{ provinceId: null, districtId: null, areaId: "np-ll-30608", wardNumber: 30 }]),
    zone("tole", [
      { provinceId: null, districtId: null, areaId: null, localityId: "osm-n1772200593" },
    ]),
    zone("fallback", [], { isFallback: true }),
  ];
  assert.equal(
    resolveZone(zones, at({ localityId: "osm-n1772200593", wardNumber: 30 }))?.id,
    "tole",
  );
  assert.equal(resolveZone(zones, at({ wardNumber: 30 }))?.id, "ward");
  assert.equal(resolveZone(zones, at({ wardNumber: 4 }))?.id, "municipality");
  assert.equal(resolveZone(zones, at({ areaId: "np-ll-30609" }))?.id, "district");
  assert.equal(
    resolveZone(zones, { ...at({ areaId: null }), districtId: "lalitpur" })?.id,
    "province",
  );
  assert.equal(
    resolveZone(zones, { ...at({ areaId: null }), provinceId: "gandaki", districtId: "kaski" })?.id,
    "fallback",
  );
  // A ward rule never matches a different municipality's ward with the same number
  assert.notEqual(resolveZone(zones, at({ areaId: "np-ll-30609", wardNumber: 30 }))?.id, "ward");
});

test("an uncovered destination gets no fee or date", () => {
  const zones = [zone("valley", [{ provinceId: null, districtId: "kathmandu", areaId: null }])];
  const outside = {
    ...at({ areaId: null }),
    provinceId: "koshi",
    districtId: "jhapa",
    district: "Jhapa",
  };
  assert.equal(resolveZone(zones, outside), null);
  const q = quoteProduct(
    storeConfig,
    {
      id: "p1",
      name: "Lamp",
      price: 500,
      shipping: { freeShipping: false },
      fulfilment: null,
    } as never,
    null,
    outside,
    zones,
    [],
  );
  assert.equal(q.available, false);
  assert.ok(!("estimate" in q));
  assert.match((q as { reason: string }).reason, /don't deliver/i);
});

// ─── 18. Admin permissions ────────────────────────────────────────────────────

test("every Address Data change requires the shipping.manage permission", () => {
  const src = readFileSync(new URL("../src/lib/admin/locations-fn.ts", import.meta.url), "utf8");
  const fns = src.split("export const ").slice(1);
  const posts = fns.filter((f) => f.includes('createServerFn({ method: "POST" })'));
  assert.ok(posts.length >= 7, `found ${posts.length} mutations`);
  for (const f of posts) {
    const name = f.slice(0, f.indexOf(" "));
    assert.match(f, /await guard\("shipping\.manage"\)/, `${name} must check shipping.manage`);
    const guardAt = f.indexOf('guard("shipping.manage")');
    const writeAt = f.search(/await \(await repo\(\)\)|await db[A-Z]\w*\(/);
    assert.ok(writeAt === -1 || guardAt < writeAt, `${name}: permission check must come first`);
  }
  for (const f of fns.filter((f) => f.includes('method: "GET"'))) {
    assert.match(f, /await guard\("shipping\.(view|manage)"\)/, f.slice(0, 40));
  }
  // Ward / tole delivery rules go through the same guarded zone editor
  const zoneSrc = readFileSync(new URL("../src/lib/admin/shipping-fn.ts", import.meta.url), "utf8");
  assert.match(zoneSrc, /saveDeliveryZone[\s\S]*?guard\("shipping\.manage"\)/);
});

test("customer address search never needs the full locality list in the browser", () => {
  const fields = readFileSync(
    new URL("../src/components/location/LocationFields.tsx", import.meta.url),
    "utf8",
  );
  assert.ok(!fields.includes("localities-osm.json"));
  assert.match(fields, /searchAddressPlaces\(/);
  assert.equal(
    localityKey({
      source: "osm",
      sourceRef: "node/1",
      districtId: "x",
      areaId: null,
      wardNumber: null,
      name: "A",
    }),
    "ref:osm:node/1",
  );
});
