/**
 * NEPAL ADDRESS DATA-QUALITY REPORT — ADS Wholesaler
 * Checks the bundled datasets and writes database/seeds/nepal/DATA-QUALITY.md.
 *
 *   npx tsx scripts/data/nepal-locations/quality-report.ts
 */

import { readFileSync, writeFileSync } from "node:fs";
import { loadBundledAdmin, loadBundledLocalities } from "@backend/repositories/locations/bundled";

const admin = await loadBundledAdmin();
const osm = await loadBundledLocalities();
const report = JSON.parse(
  readFileSync("database/seeds/nepal/localities-osm.report.json", "utf8"),
) as {
  adm3: {
    features: number;
    assigned: number;
    unassignedNames: string[];
    officialCodesWithoutPolygon: string[];
    matchLog: Record<string, unknown[]>;
  };
  places: Record<string, number>;
  localLevelsWithout: string[];
};

const lines: string[] = [];
const out = (s = "") => lines.push(s);
const check = (ok: boolean, label: string, detail = "") =>
  out(`| ${ok ? "✅" : "❌"} | ${label} | ${detail} |`);

const EXPECTED = {
  provinces: 7,
  districts: 77,
  localLevels: 753,
  types: { metropolitan: 6, sub_metropolitan: 11, municipality: 276, rural_municipality: 460 },
  perProvince: { "1": 137, "2": 136, "3": 119, "4": 85, "5": 109, "6": 79, "7": 88 },
  wards: 6743,
};

const provName = new Map(admin.provinces.map((p) => [p.code, p.name]));
const district = new Map(admin.districts.map((d) => [d.id, d]));
const ll = new Map(admin.localLevels.map((l) => [l.code, l]));
const count = <T>(xs: T[], k: (x: T) => string) =>
  xs.reduce<Record<string, number>>((m, x) => ((m[k(x)] = (m[k(x)] ?? 0) + 1), m), {});

out("# Nepal address data — quality report");
out();
out(`Generated from \`${admin.meta.dataset}\` and \`${osm.meta.dataset}\`. Re-run:`);
out("`npx tsx scripts/data/nepal-locations/quality-report.ts`.");
out();
out("## Administrative levels (official)");
out();
out("| | Check | Result |");
out("|---|---|---|");
check(admin.provinces.length === EXPECTED.provinces, "7 provinces", String(admin.provinces.length));
check(
  admin.districts.length === EXPECTED.districts &&
    new Set(admin.districts.map((d) => d.code)).size === 77,
  "77 districts, unique official codes",
  String(admin.districts.length),
);
check(
  admin.localLevels.length === EXPECTED.localLevels && ll.size === 753,
  "753 local levels, unique official codes",
  String(admin.localLevels.length),
);
const types = count(admin.localLevels, (l) => l.type);
check(
  Object.keys(types).length === 4 &&
    Object.entries(EXPECTED.types).every(([k, v]) => types[k] === v),
  "Types: 6 metropolitan / 11 sub-metropolitan / 276 municipality / 460 rural",
  JSON.stringify(types),
);
const perProv = count(admin.localLevels, (l) => l.code[0]!);
check(
  Object.entries(EXPECTED.perProvince).every(([k, v]) => perProv[k] === v),
  "Local levels per province match official totals",
  Object.entries(perProv)
    .map(([k, v]) => `${provName.get(k)} ${v}`)
    .join(", "),
);
const badParent = admin.localLevels.filter(
  (l) => !district.has(l.districtId) || l.code.slice(0, 3) !== district.get(l.districtId)!.code,
);
check(
  badParent.length === 0,
  "Every local level's code starts with its district code",
  `${badParent.length} problems`,
);
const badDistrict = admin.districts.filter(
  (d) => d.code[0] !== admin.provinces.find((p) => p.id === d.provinceId)?.code,
);
check(
  badDistrict.length === 0,
  "Every district's code starts with its province code",
  `${badDistrict.length} problems`,
);
const dupNames = Object.entries(
  count(admin.localLevels, (l) => `${l.districtId}:${l.name}`),
).filter(([, n]) => n > 1);
check(
  dupNames.length === 0,
  "No duplicate local-level name inside a district",
  `${dupNames.length}`,
);
const sameName = Object.entries(count(admin.localLevels, (l) => l.baseName)).filter(
  ([, n]) => n > 1,
);
out(
  `| ℹ️ | Same name in different districts (kept as separate records) | ${sameName.length} names, e.g. ${sameName
    .slice(0, 6)
    .map(([n, c]) => `${n} ×${c}`)
    .join(", ")} |`,
);
const wards = admin.localLevels.reduce((s, l) => s + l.wardCount, 0);
check(
  wards === EXPECTED.wards,
  "Ward total equals the official national total (6,743)",
  String(wards),
);
check(
  admin.localLevels.every((l) => l.wardCount >= 1),
  "Every local level has at least one ward",
  "",
);
out();
out(
  "Ward counts come from a secondary source (see SOURCES.md); the total matches the official figure, but individual wards are stored as `unverified` until checked against an official ward list.",
);
out();
out("## Toles / villages / neighbourhoods (OpenStreetMap)");
out();
const withLL = osm.localities.filter((l) => l.localLevelCode);
const byType = count(osm.localities, (l) => l.type);
out(`- Records: **${osm.localities.length.toLocaleString()}** (${osm.meta.license})`);
out(
  `- With a local level: **${withLL.length.toLocaleString()}**; district only (point outside a matched municipality boundary): **${(
    osm.localities.length - withLL.length
  ).toLocaleString()}**`,
);
out(
  `- With a ward: **${osm.localities.filter((l) => l.wardNumber).length}** (no ward boundaries were available at build time)`,
);
out(
  `- With a Nepali name: **${osm.localities.filter((l) => l.nameNe).length.toLocaleString()}**; with alternate names: **${osm.localities.filter((l) => l.aliases.length).length.toLocaleString()}**`,
);
out(
  `- By type: ${Object.entries(byType)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k} ${v.toLocaleString()}`)
    .join(", ")}`,
);
const badLoc = osm.localities.filter(
  (l) =>
    !district.has(l.districtId) ||
    (l.localLevelCode && ll.get(l.localLevelCode)?.districtId !== l.districtId),
);
out(
  `- Parent problems (unknown district, or local level in another district): **${badLoc.length}**`,
);
out(
  `- Duplicate ids: **${osm.localities.length - new Set(osm.localities.map((l) => l.id)).size}**`,
);
const p = report.places;
out(
  `- Build notes: ${p["snapped"] ?? 0} points on a boundary snapped to the nearest local level (≤300 m); ${p["district_only"] ?? 0} placed by district only; dropped — ${p["outside_any_district_shape"] ?? 0} outside every district shape, ${p["duplicate_dropped"] ?? 0} duplicates (same name, same local level, <300 m apart)`,
);
out(`- Local levels with no OSM place at all: **${report.localLevelsWithout.length}** of 753`);
out();
out("### Coverage by province");
out();
out("| Province | Local levels | Local levels with ≥1 place | Places |");
out("|---|---|---|---|");
for (const p of admin.provinces) {
  const lls = admin.localLevels.filter((l) => l.code[0] === p.code);
  const covered = new Set(
    withLL.filter((l) => l.localLevelCode![0] === p.code).map((l) => l.localLevelCode),
  );
  const places = osm.localities.filter(
    (l) => district.get(l.districtId)?.provinceId === p.id,
  ).length;
  out(`| ${p.name} | ${lls.length} | ${covered.size} | ${places.toLocaleString()} |`);
}
out();
out("### Coverage by district");
out();
out("| District | Places | Local levels covered |");
out("|---|---|---|");
for (const d of admin.districts) {
  const places = osm.localities.filter((l) => l.districtId === d.id);
  const lls = admin.localLevels.filter((l) => l.districtId === d.id).length;
  const covered = new Set(places.map((l) => l.localLevelCode).filter(Boolean)).size;
  out(`| ${d.name} | ${places.length} | ${covered} / ${lls} |`);
}
out();
out("### Local-level boundary matching (geoBoundaries ADM3 → official codes)");
out();
out(
  `- Boundary shapes: ${report.adm3.features} (includes national parks / reserves, which are not local levels)`,
);
out(`- Matched to an official code: ${report.adm3.assigned}`);
const log = report.adm3.matchLog;
out(`- Matched by spelling variant inside the same district: ${(log["spelling"] ?? []).length}`);
out(
  `- Matched by elimination (renamed local level — the only unmatched code in that district): ${(
    log["elimination"] ?? []
  )
    .map((e) => (e as string[]).slice(0, 2).join(" → "))
    .join("; ")}`,
);
out(
  `- Rejected because geometry disagreed with the name: ${(log["rejected_district_mismatch"] ?? []).length}`,
);
out(
  `- Official local levels without a usable boundary (their places are assigned to the district only): ${report.adm3.officialCodesWithoutPolygon
    .map((c) => `${ll.get(c)?.name} (${ll.get(c)?.districtId})`)
    .join(", ")}`,
);
out();
out("## Spot checks");
out();
for (const [name, dId] of [
  ["Maitidevi", "kathmandu"],
  ["Damhi", "mahottari"],
  ["Marai", "mahottari"],
] as const) {
  const hit = osm.localities.find((l) => l.name === name && l.districtId === dId);
  out(
    hit
      ? `- **${name}** (${hit.nameNe ?? ""}) — ${hit.type}, ${ll.get(hit.localLevelCode ?? "")?.name ?? "district only"}, ${district.get(dId)?.name}; OSM ${hit.sourceRef} (${hit.lat}, ${hit.lng})`
      : `- **${name}** — not found in the OSM data`,
  );
}
out(
  '- **"Damhi Madai"** — no place with that exact spelling exists in the sources used. OSM has the neighbouring hamlets **Damhi** (डाम्ही) and **Marai** (मरई), about 1.3 km apart in Mahottari Rural Municipality, which matches the former *Damhi Marai* area; no combined record was invented. Search matches the word "Damhi", so typing "Damhi Madai" finds it.',
);
out(
  "- **Lakeside (Pokhara)** — not present as a place in the OSM data used; customers can type it.",
);
writeFileSync("database/seeds/nepal/DATA-QUALITY.md", lines.join("\n") + "\n");
console.log(`wrote database/seeds/nepal/DATA-QUALITY.md (${lines.length} lines)`);
