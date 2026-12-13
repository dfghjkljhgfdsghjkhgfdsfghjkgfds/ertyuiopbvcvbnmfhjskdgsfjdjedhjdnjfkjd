/**
 * IMPORT THE NEPAL ADDRESS DATASETS — ADS Wholesaler
 * Loads database/seeds/nepal (see SOURCES.md) into the database through the
 * same validated, idempotent pipeline as Admin → Address Data → Import:
 *   1. official codes + Nepali names on the 7 provinces / 77 districts
 *   2. 753 local levels (Election Commission codes) + their ward rows
 *   3. OpenStreetMap toles / villages
 * Re-running updates changed rows only; nothing is ever deleted.
 *
 *   npm run db:import-locations            # preview (no writes)
 *   npm run db:import-locations -- --apply # write
 *
 * Requires migration 0013 (npm run db:migrate-address).
 */

import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { locationDistrictMeta, locationProvinceMeta } from "@/lib/db/schema/index";
import {
  addressSchemaReady,
  applyLocationImport,
  invalidateLocationCache,
  previewLocationImport,
} from "@backend/repositories/locations/locations.repo";
import { loadBundledAdmin, loadBundledLocalities } from "@backend/repositories/locations/bundled";

const apply = process.argv.includes("--apply");

async function main() {
  if (!(await addressSchemaReady())) {
    console.error(
      "Migration 0013_nepal_address_system has not been applied. Run `npm run db:migrate-address` first.",
    );
    process.exit(1);
  }
  const admin = await loadBundledAdmin();
  const osm = await loadBundledLocalities();

  // 1. Provinces / districts: Nepali names + official district codes
  if (apply) {
    for (const p of admin.provinces) {
      await db
        .update(locationProvinceMeta)
        .set({ nameNe: p.nameNe })
        .where(eq(locationProvinceMeta.id, p.id));
    }
    for (const d of admin.districts) {
      await db
        .update(locationDistrictMeta)
        .set({ code: d.code, nameNe: d.nameNe })
        .where(eq(locationDistrictMeta.id, d.id));
    }
    console.log(
      `Provinces / districts: codes + Nepali names set for ${admin.provinces.length} / ${admin.districts.length}.`,
    );
  }

  // 2. Local levels
  const llRows = admin.localLevels.map((l) => ({
    code: l.code,
    district_code: l.districtCode,
    district_id: l.districtId,
    name: l.name,
    name_ne: l.nameNe,
    type: l.type,
    ward_count: l.wardCount,
    aliases: [l.baseName, ...l.aliases],
    source: "election-commission-nepal",
    verification: "verified",
    ward_source: "local-states-nepal",
    ward_verification: "unverified",
  }));
  await step("local_levels", JSON.stringify(llRows), {
    fileName: "database/seeds/nepal/admin-levels.json",
    sourceName:
      "Election Commission Nepal — Nepal Local Level Code; ward counts: sagautam5/local-states-nepal (MIT)",
    sourceUrl: "https://ec.nsonepal.gov.np/html/admin_code.html",
    license: "Government of Nepal public data; ward counts MIT",
    datasetVersion: admin.meta.dataset,
  });

  // 3. Toles / villages (OpenStreetMap)
  const locRows = osm.localities.map((l) => ({
    name: l.name,
    name_ne: l.nameNe,
    aliases: l.aliases,
    type: l.type,
    district_id: l.districtId,
    local_level_code: l.localLevelCode,
    ward_number: l.wardNumber,
    lat: l.lat,
    lng: l.lng,
    source: "osm",
    source_ref: l.sourceRef,
    verification: "source",
  }));
  await step("localities", JSON.stringify(locRows), {
    fileName: "database/seeds/nepal/localities-osm.json",
    sourceName: "OpenStreetMap contributors",
    sourceUrl: "https://www.openstreetmap.org/copyright",
    license: osm.meta.license,
    datasetVersion: osm.meta.dataset,
  });
  invalidateLocationCache();
  if (!apply) console.log("\nPreview only. Run again with --apply to write.");
}

async function step(
  level: "local_levels" | "localities",
  text: string,
  meta: Parameters<typeof applyLocationImport>[3],
) {
  const p = await previewLocationImport(level, "json", text);
  console.log(
    `\n${level}: ${p.totalRows} rows → ${p.create} new, ${p.update} updated, ${p.unchanged} unchanged, ${p.errorCount} invalid, ${p.duplicates} duplicates`,
  );
  for (const e of p.errors.slice(0, 10)) console.log(`  row ${e.row} ${e.field}: ${e.message}`);
  if (!apply || p.create + p.update === 0) return;
  const r = await applyLocationImport(level, "json", text, meta, null);
  console.log(`  applied (batch ${r.batchId}): ${r.created} created, ${r.updated} updated`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
